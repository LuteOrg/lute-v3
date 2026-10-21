"""
Blueprint routes for Lute AI Dictionary.
"""

from flask import Blueprint, render_template, request, jsonify
from lute.db import db
from lute.models.language import Language
from lute.ai.service import (
    get_cached_lookup,
    save_cached_lookup,
    query_gemini_dictionary,
)

bp = Blueprint("ai", __name__, url_prefix="/ai")


@bp.route("/lookup_page", methods=["GET"])
def lookup_page():
    """
    Render the standalone AI dictionary tab iframe page.
    """
    langid = request.args.get("langid", "0")
    term = request.args.get("text", "").replace("\u200b", "").strip()
    sentence = request.args.get("sentence", "").replace("\u200b", "").strip()

    language_name = "English"
    try:
        lid = int(langid)
        if lid > 0:
            lang = db.session.get(Language, lid)
            if lang and lang.name:
                language_name = lang.name
    except Exception:
        pass

    return render_template(
        "ai/lookup.html",
        term=term,
        sentence=sentence,
        langid=langid,
        language_name=language_name,
    )


@bp.route("/api/lookup", methods=["POST"])
def api_lookup():
    """
    JSON API endpoint for fetching or caching AI definitions.
    """
    data = request.get_json(silent=True) or {}
    term = data.get("term", "").replace("\u200b", "").strip()
    sentence = data.get("sentence", "").replace("\u200b", "").strip()
    lang_id = data.get("lang_id", 0)
    language_name = data.get("language_name", "English")
    force_refresh = data.get("force_refresh", False)

    if not term:
        return jsonify({"error": "No term provided"}), 400

    # 1. Check isolated SQLite cache if not forcing refresh
    if not force_refresh:
        cached = get_cached_lookup(term, sentence)
        if cached:
            return jsonify(cached)

    # 2. Query Gemini 3.5 Flash Lite
    result = query_gemini_dictionary(term, sentence, language_name=language_name)

    # 3. Cache valid response
    if "error" not in result:
        try:
            save_cached_lookup(term, sentence, lang_id, result)
        except Exception as e:
            # Non-fatal if cache write fails
            print(f"Warning: Failed to save to AI cache: {e}")

    return jsonify(result)
