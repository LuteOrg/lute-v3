"""
AI dictionary lookup service using Gemini 3.5 Flash Lite with isolated SQLite cache
and manual UI settings storage. Zero dependency on system environment variables.
"""

import os
import json
import hashlib
import sqlite3
import urllib.request
import urllib.error
import asyncio
from flask import current_app


DEFAULT_MODEL = "gemini-3.5-flash-lite"
DEFAULT_NATIVE_LANGUAGE = "Spanish"
API_URL_TEMPLATE = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"

DEFAULT_SYSTEM_PROMPT = (
    "You are an expert language lexicographer and tutor.\n"
    "Analyze the requested term within the given sentence context.\n"
    "CRITICAL REQUIREMENTS:\n"
    "- LANGUAGE RULES:\n"
    "  * If {target_lang} is English: All definitions, synonyms, examples, and notes MUST be written strictly in English.\n"
    "  * If {target_lang} is NOT English (e.g. French): All contextual definitions, explanations, and notes MUST be written in English for maximum learner clarity, while providing {target_lang} lemma/synonyms and {target_lang} examples with English translations in parentheses.\n"
    "  * ONLY the 'translations' field MUST be written in the user's NATIVE language ({native_lang}).\n"
    "- PART OF SPEECH & CANONICAL LEMMAS:\n"
    "  * The 'part_of_speech' MUST accurately identify the grammatical category of the term in context (e.g. 'adjective', 'verb', 'noun', 'adverb').\n"
    "  * 'translations' and 'synonyms' MUST match the term's part of speech and be in base dictionary form (lemma).\n"
    "  * For VERBS ONLY:\n"
    "    - 'translations' ({native_lang}): write in the infinitive (e.g. '-ar', '-er', '-ir' in Spanish like 'mirar', 'comprender').\n"
    "    - 'synonyms': write in the full infinitive (e.g. 'to stare', 'to gaze' or target language infinitive).\n"
    "  * For ADJECTIVES, NOUNS, and ADVERBS:\n"
    "    - NEVER prefix synonyms with 'to '! Synonyms MUST be of the same grammatical category.\n"
    "    - Nouns MUST be in the singular form (unless inherently plural like 'scissors' / 'tijeras').\n"
    "    - Adjectives MUST be in base positive form (masculine singular in Spanish).\n\n"
    "Return ONLY a JSON object with this exact schema:\n"
    "{\n"
    '  "term": "the requested term as provided",\n'
    '  "lemma": "base dictionary form / infinitive / singular in {target_lang}",\n'
    '  "part_of_speech": "part of speech (e.g. adjective, verb, noun)",\n'
    '  "contextual_meaning": "Precise, concise explanation in English (1-2 sentences) of what the term means in this specific context.",\n'
    '  "translations": ["1-3 concise base-form translation equivalents in {native_lang} (infinitive for verbs, singular for nouns)"],\n'
    '  "synonyms": ["2-3 concise base-form synonyms in {target_lang} matching the exact part of speech."],\n'
    '  "examples": ["2 natural example sentences in {target_lang} with English translations in parentheses demonstrating real usage"],\n'
    '  "notes": "Brief nuance, register, or grammatical note in English (optional, max 15 words)."\n'
    "}"
)


def get_cache_db_path():
    """Return path to isolated ai_cache.db inside datapath."""
    datapath = current_app.config.get("DATAPATH") if current_app else "."
    return os.path.join(datapath, "ai_cache.db")


