"""
Blueprint routes for Lute AI Dictionary and in-tab Settings.
"""

from flask import Blueprint, render_template, request, jsonify, Response
from lute.db import db
from lute.models.language import Language
from lute.ai.service import (
    get_cached_lookup,
    save_cached_lookup,
    query_gemini_dictionary,
    get_gemini_api_key,
    get_all_settings,
    get_setting,
    set_setting,
    get_cache_stats,
    get_cache_db_size,
    clear_cache,
    get_term_audio_service,
    get_audio_cache_stats,
    get_audio_cache_db_size,
    clear_audio_cache,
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
    native_language = get_setting("native_language", "Spanish")

    # Autoplay audio check per language (defaults to True for French, False for others)
    audio_autoplay_key = f"audio_autoplay_{language_name}"
    default_autoplay = "true" if language_name.lower() == "french" else "false"
    audio_autoplay = get_setting(audio_autoplay_key, default_autoplay).lower() == "true"

    return render_template(
        "ai/lookup.html",
        term=term,
        sentence=sentence,
        langid=langid,
        language_name=language_name,
        native_language=native_language,
        has_api_key=has_api_key,
        audio_autoplay=audio_autoplay,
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

    # 1. Check isolated SQLite cache if not forcing refresh (reuses cache across sentences)
    if not force_refresh:
        cached = get_cached_lookup(term, sentence, lang_id=lang_id)
        if cached:
            return jsonify(cached)

    # 2. Query Gemini
    native_language = get_setting("native_language", "Spanish")
    result = query_gemini_dictionary(term, sentence, language_name=language_name, native_language=native_language)

    # 3. Cache valid response
    if "error" not in result:
        try:
            save_cached_lookup(term, sentence, lang_id, result)
        except Exception as e:
            print(f"Warning: Failed to save to AI cache: {e}")

    return jsonify(result)


@bp.route("/api/audio", methods=["GET"])
def get_audio():
    """
    Serve speech audio for a term in target language.
    Cached in isolated ai_audio_cache.db.
    """
    term = request.args.get("term", "").replace("\u200b", "").strip()
    lang = request.args.get("lang", "French").strip()

    if not term:
        return jsonify({"error": "PARAM_ERROR", "message": "No term provided"}), 400

    audio_bytes, mime_type = get_term_audio_service(term, lang)
    if not audio_bytes:
        return jsonify({"error": "TTS_ERROR", "message": "Failed to generate audio"}), 500

    return Response(audio_bytes, mimetype=mime_type)


@bp.route("/api/audio/clear_cache", methods=["POST"])
def clear_audio_cache_endpoint():
    """
    Clear all cached audio recordings and vacuum ai_audio_cache.db.
    """
    clear_audio_cache()
    return jsonify({
        "status": "ok",
        "message": "Audio Cache cleared successfully.",
        "audio_cache_count": 0,
        "audio_cache_size": get_audio_cache_db_size(),
    })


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

    eleven_key = settings.get("elevenlabs_api_key", "")
    if eleven_key and len(eleven_key) > 8:
        masked_eleven = "••••••••" + eleven_key[-4:]
    elif eleven_key:
        masked_eleven = "••••••••"
    else:
        masked_eleven = ""

    return jsonify({
        "has_api_key": bool(api_key),
        "api_key_masked": masked_key,
        "api_key": api_key,
        "model_name": settings.get("model_name", DEFAULT_MODEL),
        "native_language": settings.get("native_language", "Spanish"),
        "system_prompt": settings.get("system_prompt", DEFAULT_SYSTEM_PROMPT),
        "default_system_prompt": DEFAULT_SYSTEM_PROMPT,
        "cache_count": get_cache_stats(),
        "cache_size": get_cache_db_size(),
        "audio_autoplay_French": get_setting("audio_autoplay_French", "true").lower() == "true",
        "audio_autoplay_English": get_setting("audio_autoplay_English", "false").lower() == "true",
        "audio_provider": get_setting("audio_provider", "edge-tts"),
        "audio_rate": get_setting("audio_rate", "-10%"),
        "audio_voice_French": get_setting("audio_voice_French", "fr-FR-HenriNeural"),
        "audio_voice_English": get_setting("audio_voice_English", "en-US-GuyNeural"),
        "elevenlabs_api_key": eleven_key,
        "elevenlabs_api_key_masked": masked_eleven,
        "audio_cache_count": get_audio_cache_stats(),
        "audio_cache_size": get_audio_cache_db_size(),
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

    new_native_lang = data.get("native_language")
    if new_native_lang is not None:
        clean_native = new_native_lang.strip() or "Spanish"
        set_setting("native_language", clean_native)

    new_prompt = data.get("system_prompt")
    if new_prompt is not None:
        clean_prompt = new_prompt.strip() or DEFAULT_SYSTEM_PROMPT
        set_setting("system_prompt", clean_prompt)

    # Save audio settings
    for field in [
        "audio_autoplay_French",
        "audio_autoplay_English",
        "audio_provider",
        "audio_rate",
        "audio_voice_French",
        "audio_voice_English"
    ]:
        if field in data:
            set_setting(field, str(data[field]))

    if "elevenlabs_api_key" in data:
        el_key = str(data["elevenlabs_api_key"]).strip()
        if el_key and not el_key.startswith("••••"):
            set_setting("elevenlabs_api_key", el_key)
        elif el_key == "":
            set_setting("elevenlabs_api_key", "")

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
