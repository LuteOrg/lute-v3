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
from flask import current_app


DEFAULT_MODEL = "gemini-3.5-flash-lite"
API_URL_TEMPLATE = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"

DEFAULT_SYSTEM_PROMPT = (
    "You are an expert language lexicographer and tutor.\n"
    "Analyze the requested term within the given sentence context.\n"
    "CRITICAL REQUIREMENT: ALL your output fields MUST be written strictly in ENGLISH. "
    "Do NOT use any other language for definitions, notes, or explanations.\n\n"
    "Return ONLY a JSON object with this exact schema:\n"
    "{\n"
    '  "term": "the requested term as provided",\n'
    '  "lemma": "base dictionary form / infinitive / singular in the original language",\n'
    '  "part_of_speech": "verb / noun / adjective / idiom / phrasal verb / etc. (in English)",\n'
    '  "contextual_meaning": "Precise, concise explanation in English (1-2 sentences) of what the term means in this specific context.",\n'
    '  "short_translation": "1-3 concise English synonyms or translation equivalents separated by commas",\n'
    '  "notes": "Brief grammatical nuance, tense, or register note in English (optional, max 12 words)."\n'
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
    if not settings.get("system_prompt"):
        settings["system_prompt"] = DEFAULT_SYSTEM_PROMPT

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
        conn.execute("VACUUM")
        conn.commit()


# ==============================================================================
# CACHE LOOKUPS
# ==============================================================================

def get_cached_lookup(term, context_sentence):
    """
    Look up previous AI response from isolated cache.
    Returns dict if found, else None.
    """
    clean_term = term.replace("\u200b", "").strip()
    clean_context = context_sentence.replace("\u200b", "").strip()
    context_hash = hashlib.sha256(clean_context.encode("utf-8")).hexdigest()[:16]

    db_path = get_cache_db_path()
    _init_cache_db(db_path)

    with sqlite3.connect(db_path, timeout=10.0) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT response_json FROM ai_cache
            WHERE term = ? AND context_hash = ?
            ORDER BY id DESC LIMIT 1
            """,
            (clean_term, context_hash),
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

def query_gemini_dictionary(term, context_sentence, language_name="English"):
    """
    Query configured Gemini model for contextual definition and explanation.
    Uses user-configured API key, model name, and system prompt.
    """
    api_key = get_gemini_api_key()
    if not api_key:
        return {
            "error": "NO_API_KEY",
            "message": "No Gemini API key configured. Please enter your API key in Settings."
        }

    clean_term = term.replace("\u200b", "").strip()
    clean_context = context_sentence.replace("\u200b", "").strip()

    model_name = get_setting("model_name", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    system_instruction = get_setting("system_prompt", DEFAULT_SYSTEM_PROMPT).strip() or DEFAULT_SYSTEM_PROMPT

    user_text = (
        f"Language: {language_name}\n"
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
