"""
book helper routines.
"""

import os
import re
import shutil
import zipfile
import urllib.parse
import xml.etree.ElementTree as ET
from io import StringIO, TextIOWrapper, BytesIO
from datetime import datetime
import uuid
from dataclasses import dataclass
from tempfile import TemporaryFile
import requests
from bs4 import BeautifulSoup, NavigableString
from flask import current_app, flash
from openepub import Epub, EpubError
from pypdf import PdfReader
from subtitle_parser import SrtParser, WebVttParser
from lute.book.model import Repository


class BookImportException(Exception):
    """
    Exception to throw on book import error.
    """

    def __init__(self, message="A custom error occurred", cause=None):
        self.cause = cause
        self.message = message
        super().__init__(message)


@dataclass
class BookDataFromUrl:
    "Data class"
    title: str = None
    source_uri: str = None
    text: str = None


class FileTextExtraction:
    "Utility to extract text from various file formats."

    def __init__(self):
        self.extracted_images = {}

    def get_file_content(self, filename, filestream):
        """
        Get the content of the file.
        """
        _, ext = os.path.splitext(filename)
        ext = (ext or "").lower()

        messages = {
            ".pdf": """
            Note: pdf imports can be inaccurate, due to how PDFs are encoded.
            Please be aware of this while reading.
            """
        }
        msg = messages.get(ext)
        if msg is not None:
            flash(msg, "notice")

        handlers = {
            ".txt": self._get_textfile_content,
            ".epub": self._get_epub_content,
            ".pdf": self._get_pdf_content,
            ".srt": self._get_srt_content,
            ".vtt": self._get_vtt_content,
        }
        handler = handlers.get(ext)
        if handler is None:
            raise ValueError(f'Unknown file extension "{ext}"')
        content = handler(filename, filestream).strip()
        if content == "":
            raise BookImportException(f"{filename} is empty.")
        return content

    def _get_text_stream_content(self, fstream, encoding="utf-8"):
        "Gets content from simple text stream."

        usestream = fstream
        # May have to convert the fstream to a a BytesIO stream.
        # GitHub CI caught this, and per ChatGPT: In Python 3.10,
        # SpooledTemporaryFile no longer automatically gains all
        # file-like methods when rolled over to a regular temporary
        # file. Specifically, it seems that the object lacks the
        # readable method required by TextIOWrapper to validate the
        # stream ...
        #
        # I haven't looked into this deeply, but when running Python
        # 3.10.16 on my mac, "inv accept -k bad_text_files" failed on
        # line "with TextIOWrapper(fstream, encoding=encoding) as
        # decoded:" with "AttributeError: 'SpooledTemporaryFile'
        # object has no attribute 'readable'. Did you mean:
        # 'readline'?"..  Converting usestream to BytesIO fixed it.
        if not hasattr(fstream, "readable"):
            usestream = BytesIO(fstream.read())  # Wrap in BytesIO if needed
        with TextIOWrapper(usestream, encoding=encoding) as decoded:
            return decoded.read()

    def _get_textfile_content(self, filename, filestream):
        "Get content as a single string."
        try:
            return self._get_text_stream_content(filestream)
        except UnicodeDecodeError as e:
            f = filename
            msg = f"{f} is not utf-8 encoding, please convert it to utf-8 first (error: {str(e)})"
            raise BookImportException(message=msg, cause=e) from e

    def _get_epub_content(self, filename, filestream):
        """
        Get the content of the epub as a single string,
        inserting [[img:filename]] markers and extracting image files.
        """
        self.extracted_images = {}
        try:
            if hasattr(filestream, "seek"):
                filestream.seek(0)
                stream = filestream
            else:
                stream = BytesIO(filestream.read())

            if not zipfile.is_zipfile(stream):
                raise BookImportException(f"{filename} is not a valid EPUB zip archive.")

            with zipfile.ZipFile(stream, "r") as z:
                # 1. Parse container.xml to locate rootfile (OPF)
                try:
                    container_xml = z.read("META-INF/container.xml")
                    container_tree = ET.fromstring(container_xml)
                    rootfile = container_tree.find(
                        ".//{urn:oasis:names:tc:opendocument:xmlns:container}rootfile"
                    )
                    if rootfile is None or not rootfile.attrib.get("full-path"):
                        rootfile = container_tree.find(".//rootfile")
                    opf_path = rootfile.attrib["full-path"]
                except Exception as e:
                    raise BookImportException(
                        f"Could not read container.xml in {filename}: {str(e)}"
                    ) from e

                opf_dir = os.path.dirname(opf_path)

                # 2. Parse OPF to read manifest and spine
                try:
                    opf_tree = ET.fromstring(z.read(opf_path))
                except Exception as e:
                    raise BookImportException(
                        f"Could not parse package OPF in {filename}: {str(e)}"
                    ) from e

                manifest = {}
                images_map = {}
                for item in opf_tree.iter():
                    if item.tag.endswith("item"):
                        iid = item.attrib.get("id")
                        href = item.attrib.get("href")
                        mtype = item.attrib.get("media-type", "")
                        if iid and href:
                            manifest[iid] = {"href": href, "mtype": mtype}
                            if mtype.startswith("image/"):
                                raw_href = urllib.parse.unquote(href)
                                full_img_p = os.path.normpath(
                                    os.path.join(opf_dir, raw_href)
                                )
                                try:
                                    img_data = z.read(full_img_p)
                                    safe_name = os.path.basename(raw_href)
                                    if safe_name in self.extracted_images:
                                        safe_name = f"{len(self.extracted_images)}_{safe_name}"
                                    self.extracted_images[safe_name] = img_data
                                    images_map[full_img_p] = safe_name
                                except KeyError:
                                    pass

                spine = []
                for itemref in opf_tree.iter():
                    if itemref.tag.endswith("itemref"):
                        idref = itemref.attrib.get("idref")
                        if idref in manifest:
                            spine.append(manifest[idref])

                block_tags = {
                    "p",
                    "div",
                    "h1",
                    "h2",
                    "h3",
                    "h4",
                    "h5",
                    "h6",
                    "blockquote",
                    "section",
                    "article",
                    "table",
                    "tr",
                    "li",
                    "dt",
                    "dd",
                }

                def collect_text(soup, within_block=False):
                    text = ""
                    if isinstance(soup, NavigableString):
                        text = soup.text
                        text = re.sub(r"[ \t]+", r" ", text)
                    elif hasattr(soup, "children"):
                        for child in soup.children:
                            if child.name in ("br", "hr"):
                                text += "\n"
                            elif child.name in block_tags:
                                text += collect_text(child, within_block=True) + "\n\n"
                            else:
                                text += collect_text(child, within_block)
                        if not within_block:
                            text = "\n".join(
                                line.strip() for line in text.splitlines()
                            )
                    return text

                all_sections = []
                for sitem in spine:
                    raw_href = urllib.parse.unquote(sitem["href"])
                    doc_path = os.path.normpath(os.path.join(opf_dir, raw_href))
                    doc_dir = os.path.dirname(doc_path)
                    try:
                        doc_bytes = z.read(doc_path)
                    except KeyError:
                        continue

                    doc_soup = BeautifulSoup(
                        doc_bytes.decode("utf-8", "ignore"), "html.parser"
                    )
                    body = doc_soup.find("body") or doc_soup

                    for img in body.find_all(["img", "image"]):
                        src = (
                            img.get("src")
                            or img.get("href")
                            or img.get("xlink:href")
                        )
                        if src:
                            src_unq = urllib.parse.unquote(src)
                            full_p = os.path.normpath(os.path.join(doc_dir, src_unq))
                            safe_name = images_map.get(full_p)
                            if not safe_name:
                                try:
                                    img_data = z.read(full_p)
                                    safe_name = os.path.basename(src_unq)
                                    if safe_name in self.extracted_images:
                                        safe_name = f"{len(self.extracted_images)}_{safe_name}"
                                    self.extracted_images[safe_name] = img_data
                                    images_map[full_p] = safe_name
                                except KeyError:
                                    pass
                            if safe_name:
                                img.replace_with(f"\n\n[[img:{safe_name}]]\n\n")

                    raw_text = collect_text(body)
                    cleaned_sec = re.sub(r"\n{3,}", "\n\n", raw_text).strip()
                    if cleaned_sec:
                        all_sections.append(cleaned_sec)

                content = "\n\n".join(all_sections).strip()
                content = re.sub(r"\n{3,}", "\n\n", content)
                return content
        except Exception as e:
            if isinstance(e, BookImportException):
                raise
            msg = f"Could not parse {filename} (error: {str(e)})"
            raise BookImportException(message=msg, cause=e) from e

    def _get_pdf_content(self, filename, filestream):
        "Get content as a single string from a PDF file using PyPDF2."
        content = ""
        try:
            pdf_reader = PdfReader(filestream)
            for page in pdf_reader.pages:
                content += page.extract_text()
            return content
        except Exception as e:
            msg = f"Could not parse {filename} (error: {str(e)})"
            raise BookImportException(message=msg, cause=e) from e

    def _get_srt_content(self, filename, filestream):
        """
        Get the content of the srt as a single string.
        """
        content = ""
        try:
            srt_content = self._get_text_stream_content(filestream, "utf-8-sig")
            parser = SrtParser(StringIO(srt_content))
            parser.parse()
            content = "\n".join(subtitle.text for subtitle in parser.subtitles)
            return content
        except Exception as e:
            msg = f"Could not parse {filename} (error: {str(e)})"
            raise BookImportException(message=msg, cause=e) from e

    def _get_vtt_content(self, filename, filestream):
        """
        Get the content of the vtt as a single string.
        """
        content = ""
        try:
            vtt_content = self._get_text_stream_content(filestream, "utf-8-sig")
            # Check if it is from YouTube
            lines = vtt_content.split("\n")
            if lines[1].startswith("Kind:") and lines[2].startswith("Language:"):
                vtt_content = "\n".join(lines[:1] + lines[3:])
            parser = WebVttParser(StringIO(vtt_content))
            parser.parse()
            content = "\n".join(subtitle.text for subtitle in parser.subtitles)
            return content
        except Exception as e:
            msg = f"Could not parse {filename} (error: {str(e)})"
            raise BookImportException(message=msg, cause=e) from e


