"""
Sidecar Media Sync service: manages media_sync.db, parses SRT/VTT subtitles
(including YouTube rolling captions), invokes yt-dlp/ffmpeg when needed,
and creates synced Lute books without altering lute.db schema.
"""

import glob
import html
import json
import os
import re
import shutil
import sqlite3
import subprocess
import tempfile
import urllib.parse

from flask import current_app
from lute.book.model import Book as DTOBook
from lute.book.service import Service as BookService
from lute.models.language import Language

ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mkv", ".mov", ".m4v"}
ALLOWED_AUDIO_EXTS = {".mp3", ".m4a", ".ogg", ".opus", ".wav", ".flac"}
ALLOWED_MEDIA_EXTS = ALLOWED_VIDEO_EXTS | ALLOWED_AUDIO_EXTS

LANG_ISO_MAP = {
    "french": "fr",
    "english": "en",
    "spanish": "es",
    "german": "de",
    "italian": "it",
    "portuguese": "pt",
    "japanese": "ja",
    "korean": "ko",
    "chinese": "zh",
    "russian": "ru",
    "dutch": "nl",
    "arabic": "ar",
    "turkish": "tr",
    "polish": "pl",
    "swedish": "sv",
}


def get_media_db_path():
    """Return path to isolated media_sync.db inside datapath."""
    datapath = current_app.config.get("DATAPATH") if current_app else "."
    return os.path.join(datapath, "media_sync.db")


