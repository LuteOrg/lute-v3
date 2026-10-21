"""
AI dictionary lookup service using Gemini 3.5 Flash Lite with isolated SQLite cache.
"""

import os
import json
import hashlib
import sqlite3
import urllib.request
import urllib.error
from flask import current_app


MODEL_NAME = "gemini-3.5-flash-lite"
API_URL_TEMPLATE = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"


def get_gemini_api_key():
    """Retrieve Gemini API key from environment or app config."""
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        key = os.environ.get("GEMINI_API_KEY2")
    if not key and current_app:
        key = current_app.config.get("GEMINI_API_KEY")
    return key


def get_cache_db_path():
    """Return path to isolated ai_cache.db inside datapath."""
    datapath = current_app.config.get("DATAPATH") if current_app else "."
    return os.path.join(datapath, "ai_cache.db")


def _init_cache_db(db_path):
    """Ensure ai_cache table and indexes exist."""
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
        conn.commit()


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


def query_gemini_dictionary(term, context_sentence, language_name="English"):
    """
    Query Gemini 3.5 Flash Lite for contextual definition and explanation.
    Enforces strict English output.
    """
    api_key = get_gemini_api_key()
    if not api_key:
        return {
            "error": "Gemini API key not found. Please set GEMINI_API_KEY or GEMINI_API_KEY2 in the environment."
        }

    clean_term = term.replace("\u200b", "").strip()
    clean_context = context_sentence.replace("\u200b", "").strip()

    system_instruction = (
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

    url = API_URL_TEMPLATE.format(model=MODEL_NAME, key=api_key)
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )

    try:
        with urllib.request.urlopen(req, timeout=12.0) as resp:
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
        return {"error": f"Gemini API error ({he.code}): {err_msg}"}
    except Exception as e:
        return {"error": f"Failed to contact Gemini API: {str(e)}"}