class Service:
    "Service."

    def _unique_fname(self, filename):
        """
        Return secure name pre-pended with datetime string.
        """
        current_datetime = datetime.now()
        formatted_datetime = current_datetime.strftime("%Y%m%d_%H%M%S")
        _, ext = os.path.splitext(filename)
        ext = (ext or "").lower()
        newfilename = uuid.uuid4().hex
        return f"{formatted_datetime}_{newfilename}{ext}"

    def save_audio_file(self, audio_file_field_data):
        """
        Save the file to disk, return its filename.
        """
        filename = self._unique_fname(audio_file_field_data.filename)
        fp = os.path.join(current_app.env_config.useraudiopath, filename)
        audio_file_field_data.save(fp)
        return filename

    def book_data_from_url(self, url):
        """
        Parse the url and load source data for a new Book.
        This returns a domain object, as the book is still unparsed.
        """
        s = None
        try:
            # Add User Agent header to avoid forbidden HTTP issue 403.
            headers = {"User-Agent": "Lute/3.0 (X11; Ubuntu; Linux x86_64)"}
            timeout = 20  # seconds
            response = requests.get(url, headers=headers, timeout=timeout)
            response.raise_for_status()
            s = response.content
        except requests.exceptions.RequestException as e:
            msg = f"Could not parse {url} (error: {str(e)})"
            raise BookImportException(message=msg, cause=e) from e

        soup = BeautifulSoup(s, "html.parser")
        extracted_text = []

        # Add elements in order found.
        for element in soup.descendants:
            if element.name in ("h1", "h2", "h3", "h4", "p"):
                extracted_text.append(element.text)

        title_node = soup.find("title")
        orig_title = title_node.string if title_node else url

        short_title = orig_title[:150]
        if len(orig_title) > 150:
            short_title += " ..."

        b = BookDataFromUrl()
        b.title = short_title
        b.source_uri = url
        b.text = "\n\n".join(extracted_text)
        return b

    def import_book(self, book, session):
        """
        Save the book as a dbbook, parsing and saving files as needed.
        Returns new book created.
        """

        def _raise_if_file_missing(p, fldname):
            if not os.path.exists(p):
                raise BookImportException(f"Missing file {p} given in {fldname}")

        def _raise_if_none(p, fldname):
            if p is None:
                raise BookImportException(f"Must set {fldname}")

        fte = FileTextExtraction()
        if book.text_source_path:
            _raise_if_file_missing(book.text_source_path, "text_source_path")
            tsp = book.text_source_path
            with open(tsp, mode="rb") as stream:
                book.text = fte.get_file_content(tsp, stream)
                if hasattr(fte, "extracted_images") and fte.extracted_images:
                    book.extracted_images = fte.extracted_images

        if book.text_stream:
            _raise_if_none(book.text_stream_filename, "text_stream_filename")
            book.text = fte.get_file_content(
                book.text_stream_filename, book.text_stream
            )
            if hasattr(fte, "extracted_images") and fte.extracted_images:
                book.extracted_images = fte.extracted_images

        if book.audio_source_path:
            _raise_if_file_missing(book.audio_source_path, "audio_source_path")
            newname = self._unique_fname(book.audio_source_path)
            fp = os.path.join(current_app.env_config.useraudiopath, newname)
            shutil.copy(book.audio_source_path, fp)
            book.audio_filename = newname

        if book.audio_stream:
            _raise_if_none(book.audio_stream_filename, "audio_stream_filename")
            newname = self._unique_fname(book.audio_stream_filename)
            fp = os.path.join(current_app.env_config.useraudiopath, newname)
            with open(fp, mode="wb") as fcopy:  # Use "wb" to write in binary mode
                while chunk := book.audio_stream.read(
                    8192
                ):  # Read the stream in chunks (e.g., 8 KB)
                    fcopy.write(chunk)
            book.audio_filename = newname

        repo = Repository(session)
        dbbook = repo.add(book)
        repo.commit()

        # Save any extracted illustrations for this book
        if getattr(book, "extracted_images", None):
            book_img_dir = os.path.join(
                current_app.env_config.bookimagespath, str(dbbook.id)
            )
            os.makedirs(book_img_dir, exist_ok=True)
            for fname, img_bytes in book.extracted_images.items():
                dest = os.path.join(book_img_dir, fname)
                with open(dest, "wb") as fimg:
                    fimg.write(img_bytes)

        return dbbook