def _init_media_db(db_path):
    """Ensure book_media and book_cues tables and indexes exist."""
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS book_media (
                book_id INTEGER PRIMARY KEY,
                media_type TEXT NOT NULL,
                source_ref TEXT NOT NULL,
                source_url TEXT,
                duration_sec REAL DEFAULT 0,
                last_position_sec REAL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        cols = {r[1] for r in conn.execute("PRAGMA table_info(book_media)").fetchall()}
        if "last_position_sec" not in cols:
            conn.execute("ALTER TABLE book_media ADD COLUMN last_position_sec REAL DEFAULT 0")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS book_cues (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                book_id INTEGER NOT NULL,
                page_num INTEGER NOT NULL,
                para_index INTEGER NOT NULL,
                start_sec REAL NOT NULL,
                end_sec REAL NOT NULL,
                cue_text TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_book_cues_lookup
            ON book_cues (book_id, page_num, para_index);
            """
        )
        conn.commit()


def _parse_timestamp_seconds(ts_str):
    """Convert VTT/SRT timestamp (HH:MM:SS.mmm, HH:MM:SS,mmm, or MM:SS.mmm) to float seconds."""
    ts = ts_str.strip().replace(",", ".")
    parts = ts.split(":")
    if len(parts) == 3:
        h, m, s = float(parts[0]), float(parts[1]), float(parts[2])
        return h * 3600.0 + m * 60.0 + s
    if len(parts) == 2:
        m, s = float(parts[0]), float(parts[1])
        return m * 60.0 + s
    return float(parts[0])


def _clean_cue_text(raw):
    """Strip VTT/SRT inline tags, ASS overrides, and normalize whitespace."""
    # Remove <00:01:02.300>, <c>, <i>, <b>, etc.
    cleaned = re.sub(r"<[^>]+>", "", raw)
    # Remove ASS/SSA tags like {\an8}
    cleaned = re.sub(r"\{\\[^}]+\}", "", cleaned)
    cleaned = html.unescape(cleaned)
    # Collapse newlines and whitespace inside a single cue
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


_TS_LINE_RE = re.compile(
    r"^\s*(?:(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*(?:(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3})"
)


def parse_subtitle_cues(raw_text):
    """
    Parse SRT or VTT subtitle text into clean list of dicts:
    [{"start_sec": float, "end_sec": float, "text": str}, ...]
    Handles YouTube rolling auto-captions by deduplicating repeated lines.
    """
    if not raw_text:
        return []

    text = raw_text.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    lines = text.split("\n")

    raw_cues = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i].strip()
        if not line or line.startswith("WEBVTT") or line.startswith("Kind:") or line.startswith("Language:") or line.startswith("NOTE") or line.startswith("STYLE"):
            i += 1
            continue

        m = _TS_LINE_RE.match(line)
        if not m:
            i += 1
            continue

        # Extract start and end timestamps
        arrow_parts = line.split("-->")
        start_tok = arrow_parts[0].strip()
        end_tok = arrow_parts[1].strip().split()[0]
        try:
            start_sec = _parse_timestamp_seconds(start_tok)
            end_sec = _parse_timestamp_seconds(end_tok)
        except ValueError:
            i += 1
            continue

        i += 1
        cue_lines = []
        while i < n and lines[i].strip() != "":
            cue_lines.append(lines[i].strip())
            i += 1

        # Deduplicate rolling lines inside a single cue block if needed
        cleaned_lines = []
        for cl in cue_lines:
            c_txt = _clean_cue_text(cl)
            if c_txt and (not cleaned_lines or cleaned_lines[-1] != c_txt):
                cleaned_lines.append(c_txt)

        joined = " ".join(cleaned_lines).strip()
        if joined:
            raw_cues.append({
                "start_sec": round(start_sec, 3),
                "end_sec": round(max(end_sec, start_sec + 0.2), 3),
                "text": joined,
                "raw_lines": cleaned_lines,
            })

    # Collapse YouTube rolling captions across consecutive cues:
    # Often cue N has [lineA, lineB] and cue N+1 has [lineB, lineC] or cue N+1 starts with cue N text.
    deduped = []
    prev_last_line = ""
    for cue in raw_cues:
        rl = cue["raw_lines"]
        if len(rl) >= 2 and rl[0] == prev_last_line:
            rl = rl[1:]
        candidate_text = " ".join(rl).strip()
        if not candidate_text:
            continue

        if deduped:
            prev = deduped[-1]
            # Exact duplicate within tiny gap
            if candidate_text == prev["text"]:
                prev["end_sec"] = max(prev["end_sec"], cue["end_sec"])
                prev_last_line = rl[-1]
                continue
            # Rolling prefix expansion (prev.text is strict prefix of candidate_text)
            if candidate_text.startswith(prev["text"] + " "):
                suffix = candidate_text[len(prev["text"]):].strip()
                if suffix:
                    candidate_text = suffix
                else:
                    prev["end_sec"] = max(prev["end_sec"], cue["end_sec"])
                    prev_last_line = rl[-1]
                    continue

        deduped.append({
            "start_sec": cue["start_sec"],
            "end_sec": cue["end_sec"],
            "text": candidate_text,
        })
        prev_last_line = rl[-1]

    # Ensure monotonic, non-overlapping tiny gaps don't break active cue lookup
    for idx in range(len(deduped) - 1):
        if deduped[idx]["end_sec"] > deduped[idx + 1]["start_sec"]:
            deduped[idx]["end_sec"] = deduped[idx + 1]["start_sec"]

    return deduped


def extract_youtube_video_id(url):
    """Extract 11-char YouTube video ID from standard, short, or shorts URLs."""
    if not url:
        return None
    url = url.strip()
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()
    if host in ("youtu.be", "www.youtu.be"):
        vid = parsed.path.lstrip("/").split("/")[0]
        return vid or None
    if "youtube.com" in host or "youtube-nocookie.com" in host:
        if parsed.path == "/watch":
            qs = urllib.parse.parse_qs(parsed.query)
            return (qs.get("v") or [None])[0]
        for prefix in ("/shorts/", "/embed/", "/live/"):
            if parsed.path.startswith(prefix):
                return parsed.path[len(prefix):].split("/")[0] or None
    # Fallback regex
    m = re.search(r"(?:v=|youtu\.be/|shorts/)([A-Za-z0-9_-]{11})", url)
    return m.group(1) if m else None


def _get_yt_dlp_bin():
    return shutil.which("yt-dlp") or "/home/axm/.local/bin/yt-dlp"


def fetch_youtube_metadata_and_subtitles(url, language_name="French", sub_lang_override=None):
    """
    Use yt-dlp (--skip-download) to fetch YouTube title, duration, and VTT subtitles.
    Returns dict: {video_id, title, duration, cues, sub_lang_used, is_auto}.
    """
    video_id = extract_youtube_video_id(url)
    if not video_id:
        raise ValueError("Invalid YouTube URL. Could not extract video ID.")

    yt_dlp = _get_yt_dlp_bin()
    if not os.path.exists(yt_dlp):
        raise RuntimeError(f"yt-dlp not found at {yt_dlp}")

    iso = (sub_lang_override or "").strip().lower()
    if not iso:
        iso = LANG_ISO_MAP.get((language_name or "").strip().lower(), "en")

    with tempfile.TemporaryDirectory() as tmpdir:
        out_tmpl = os.path.join(tmpdir, "%(id)s.%(ext)s")
        cmd = [
            yt_dlp,
            "--skip-download",
            "--no-simulate",
            "--ignore-errors",
            "--no-playlist",
            "--write-subs",
            "--write-auto-subs",
            "--sub-format", "vtt",
            "--sub-langs", f"{iso},{iso}-orig,{iso}-*",
            "--print", "%(title)s\t%(duration)s",
            "-o", out_tmpl,
            f"https://www.youtube.com/watch?v={video_id}",
        ]
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=45)
        stdout_str = proc.stdout.decode("utf-8", errors="replace").strip()
        stderr_str = proc.stderr.decode("utf-8", errors="replace").strip()

        vtt_files = sorted(glob.glob(os.path.join(tmpdir, "*.vtt")))
        if proc.returncode != 0 and not vtt_files:
            raise RuntimeError(f"yt-dlp failed: {stderr_str or stdout_str}")

        title = f"YouTube ({video_id})"
        duration = 0.0
        if stdout_str:
            first_line = stdout_str.splitlines()[0]
            parts = first_line.split("\t")
            if parts[0].strip() and parts[0].strip() != "NA":
                title = parts[0].strip()
            if len(parts) > 1:
                try:
                    duration = float(parts[1])
                except ValueError:
                    duration = 0.0

        if not vtt_files:
            avail_msg = ""
            try:
                info_proc = subprocess.run(
                    [yt_dlp, "--skip-download", "--no-playlist", "--dump-single-json", f"https://www.youtube.com/watch?v={video_id}"],
                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=25
                )
                if info_proc.returncode == 0 and info_proc.stdout:
                    info_json = json.loads(info_proc.stdout.decode("utf-8", errors="replace"))
                    manual_langs = sorted((info_json.get("subtitles") or {}).keys())
                    auto_langs = [k for k in sorted((info_json.get("automatic_captions") or {}).keys()) if "-" not in k][:10]
                    avail = sorted(set(manual_langs + auto_langs))
                    if avail:
                        avail_msg = f" Available: {', '.join(avail[:12])}."
            except Exception:
                pass
            raise ValueError(
                f"No '{iso}' subtitles found on YouTube for this video.{avail_msg} "
                "Try entering another subtitle code (e.g. 'fr', 'en', 'es')."
            )

        # Pick best VTT: exact .{iso}.vtt > .{iso}-orig.vtt > .{iso}-*.vtt > first available
        chosen_vtt = vtt_files[0]
        for priority_pattern in (f".{iso}.vtt", f".{iso}-orig.vtt", f".{iso}-"):
            matched = [vf for vf in vtt_files if priority_pattern in os.path.basename(vf)]
            if matched:
                chosen_vtt = matched[0]
                break

        with open(chosen_vtt, "r", encoding="utf-8", errors="replace") as f:
            raw_vtt = f.read()

        cues = parse_subtitle_cues(raw_vtt)
        if not cues:
            raise ValueError("Subtitle file was downloaded but contained no readable text cues.")

        return {
            "video_id": video_id,
            "title": title[:180],
            "duration": duration or (cues[-1]["end_sec"] if cues else 0.0),
            "cues": cues,
            "sub_file": os.path.basename(chosen_vtt),
        }


def extract_local_subtitles(media_path, uploaded_subtitle_stream=None, uploaded_filename=None):
    """
    Resolve subtitle cues for a local media file:
    1. Explicit uploaded .srt/.vtt file
    2. Sidecar .srt or .vtt next to the media file (same base name)
    3. Embedded subtitle track via ffmpeg (for .mkv/.mp4)
    """
    if uploaded_subtitle_stream and uploaded_filename:
        raw_bytes = uploaded_subtitle_stream.read()
        if raw_bytes:
            raw_text = raw_bytes.decode("utf-8-sig", errors="replace")
            cues = parse_subtitle_cues(raw_text)
            if cues:
                return cues

    base, _ = os.path.splitext(media_path)
    for ext in (".srt", ".vtt", ".SRT", ".VTT"):
        candidate = base + ext
        if os.path.exists(candidate):
            with open(candidate, "r", encoding="utf-8-sig", errors="replace") as f:
                cues = parse_subtitle_cues(f.read())
                if cues:
                    return cues

    ffmpeg_bin = shutil.which("ffmpeg") or "/usr/bin/ffmpeg"
    if os.path.exists(ffmpeg_bin):
        cmd = [ffmpeg_bin, "-v", "error", "-i", media_path, "-map", "0:s:0", "-f", "webvtt", "-"]
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=25)
        if proc.returncode == 0 and proc.stdout:
            cues = parse_subtitle_cues(proc.stdout.decode("utf-8", errors="replace"))
            if cues:
                return cues

    raise ValueError(
        "No subtitles found. Please upload a .srt/.vtt file or place one next to the video."
    )


def get_media_duration(media_path):
    """Probe duration in seconds using ffprobe if available."""
    ffprobe = shutil.which("ffprobe") or "/usr/bin/ffprobe"
    if not os.path.exists(ffprobe):
        return 0.0
    try:
        cmd = [
            ffprobe, "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", media_path
        ]
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)
        if proc.returncode == 0:
            return float(proc.stdout.decode("utf-8").strip() or 0.0)
    except Exception:
        pass
    return 0.0


def _group_cues_into_pages(cues, max_words_per_page=250, word_counter=None):
    """Group cues into balanced reading pages, preserving 1 cue per line."""
    limit = max(1, int(max_words_per_page or 250))
    pages = []
    current = []
    word_acc = 0
    for cue in cues:
        words = word_counter(cue["text"]) if word_counter else len(cue["text"].split())
        if current and (word_acc + words > limit):
            pages.append(current)
            current = []
            word_acc = 0
        current.append(cue)
        word_acc += words
    if current:
        pages.append(current)
    return pages


def create_synced_book(
    session,
    language_id,
    title,
    media_type,
    source_ref,
    cues,
    source_url=None,
    duration_sec=0.0,
    tags=None,
    words_per_page=250,
):
    """
    Create a standard Lute Book via BookService (untouched lute.db schema) and
    save exact (page_num, para_index, start_sec, end_sec) mappings into media_sync.db.
    """
    lang = session.get(Language, int(language_id))
    if not lang:
        raise ValueError(f"Language ID {language_id} not found.")

    max_words = max(1, int(words_per_page or 250))

    def _count_cue_words(text):
        try:
            toks = lang.parser.get_parsed_tokens(text, lang)
            return sum(1 for t in toks if t.is_word)
        except Exception:
            return len(text.split())

    pages_of_cues = _group_cues_into_pages(
        cues,
        max_words_per_page=max_words,
        word_counter=_count_cue_words,
    )
    if not pages_of_cues:
        raise ValueError("No subtitle cues to import.")

    page_texts = []
    for p_cues in pages_of_cues:
        page_texts.append("\n".join(c["text"] for c in p_cues))

    full_text = "\n---\n".join(page_texts)

    b = DTOBook()
    b.language_id = lang.id
    b.title = (title or "Synced Media").strip()[:200]
    b.text = full_text
    b.source_uri = source_url or (source_ref if media_type == "youtube" else None)
    # High threshold so Lute preserves our explicit '---' page boundaries
    b.threshold_page_tokens = max(100000, max_words * 10)
    for t in (tags or []):
        cleaned = str(t).strip()
        if cleaned:
            b.add_tag(cleaned[:20])

    svc = BookService()
    dbbook = svc.import_book(b, session)

    # Save media metadata & 1-to-1 cues into isolated media_sync.db
    db_path = get_media_db_path()
    _init_media_db(db_path)

    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute("DELETE FROM book_media WHERE book_id = ?", (dbbook.id,))
        conn.execute("DELETE FROM book_cues WHERE book_id = ?", (dbbook.id,))
        conn.execute(
            """
            INSERT INTO book_media (book_id, media_type, source_ref, source_url, duration_sec)
            VALUES (?, ?, ?, ?, ?)
            """,
            (dbbook.id, media_type, source_ref, source_url, float(duration_sec or 0.0)),
        )

        cue_rows = []
        for page_idx, p_cues in enumerate(pages_of_cues, start=1):
            for para_idx, c in enumerate(p_cues):
                cue_rows.append((
                    dbbook.id,
                    page_idx,
                    para_idx,
                    float(c["start_sec"]),
                    float(c["end_sec"]),
                    c["text"],
                ))

        conn.executemany(
            """
            INSERT INTO book_cues (book_id, page_num, para_index, start_sec, end_sec, cue_text)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            cue_rows,
        )
        conn.commit()

    return dbbook


def get_book_media(book_id):
    """Return book_media dict for book_id or None."""
    db_path = get_media_db_path()
    if not os.path.exists(db_path):
        return None
    _init_media_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            "SELECT book_id, media_type, source_ref, source_url, duration_sec, COALESCE(last_position_sec, 0) AS last_position_sec FROM book_media WHERE book_id = ?",
            (int(book_id),),
        ).fetchone()
        if not row:
            return None
        total_cues = conn.execute(
            "SELECT COUNT(*) FROM book_cues WHERE book_id = ?",
            (int(book_id),),
        ).fetchone()[0]
        return {
            "has_media": True,
            "book_id": row["book_id"],
            "media_type": row["media_type"],
            "source_ref": row["source_ref"],
            "source_url": row["source_url"],
            "duration_sec": row["duration_sec"],
            "last_position_sec": float(row["last_position_sec"] or 0.0),
            "total_cues": total_cues,
        }


