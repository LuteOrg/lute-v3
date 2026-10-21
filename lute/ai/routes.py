"""
Blueprint routes for Lute AI Dictionary and in-tab Settings.
"""

from flask import Blueprint, render_template, request, jsonify
from lute.db import db
from lute.models.language import Language
from lute.ai.service import (
    get_cached_lookup,
    save_cached_lookup,
    query_gemini_dictionary,
    get_gemini_api_key,
    get_all_settings,
    set_setting,
    get_cache_stats,
    get_cache_db_size,
    clear_cache,
    DEFAULT_SYSTEM_PROMPT,
    DEFAULT_MODEL,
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

    has_api_key = bool(get_gemini_api_key())

    return render_template(
        "ai/lookup.html",
        term=term,
        sentence=sentence,
        langid=langid,
        language_name=language_name,
        has_api_key=has_api_key,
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
        return jsonify({"error": "PARAM_ERROR", "message": "No term provided"}), 400

    api_key = get_gemini_api_key()
    if not api_key:
        return jsonify({
            "error": "NO_API_KEY",
            "message": "No Gemini API key configured. Please enter your API key in Settings."
        }), 400

    # 1. Check isolated SQLite cache if not forcing refresh
    if not force_refresh:
        cached = get_cached_lookup(term, sentence)
        if cached:
            return jsonify(cached)

    # 2. Query Gemini
    result = query_gemini_dictionary(term, sentence, language_name=language_name)

    # 3. Cache valid response
    if "error" not in result:
        try:
            save_cached_lookup(term, sentence, lang_id, result)
        except Exception as e:
            print(f"Warning: Failed to save to AI cache: {e}")

    return jsonify(result)


@bp.route("/api/settings", methods=["GET"])
def get_settings():
    """
    Return current user AI settings and cache statistics.
    """
    settings = get_all_settings()
    api_key = settings.get("gemini_api_key", "")

    # Mask key for privacy
    if api_key and len(api_key) > 8:
        masked_key = "••••••••" + api_key[-4:]
    elif api_key:
        masked_key = "••••••••"
    else:
        masked_key = ""

    return jsonify({
        "has_api_key": bool(api_key),
        "api_key_masked": masked_key,
        "model_name": settings.get("model_name", DEFAULT_MODEL),
        "system_prompt": settings.get("system_prompt", DEFAULT_SYSTEM_PROMPT),
        "default_system_prompt": DEFAULT_SYSTEM_PROMPT,
        "cache_count": get_cache_stats(),
        "cache_size": get_cache_db_size(),
    })


@bp.route("/api/settings", methods=["POST"])
def save_settings():
    """
    Save user AI settings into ai_settings table.
    """
    data = request.get_json(silent=True) or {}

    new_key = data.get("gemini_api_key")
    if new_key is not None:
        clean_key = new_key.strip()
        # Only update if user entered a real key (not the masked placeholder)
        if clean_key and not clean_key.startswith("••••"):
            set_setting("gemini_api_key", clean_key)
        elif clean_key == "":
            set_setting("gemini_api_key", "")

    new_model = data.get("model_name")
    if new_model is not None:
        clean_model = new_model.strip() or DEFAULT_MODEL
        set_setting("model_name", clean_model)

    new_prompt = data.get("system_prompt")
    if new_prompt is not None:
        clean_prompt = new_prompt.strip() or DEFAULT_SYSTEM_PROMPT
        set_setting("system_prompt", clean_prompt)

    return jsonify({"status": "ok", "message": "Settings saved successfully."})


@bp.route("/api/clear_cache", methods=["POST"])
def clear_ai_cache():
    """
    Clear all cached definitions and vacuum database.
    """
    clear_cache()
    return jsonify({
        "status": "ok",
        "message": "AI Cache cleared successfully.",
        "cache_count": 0,
        "cache_size": get_cache_db_size(),
    })