def _init_cache_db(db_path):
    """Ensure ai_cache and ai_settings tables and indexes exist."""
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_cache (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                term TEXT NOT NULL,
                context_hash TEXT NOT NULL,
                lang_id INTEGER,
                response_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_ai_cache_lookup
            ON ai_cache (term, context_hash);
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_settings (
                key TEXT PRIMARY KEY,
                value TEXT
            );
            """
        )
        conn.commit()


# ==============================================================================
# SETTINGS MANAGEMENT (Strictly inside ai_cache.db, no os.environ)
# ==============================================================================

def get_setting(key, default=None):
    """Read a setting from ai_settings table."""
    db_path = get_cache_db_path()
    _init_cache_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT value FROM ai_settings WHERE key = ?", (key,))
        row = cursor.fetchone()
        if row and row[0] is not None:
            return row[0]
    return default


def set_setting(key, value):
    """Write or update a setting in ai_settings table."""
    db_path = get_cache_db_path()
    _init_cache_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO ai_settings (key, value) VALUES (?, ?)",
            (key, str(value) if value is not None else "")
        )
        conn.commit()


def get_all_settings():
    """Get all configured settings dictionary with defaults."""
    db_path = get_cache_db_path()
    _init_cache_db(db_path)
    settings = {
        "gemini_api_key": "",
        "model_name": DEFAULT_MODEL,
        "native_language": DEFAULT_NATIVE_LANGUAGE,
        "system_prompt": DEFAULT_SYSTEM_PROMPT,
    }
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT key, value FROM ai_settings")
        for k, v in cursor.fetchall():
            settings[k] = v or ""

    # Ensure defaults if empty
    if not settings.get("model_name"):
        settings["model_name"] = DEFAULT_MODEL
    if not settings.get("native_language"):
        settings["native_language"] = DEFAULT_NATIVE_LANGUAGE
    cur_prompt = settings.get("system_prompt", "")
    if not cur_prompt or "short_translation" in cur_prompt or "LANGUAGE RULES" not in cur_prompt:
        # Migrate prompt to include multilingual language rules
        settings["system_prompt"] = DEFAULT_SYSTEM_PROMPT
        set_setting("system_prompt", DEFAULT_SYSTEM_PROMPT)

    return settings


def get_gemini_api_key():
    """
    Retrieve Gemini API key strictly from user settings.
    Zero probing of system environment variables.
    """
    key = get_setting("gemini_api_key", "").strip()
    return key if key else None


def get_cache_stats():
    """Return count of cached definitions."""
    db_path = get_cache_db_path()
    _init_cache_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM ai_cache")
        row = cursor.fetchone()
        return row[0] if row else 0


def get_cache_db_size():
    """Return human-readable formatted file size of ai_cache.db."""
    db_path = get_cache_db_path()
    if os.path.exists(db_path):
        size_bytes = os.path.getsize(db_path)
        if size_bytes < 1024:
            return f"{size_bytes} B"
        elif size_bytes < 1024 * 1024:
            return f"{size_bytes / 1024:.1f} KB"
        else:
            return f"{size_bytes / (1024 * 1024):.2f} MB"
    return "0 B"


def clear_cache():
    """Clear all cached entries from ai_cache and vacuum the database."""
    db_path = get_cache_db_path()
    _init_cache_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute("DELETE FROM ai_cache")
        conn.commit()
    # VACUUM must run outside of a transaction block
    conn = sqlite3.connect(db_path, timeout=10.0, isolation_level=None)
    try:
        conn.execute("VACUUM")
    finally:
        conn.close()


# ==============================================================================
# CACHE LOOKUPS
# ==============================================================================

def get_cached_lookup(term, context_sentence, lang_id=None):
    """
    Look up previous AI response from isolated cache.
    1. Checks exact match by (term, context_hash).
    2. Fallback: if term was already defined in this language (even in another sentence/paragraph),
       reuse the cached definition to save quota and latency.
    """
    clean_term = term.replace("\u200b", "").strip()
    clean_context = context_sentence.replace("\u200b", "").strip()
    context_hash = hashlib.sha256(clean_context.encode("utf-8")).hexdigest()[:16]

    db_path = get_cache_db_path()
    _init_cache_db(db_path)

    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        # 1. Exact match by (term, context_hash)
        if lang_id and int(lang_id) > 0:
            cursor.execute(
                """
                SELECT response_json FROM ai_cache
                WHERE term = ? AND context_hash = ? AND lang_id = ?
                ORDER BY id DESC LIMIT 1
                """,
                (clean_term, context_hash, int(lang_id)),
            )
        else:
            cursor.execute(
                """
                SELECT response_json FROM ai_cache
                WHERE term = ? AND context_hash = ?
                ORDER BY id DESC LIMIT 1
                """,
                (clean_term, context_hash),
            )
        row = cursor.fetchone()

        # 2. Fallback: if no exact match for this specific sentence, reuse the most recent
        # cached definition for this term in the same language (prevents re-querying when
        # the same word appears in another paragraph).
        if not row:
            if lang_id and int(lang_id) > 0:
                cursor.execute(
                    """
                    SELECT response_json FROM ai_cache
                    WHERE term = ? AND (lang_id = ? OR lang_id = 0 OR lang_id IS NULL)
                    ORDER BY id DESC LIMIT 1
                    """,
                    (clean_term, int(lang_id)),
                )
            else:
                cursor.execute(
                    """
                    SELECT response_json FROM ai_cache
                    WHERE term = ?
                    ORDER BY id DESC LIMIT 1
                    """,
                    (clean_term,),
                )
            row = cursor.fetchone()

        if row:
            try:
                data = json.loads(row[0])
                data["_cached"] = True
                return data
            except Exception:
                return None
    return None


def save_cached_lookup(term, context_sentence, lang_id, response_dict):
    """Save an AI lookup result to isolated cache."""
    clean_term = term.replace("\u200b", "").strip()
    clean_context = context_sentence.replace("\u200b", "").strip()
    context_hash = hashlib.sha256(clean_context.encode("utf-8")).hexdigest()[:16]

    db_path = get_cache_db_path()
    _init_cache_db(db_path)

    # Don't persist temporary metadata flags
    clean_dict = {k: v for k, v in response_dict.items() if not k.startswith("_")}

    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        # If saving with empty context, don't create duplicate if any cached entry already exists
        if not clean_context:
            cursor.execute("SELECT id FROM ai_cache WHERE term = ? LIMIT 1", (clean_term,))
            if cursor.fetchone():
                return

        conn.execute(
            """
            INSERT INTO ai_cache (term, context_hash, lang_id, response_json)
            VALUES (?, ?, ?, ?)
            """,
            (clean_term, context_hash, lang_id, json.dumps(clean_dict)),
        )
        conn.commit()


# ==============================================================================
# GEMINI API QUERY
# ==============================================================================

def query_gemini_dictionary(term, context_sentence, language_name="English", native_language=None):
    """
    Query configured Gemini model for contextual definition and explanation.
    Uses user-configured API key, model name, native language, and system prompt.
    """
    api_key = get_gemini_api_key()
    if not api_key:
        return {
            "error": "NO_API_KEY",
            "message": "No Gemini API key configured. Please enter your API key in Settings."
        }

    clean_term = term.replace("\u200b", "").strip()
    clean_context = context_sentence.replace("\u200b", "").strip()

    if not native_language:
        native_language = get_setting("native_language", DEFAULT_NATIVE_LANGUAGE).strip() or DEFAULT_NATIVE_LANGUAGE

    model_name = get_setting("model_name", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    system_instruction = get_setting("system_prompt", DEFAULT_SYSTEM_PROMPT).strip() or DEFAULT_SYSTEM_PROMPT
    if "short_translation" in system_instruction or "LANGUAGE RULES" not in system_instruction:
        system_instruction = DEFAULT_SYSTEM_PROMPT
        set_setting("system_prompt", DEFAULT_SYSTEM_PROMPT)

    # Safely substitute dynamic language tokens
    system_instruction = (
        system_instruction
        .replace("{target_lang}", language_name)
        .replace("{native_lang}", native_language)
    )

    user_text = (
        f"Target Language: {language_name}\n"
        f"User Native Language: {native_language}\n"
        f"Term: {clean_term}\n"
        f"Context sentence: {clean_context if clean_context else '(No sentence context provided)'}"
    )

    payload = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"parts": [{"text": user_text}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.2,
        },
    }

    url = API_URL_TEMPLATE.format(model=model_name, key=api_key)
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )

    try:
        with urllib.request.urlopen(req, timeout=14.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            candidate = data.get("candidates", [])[0]
            text = candidate.get("content", {}).get("parts", [])[0].get("text", "{}")
            result = json.loads(text)
            result["_cached"] = False

            # Normalize translations into clean list
            raw_trans = result.get("translations")
            if raw_trans is None and "short_translation" in result:
                raw_trans = result["short_translation"]
            if isinstance(raw_trans, str):
                raw_trans = [t.strip() for t in raw_trans.split(",") if t.strip()]
            elif not isinstance(raw_trans, list):
                raw_trans = []
            clean_translations = []
            for t in raw_trans:
                clean_t = str(t).strip().strip('"\'').strip()
                if clean_t:
                    clean_translations.append(clean_t)
            result["translations"] = clean_translations

            # Normalize synonyms into clean list with strict POS checks
            raw_syn = result.get("synonyms")
            if isinstance(raw_syn, str):
                raw_syn = [s.strip() for s in raw_syn.split(",") if s.strip()]
            elif not isinstance(raw_syn, list):
                raw_syn = []

            pos = (result.get("part_of_speech") or "").lower()
            is_verb = "verb" in pos and "adverb" not in pos

            clean_synonyms = []
            for s in raw_syn:
                clean_s = str(s).strip().strip('"\'').strip()
                if clean_s:
                    if is_verb:
                        # Ensure verb synonyms start with lowercase 'to '
                        if clean_s.lower().startswith("to "):
                            clean_s = "to " + clean_s[3:].strip()
                        else:
                            clean_s = "to " + clean_s
                    else:
                        # For adjectives, nouns, and adverbs, strip any hallucinated 'to '
                        if clean_s.lower().startswith("to "):
                            clean_s = clean_s[3:].strip()
                    clean_synonyms.append(clean_s)
            result["synonyms"] = clean_synonyms

            # Normalize examples into clean list
            raw_ex = result.get("examples")
            if isinstance(raw_ex, str):
                raw_ex = [raw_ex.strip()]
            elif not isinstance(raw_ex, list):
                raw_ex = []
            clean_examples = []
            for e in raw_ex:
                clean_e = str(e).strip().strip('"\'').strip()
                if clean_e:
                    clean_examples.append(clean_e)
            result["examples"] = clean_examples

            return result
    except urllib.error.HTTPError as he:
        try:
            err_body = he.read().decode("utf-8")
            err_json = json.loads(err_body)
            err_msg = err_json.get("error", {}).get("message", str(he))
        except Exception:
            err_msg = str(he)
        return {"error": "API_ERROR", "message": f"Gemini API error ({he.code}): {err_msg}"}
    except Exception as e:
        return {"error": "NETWORK_ERROR", "message": f"Failed to contact Gemini API: {str(e)}"}


# ==============================================================================
# AUDIO (TTS) CACHE & GENERATION (Isolated ai_audio_cache.db)
# ==============================================================================

def get_audio_cache_db_path():
    """Return path to isolated ai_audio_cache.db inside datapath."""
    datapath = current_app.config.get("DATAPATH") if current_app else "."
    return os.path.join(datapath, "ai_audio_cache.db")


def _init_audio_cache_db(db_path):
    """Ensure audio_cache table and index exist."""
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS audio_cache (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                term TEXT NOT NULL,
                lang_name TEXT NOT NULL,
                audio_blob BLOB NOT NULL,
                mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
                provider TEXT NOT NULL DEFAULT 'edge-tts',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_audio_cache_lookup
            ON audio_cache (term, lang_name);
            """
        )
        conn.commit()


