import os
import io
import zipfile
import shutil
import tempfile
from lute.app_factory import create_app
from lute.config.app_config import AppConfig
from lute.book.service import Service as BookService, FileTextExtraction
from lute.book.model import Book
from lute.parse.space_delimited_parser import SpaceDelimitedParser
from lute.models.language import Language
from lute.db import db

def create_sample_epub():
    """Build a minimal valid EPUB zip in memory with 2 images."""
    bio = io.BytesIO()
    with zipfile.ZipFile(bio, "w", zipfile.ZIP_DEFLATED) as z:
        # mimetype must be uncompressed
        z.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        
        container_xml = """<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>"""
        z.writestr("META-INF/container.xml", container_xml)
        
        content_opf = """<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Test Illustrated Book</dc:title>
    <dc:language>en</dc:language>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="chapter1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
    <item id="img1" href="images/cover.jpg" media-type="image/jpeg"/>
    <item id="img2" href="images/map.png" media-type="image/png"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="chapter1"/>
  </spine>
</package>"""
        z.writestr("OEBPS/content.opf", content_opf)
        
        chapter1_xhtml = """<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Chapter 1</title></head>
<body>
  <h1>Chapter 1: The Quest</h1>
  <p><img src="images/cover.jpg" alt="Cover Art" /></p>
  <p>The party reached the mysterious ancient ruins just before dusk.</p>
  <div><img src="images/map.png" alt="Map to Ruins" /></div>
  <p>They checked the map carefully before entering the dark cavern.</p>
</body>
</html>"""
        z.writestr("OEBPS/chapter1.xhtml", chapter1_xhtml)
        
        # Fake image bytes
        z.writestr("OEBPS/images/cover.jpg", b"\xFF\xD8\xFF\xE0\x00\x10JFIF_COVER_DATA")
        z.writestr("OEBPS/images/map.png", b"\x89PNG\r\n\x1a\n_MAP_DATA")
    
    bio.seek(0)
    return bio

def run_tests():
    print("--- 1. Testing EPUB Extraction ---")
    epub_stream = create_sample_epub()
    fte = FileTextExtraction()
    text = fte.get_file_content("test.epub", epub_stream)
    print("Extracted text:\n", repr(text))
    assert "[[img:cover.jpg]]" in text, "Missing [[img:cover.jpg]] marker"
    assert "[[img:map.png]]" in text, "Missing [[img:map.png]] marker"
    assert "The party reached" in text, "Missing chapter text"
    assert hasattr(fte, "extracted_images"), "Extraction missing extracted_images attribute"
    assert "cover.jpg" in fte.extracted_images, "cover.jpg not in extracted_images"
    assert "map.png" in fte.extracted_images, "map.png not in extracted_images"
    assert fte.extracted_images["cover.jpg"] == b"\xFF\xD8\xFF\xE0\x00\x10JFIF_COVER_DATA"
    print("EPUB extraction tests passed!")

    print("\n--- 2. Testing SpaceDelimitedParser with Image Markers ---")
    parser = SpaceDelimitedParser()
    lang = Language()
    lang.name = "English"
    lang.character_substitutions = ""
    lang.word_characters = "a-zA-Z"
    lang.regexp_split_sentences = ".!?"
    lang.exceptions_split_sentences = ""
    
    tokens = parser.get_parsed_tokens("Hello world\n\n[[img:cover.jpg]]\n\nNext paragraph.", lang)
    img_toks = [t for t in tokens if t.token == "[[img:cover.jpg]]"]
    assert len(img_toks) == 1, f"Expected 1 image token, got {len(img_toks)}"
    img_tok = img_toks[0]
    assert img_tok.is_word is False, "Image token should not be a word"
    assert img_tok.is_end_of_sentence is True, "Image token should be end of sentence"
    print("Parser tests passed!")

    print("\n--- 3. Testing Flask App, Import, Route & Rendering ---")
    config_path = "/home/axm/lute-v3-experimental/config.yml"
    app = create_app(config_path, {})
    app_config = app.env_config
    
    with app.app_context():
        # Setup book import
        b = Book()
        b.title = "Automated Test Illustrated Book"
        from lute.models.repositories import LanguageRepository
        lang_repo = LanguageRepository(db.session)
        en_lang = lang_repo.find_by_name("English")
        if not en_lang:
            from lute.db.setup.default_languages import main as setup_langs
            setup_langs(db.session)
            en_lang = lang_repo.find_by_name("English")
        b.language_id = en_lang.id
        b.threshold_page_tokens = 500
        b.text_stream = create_sample_epub()
        b.text_stream_filename = "test_illustrated.epub"
        
        svc = BookService()
        imported_book = svc.import_book(b, db.session)
        book_id = imported_book.id
        print(f"Book imported with ID: {book_id}, page count: {imported_book.page_count}")
        
        # Check image files written to disk
        expected_img_dir = os.path.join(app_config.bookimagespath, str(book_id))
        assert os.path.isdir(expected_img_dir), f"Directory {expected_img_dir} does not exist"
        cover_path = os.path.join(expected_img_dir, "cover.jpg")
        map_path = os.path.join(expected_img_dir, "map.png")
        assert os.path.isfile(cover_path), "cover.jpg file not written to disk"
        assert os.path.isfile(map_path), "map.png file not written to disk"
        with open(cover_path, "rb") as f:
            assert f.read() == b"\xFF\xD8\xFF\xE0\x00\x10JFIF_COVER_DATA"
        print("Image disk persistence verified!")

        # Test Flask routes with test client
        client = app.test_client()
        
        # Route: Serve image
        res_img = client.get(f"/book/{book_id}/image/cover.jpg")
        assert res_img.status_code == 200, f"Expected 200, got {res_img.status_code}"
        assert res_img.data == b"\xFF\xD8\xFF\xE0\x00\x10JFIF_COVER_DATA"
        assert res_img.content_type.startswith("image/jpeg") or "image" in res_img.content_type
        print("Image route GET /book/<id>/image/cover.jpg returned 200 with correct bytes!")
        
        # Route: Non-existent image
        res_404 = client.get(f"/book/{book_id}/image/nonexistent.jpg")
        assert res_404.status_code == 404, f"Expected 404, got {res_404.status_code}"
        print("Image route 404 for missing file verified!")
        
        # Route: Render page content
        res_page = client.get(f"/read/start_reading/{book_id}/1")
        assert res_page.status_code == 200, f"Expected 200, got {res_page.status_code}"
        html = res_page.data.decode("utf-8")
        assert f"/book/{book_id}/image/cover.jpg" in html, f"cover.jpg img src not in rendered page HTML"
        assert f"/book/{book_id}/image/map.png" in html, f"map.png img src not in rendered page HTML"
        assert 'class="book-illustration"' in html, "Missing class book-illustration in HTML"
        assert 'class="book-illustration-container"' in html, "Missing class book-illustration-container in HTML"
        print("Page rendering verified! Images properly embedded in reading pane HTML.")

        # Test Book Deletion cleans up images
        del_res = client.post(f"/book/delete/{book_id}")
        assert not os.path.exists(expected_img_dir), f"Image directory {expected_img_dir} should be deleted after book deletion"
        print("Book deletion cleaned up image directory successfully!")

    print("\nALL AUTOMATED TESTS PASSED SUCCESSFULLY! 🎉")

if __name__ == "__main__":
    run_tests()
