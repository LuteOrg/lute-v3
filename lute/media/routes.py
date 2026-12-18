"""
Blueprint routes for Sidecar Media Sync (/media/import, /media/api/*, /media/stream/*).
"""

import json
import mimetypes
import os
from flask import Blueprint, flash, jsonify, redirect, render_template, request, send_file

import lute.utils.formutils
from lute.book.model import Repository as BookModelRepository
from lute.db import db
from lute.models.repositories import UserSettingRepository
from lute.media.service import (
    ALLOWED_AUDIO_EXTS,
    ALLOWED_MEDIA_EXTS,
    ALLOWED_VIDEO_EXTS,
    create_synced_book,
    extract_local_subtitles,
    fetch_youtube_metadata_and_subtitles,
    get_all_book_cues,
    get_book_media,
    get_media_duration,
    get_page_cues,
    save_book_media_progress,
)

bp = Blueprint("media", __name__, url_prefix="/media")


def _parse_book_tags(raw_value):
    """Parse Tagify JSON input (or comma-separated fallback) into a list of tag strings."""
    raw = (raw_value or "").strip()
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            tags = []
            for item in parsed:
                val = item.get("value") if isinstance(item, dict) else item
                cleaned = str(val or "").strip()
                if cleaned:
                    tags.append(cleaned)
            return tags
    except (ValueError, TypeError):
        pass
    return [t.strip() for t in raw.split(",") if t.strip()]


def _parse_words_per_page(raw_value, default=250):
    """Parse and validate Words per page (1..1500)."""
    raw = (raw_value or "").strip()
    if not raw:
        return default
    try:
        val = int(raw)
    except ValueError as e:
        raise ValueError("Words per page must be a number between 1 and 1500.") from e
    if val < 1 or val > 1500:
        raise ValueError("Words per page must be a number between 1 and 1500.")
    return val


@bp.route("/import", methods=["GET", "POST"])
def import_media():
    """Render and handle YouTube / Local Video+Subtitle import."""
    lang_choices = lute.utils.formutils.language_choices(db.session)
    usrepo = UserSettingRepository(db.session)
    try:
        current_lang_id = int(usrepo.get_value("current_language_id"))
    except Exception:
        current_lang_id = lang_choices[0][0] if lang_choices else 1

    book_tags_whitelist = BookModelRepository(db.session).get_book_tags()
    book_tags_value = ""
    threshold_page_tokens = 250

    if request.method == "POST":
        mode = (request.form.get("mode") or "youtube").strip()
        language_id = request.form.get("language_id", current_lang_id)
        custom_title = (request.form.get("title") or "").strip()
        book_tags_value = request.form.get("book_tags", "")
        raw_wpp = (request.form.get("threshold_page_tokens") or "").strip()
        threshold_page_tokens = raw_wpp or 250

        try:
            parsed_tags = _parse_book_tags(book_tags_value)
            words_per_page = _parse_words_per_page(raw_wpp)

            if mode == "youtube":
                yt_url = (request.form.get("youtube_url") or "").strip()
                sub_lang = (request.form.get("sub_lang") or "").strip()
                if not yt_url:
                    raise ValueError("Please enter a YouTube URL.")

                lang_name = dict(lang_choices).get(int(language_id), "French")
                meta = fetch_youtube_metadata_and_subtitles(
                    yt_url, language_name=lang_name, sub_lang_override=sub_lang
                )
                book = create_synced_book(
                    session=db.session,
                    language_id=language_id,
                    title=custom_title or meta["title"],
                    media_type="youtube",
                    source_ref=meta["video_id"],
                    cues=meta["cues"],
                    source_url=yt_url,
                    duration_sec=meta["duration"],
                    tags=parsed_tags,
                    words_per_page=words_per_page,
                )
                return redirect(f"/read/{book.id}/page/1", 302)

            if mode == "local":
                media_path = (request.form.get("media_path") or "").strip().strip('"').strip("'")
                if not media_path:
                    raise ValueError("Please enter the absolute path to your local video or audio file.")
                if not os.path.isfile(media_path):
                    raise ValueError(f"File not found: {media_path}")

                _, ext = os.path.splitext(media_path)
                ext = ext.lower()
                if ext not in ALLOWED_MEDIA_EXTS:
                    raise ValueError(f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_MEDIA_EXTS))}")

                sub_file = request.files.get("subtitle_file")
                cues = extract_local_subtitles(
                    media_path,
                    uploaded_subtitle_stream=sub_file.stream if sub_file and sub_file.filename else None,
                    uploaded_filename=sub_file.filename if sub_file else None,
                )
                media_type = "local_video" if ext in ALLOWED_VIDEO_EXTS else "local_audio"
                duration = get_media_duration(media_path) or (cues[-1]["end_sec"] if cues else 0.0)
                fallback_title = os.path.splitext(os.path.basename(media_path))[0].replace("_", " ")

                book = create_synced_book(
                    session=db.session,
                    language_id=language_id,
                    title=custom_title or fallback_title,
                    media_type=media_type,
                    source_ref=os.path.abspath(media_path),
                    cues=cues,
                    source_url=None,
                    duration_sec=duration,
                    tags=parsed_tags,
                    words_per_page=words_per_page,
                )
                return redirect(f"/read/{book.id}/page/1", 302)

            raise ValueError(f"Unknown import mode: {mode}")

        except Exception as e:
            flash(f"Media import error: {str(e)}", "notice")

    return render_template(
        "media/import.html",
        language_choices=lang_choices,
        current_language_id=current_lang_id,
        tags=book_tags_whitelist,
        book_tags_value=book_tags_value,
        threshold_page_tokens=threshold_page_tokens,
    )