def get_cached_audio(term, lang_name):
    """Return (audio_blob, mime_type) if cached, else None."""
    clean_term = term.replace("\u200b", "").strip().lower()
    clean_lang = (lang_name or "English").strip().lower()
    db_path = get_audio_cache_db_path()
    _init_audio_cache_db(db_path)

    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT audio_blob, mime_type FROM audio_cache
            WHERE lower(term) = ? AND lower(lang_name) = ?
            ORDER BY id DESC LIMIT 1
            """,
            (clean_term, clean_lang),
        )
        row = cursor.fetchone()
        if row:
            return row[0], row[1]
    return None


def save_cached_audio(term, lang_name, audio_blob, mime_type="audio/mpeg", provider="edge-tts"):
    """Persist generated audio blob into ai_audio_cache.db."""
    clean_term = term.replace("\u200b", "").strip().lower()
    clean_lang = (lang_name or "English").strip().lower()
    db_path = get_audio_cache_db_path()
    _init_audio_cache_db(db_path)

    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute(
            """
            INSERT INTO audio_cache (term, lang_name, audio_blob, mime_type, provider)
            VALUES (?, ?, ?, ?, ?)
            """,
            (clean_term, clean_lang, audio_blob, mime_type, provider),
        )
        conn.commit()


def get_audio_cache_stats():
    """Return count of cached audios."""
    db_path = get_audio_cache_db_path()
    _init_audio_cache_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM audio_cache")
        row = cursor.fetchone()
        return row[0] if row else 0


def get_audio_cache_db_size():
    """Return human-readable size of ai_audio_cache.db."""
    db_path = get_audio_cache_db_path()
    if os.path.exists(db_path):
        size_bytes = os.path.getsize(db_path)
        if size_bytes < 1024:
            return f"{size_bytes} B"
        elif size_bytes < 1024 * 1024:
            return f"{size_bytes / 1024:.1f} KB"
        else:
            return f"{size_bytes / (1024 * 1024):.2f} MB"
    return "0 B"


def clear_audio_cache():
    """Delete all records from audio_cache and vacuum ai_audio_cache.db."""
    db_path = get_audio_cache_db_path()
    _init_audio_cache_db(db_path)
    with sqlite3.connect(db_path, timeout=10.0) as conn:
        conn.execute("DELETE FROM audio_cache")
        conn.commit()
    conn = sqlite3.connect(db_path, timeout=10.0, isolation_level=None)
    try:
        conn.execute("VACUUM")
    finally:
        conn.close()


def _generate_edge_tts_audio(text, voice="fr-FR-HenriNeural", rate="-10%"):
    """Synthesize speech using Microsoft Edge Neural TTS."""
    import edge_tts

    async def _synth():
        comm = edge_tts.Communicate(text, voice, rate=rate)
        chunks = []
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                chunks.append(chunk["data"])
        return b"".join(chunks)

    return asyncio.run(_synth())


def _generate_elevenlabs_audio(text, api_key, lang_name):
    """Synthesize speech using ElevenLabs Multilingual v2 API."""
    voice_id = "21m00Tcm4TlvDq8ikWAM"  # Rachel (multilingual)
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key": api_key,
        "Content-Type": "application/json"
    }
    payload = {
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.5,
            "similarity_boost": 0.75
        }
    }
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers)
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.read()


def get_term_audio_service(term, lang_name):
    """
    Get audio bytes for a term in target language.
    1. Check ai_audio_cache.db.
    2. If miss, generate using Edge-TTS (or ElevenLabs if configured).
    3. Save to ai_audio_cache.db.
    4. Return (audio_bytes, mime_type).
    """
    clean_term = term.replace("\u200b", "").strip()
    clean_lang = (lang_name or "French").strip()

    # 1. Check cache
    cached = get_cached_audio(clean_term, clean_lang)
    if cached:
        return cached

    # 2. Get user preferences
    provider = get_setting("audio_provider", "edge-tts")
    rate = get_setting("audio_rate", "-10%")
    eleven_key = get_setting("elevenlabs_api_key", "").strip()

    # Select voice per language
    lang_lower = clean_lang.lower()
    if lang_lower == "french":
        voice = get_setting("audio_voice_French", "fr-FR-HenriNeural")
    elif lang_lower == "english":
        voice = get_setting("audio_voice_English", "en-US-GuyNeural")
    elif lang_lower == "spanish":
        voice = "es-ES-AlvaroNeural"
    elif lang_lower == "german":
        voice = "de-DE-ConradNeural"
    elif lang_lower == "japanese":
        voice = "ja-JP-KeitaNeural"
    elif lang_lower == "italian":
        voice = "it-IT-DiegoNeural"
    elif lang_lower == "portuguese":
        voice = "pt-BR-AntonioNeural"
    else:
        voice = "fr-FR-HenriNeural" if "french" in lang_lower else "en-US-GuyNeural"

    audio_bytes = None
    mime_type = "audio/mpeg"
    used_provider = "edge-tts"

    # Try ElevenLabs if selected and key present
    if provider == "elevenlabs" and eleven_key:
        try:
            audio_bytes = _generate_elevenlabs_audio(clean_term, eleven_key, clean_lang)
            if audio_bytes:
                used_provider = "elevenlabs"
        except Exception as e:
            print(f"Warning: ElevenLabs audio generation failed: {e}. Falling back to Edge-TTS.")

    # Fallback / Default: Edge-TTS
    if not audio_bytes:
        try:
            audio_bytes = _generate_edge_tts_audio(clean_term, voice=voice, rate=rate)
            used_provider = "edge-tts"
        except Exception as e:
            print(f"Error generating Edge-TTS audio: {e}")
            return None, None

    if audio_bytes:
        save_cached_audio(clean_term, clean_lang, audio_bytes, mime_type=mime_type, provider=used_provider)
        return audio_bytes, mime_type

    return None, None