def save_book_media_progress(book_id, position_sec):
    """Persist last playback position (seconds) for a media book."""
    db_path = get_media_db_path()
    if not os.path.exists(db_path):
        return False
    _init_media_db(db_path)
    pos = max(0.0, float(position_sec or 0.0))
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute(
            "UPDATE book_media SET last_position_sec = ? WHERE book_id = ?",
            (pos, int(book_id)),
        )
        conn.commit()
    return True


def get_page_cues(book_id, page_num):
    """Return ordered list of cues for a specific book page."""
    db_path = get_media_db_path()
    if not os.path.exists(db_path):
        return []
    _init_media_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT para_index, start_sec, end_sec, cue_text
            FROM book_cues
            WHERE book_id = ? AND page_num = ?
            ORDER BY para_index ASC
            """,
            (int(book_id), int(page_num)),
        ).fetchall()
        return [
            {
                "para_index": r["para_index"],
                "start_sec": r["start_sec"],
                "end_sec": r["end_sec"],
            }
            for r in rows
        ]


def get_all_book_cues(book_id):
    """Return dict mapping str(page_num) -> ordered list of cues for the entire book."""
    db_path = get_media_db_path()
    if not os.path.exists(db_path):
        return {}
    _init_media_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT page_num, para_index, start_sec, end_sec
            FROM book_cues
            WHERE book_id = ?
            ORDER BY page_num ASC, para_index ASC
            """,
            (int(book_id),),
        ).fetchall()
        pages = {}
        for r in rows:
            p = str(r["page_num"])
            pages.setdefault(p, []).append(
                {
                    "para_index": r["para_index"],
                    "start_sec": r["start_sec"],
                    "end_sec": r["end_sec"],
                }
            )
        return pages