@bp.route("/api/book/<int:book_id>/info", methods=["GET"])
def api_book_info(book_id):
    """Return whether a book has synced video/audio metadata."""
    info = get_book_media(book_id)
    if not info:
        return jsonify({"has_media": False})
    return jsonify(info)


@bp.route("/api/book/<int:book_id>/page/<int:page_num>/cues", methods=["GET"])
def api_page_cues(book_id, page_num):
    """Return ordered timestamp cues for a book page."""
    cues = get_page_cues(book_id, page_num)
    return jsonify({"cues": cues})


@bp.route("/api/book/<int:book_id>/cues", methods=["GET"])
def api_all_book_cues(book_id):
    """Return all timestamp cues grouped by page_num for zero-flicker page turns."""
    return jsonify({"pages": get_all_book_cues(book_id)})


@bp.route("/api/book/<int:book_id>/progress", methods=["POST"])
def api_save_progress(book_id):
    """Save current playback position for a media book."""
    data = request.get_json(silent=True) or {}
    pos = data.get("time", 0)
    try:
        pos = max(0.0, float(pos))
    except (TypeError, ValueError):
        pos = 0.0
    save_book_media_progress(book_id, pos)
    return jsonify({"ok": True, "time": pos})


@bp.route("/stream/<int:book_id>", methods=["GET"])
def stream_media(book_id):
    """Stream local video/audio file with HTTP 206 Partial Content support."""
    info = get_book_media(book_id)
    if not info or info["media_type"] not in ("local_video", "local_audio"):
        return jsonify({"error": "No local media associated with this book"}), 404

    path = info["source_ref"]
    _, ext = os.path.splitext(path)
    if ext.lower() not in ALLOWED_MEDIA_EXTS or not os.path.isfile(path):
        return jsonify({"error": "Media file not found or invalid type"}), 404

    mime, _ = mimetypes.guess_type(path)
    if not mime:
        mime = "video/mp4" if ext.lower() in ALLOWED_VIDEO_EXTS else "audio/mpeg"

    return send_file(path, mimetype=mime, conditional=True, max_age=0)
