import sqlite3
import json
import uuid
import time
from typing import List, Dict, Any, Optional
from pathlib import Path
from .config import settings

def get_db_connection():
    conn = sqlite3.connect(settings.DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Users table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT,
        created_at REAL NOT NULL,
        last_seen REAL,
        memory_summary TEXT
    )
    """)
    # Add last_seen and memory_summary columns if they don't exist (for existing databases)
    try:
        cursor.execute("ALTER TABLE users ADD COLUMN last_seen REAL")
    except Exception:
        pass  # Column already exists
    try:
        cursor.execute("ALTER TABLE users ADD COLUMN memory_summary TEXT")
    except Exception:
        pass  # Column already exists
    
    # Threads (Conversations) table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS threads (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at REAL NOT NULL,
        updated_at REAL NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
    """)
    
    # Messages table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        thread_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        sender TEXT NOT NULL, -- 'user', 'assistant', 'system'
        content TEXT NOT NULL,
        tools_used TEXT, -- JSON string list of tools
        action_required TEXT, -- JSON string object if missing info needed
        created_at REAL NOT NULL,
        FOREIGN KEY (thread_id) REFERENCES threads(id) ON DELETE CASCADE
    )
    """)
    
    # Feedback table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS feedback (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        rating TEXT NOT NULL, -- 'thumbs_up', 'thumbs_down'
        created_at REAL NOT NULL
    )
    """)
    
    # Semantic memory / Vector memory table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS vector_memory (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        content TEXT NOT NULL,
        keywords TEXT NOT NULL,
        created_at REAL NOT NULL
    )
    """)
    
    conn.commit()
    conn.close()

# User CRUD
def create_user(username: str, password_hash: str, full_name: str = "") -> Dict[str, Any]:
    user_id = str(uuid.uuid4())
    now = time.time()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO users (id, username, password_hash, full_name, created_at) VALUES (?, ?, ?, ?, ?)",
        (user_id, username, password_hash, full_name or username, now)
    )
    conn.commit()
    conn.close()
    return {"id": user_id, "username": username, "full_name": full_name or username, "created_at": now}

def get_user_by_username(username: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None

def get_all_users() -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, username, full_name, created_at, last_seen, memory_summary FROM users ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def update_last_seen(user_id: str):
    """Update the last_seen timestamp for a user (called on every authenticated request)."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET last_seen = ? WHERE id = ?", (time.time(), user_id))
    conn.commit()
    conn.close()

def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None

def get_user_count() -> int:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM users")
    count = cursor.fetchone()[0]
    conn.close()
    return count

def update_user_memory(user_id: str, memory_summary: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET memory_summary = ? WHERE id = ?", (memory_summary, user_id))
    conn.commit()
    conn.close()

# Thread CRUD
def create_thread(user_id: str, title: str = "New Conversation") -> Dict[str, Any]:
    thread_id = str(uuid.uuid4())
    now = time.time()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO threads (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        (thread_id, user_id, title, now, now)
    )
    conn.commit()
    conn.close()
    return {"id": thread_id, "user_id": user_id, "title": title, "created_at": now, "updated_at": now}

def get_user_threads(user_id: str) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM threads WHERE user_id = ? ORDER BY updated_at DESC", (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def delete_thread(thread_id: str, user_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM messages WHERE thread_id = ? AND user_id = ?", (thread_id, user_id))
    cursor.execute("DELETE FROM threads WHERE id = ? AND user_id = ?", (thread_id, user_id))
    conn.commit()
    conn.close()

def update_thread_title(thread_id: str, title: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE threads SET title = ?, updated_at = ? WHERE id = ?", (title, time.time(), thread_id))
    conn.commit()
    conn.close()

# Message CRUD
def save_message(
    thread_id: str,
    user_id: str,
    sender: str,
    content: str,
    tools_used: Optional[List[str]] = None,
    action_required: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    msg_id = str(uuid.uuid4())
    now = time.time()
    tools_json = json.dumps(tools_used or [])
    action_json = json.dumps(action_required) if action_required else None
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO messages (id, thread_id, user_id, sender, content, tools_used, action_required, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (msg_id, thread_id, user_id, sender, content, tools_json, action_json, now)
    )
    cursor.execute("UPDATE threads SET updated_at = ? WHERE id = ?", (now, thread_id))
    conn.commit()
    conn.close()
    
    return {
        "id": msg_id,
        "thread_id": thread_id,
        "user_id": user_id,
        "sender": sender,
        "content": content,
        "tools_used": tools_used or [],
        "action_required": action_required,
        "created_at": now
    }

def get_thread_messages(thread_id: str, user_id: str) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM messages WHERE thread_id = ? AND user_id = ? ORDER BY created_at ASC", (thread_id, user_id))
    rows = cursor.fetchall()
    conn.close()
    
    result = []
    for r in rows:
        item = dict(r)
        item["tools_used"] = json.loads(item["tools_used"]) if item["tools_used"] else []
        item["action_required"] = json.loads(item["action_required"]) if item["action_required"] else None
        result.append(item)
    return result

# Feedback
def record_feedback(message_id: str, thread_id: str, user_id: str, rating: str):
    fb_id = str(uuid.uuid4())
    now = time.time()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO feedback (id, message_id, thread_id, user_id, rating, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (fb_id, message_id, thread_id, user_id, rating, now)
    )
    conn.commit()
    conn.close()

# Cleanup old messages (> 10 days)
def cleanup_old_messages(days: int = 10):
    cutoff = time.time() - (days * 86400)
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM messages WHERE created_at < ?", (cutoff,))
    cursor.execute("DELETE FROM vector_memory WHERE created_at < ?", (cutoff,))
    conn.commit()
    conn.close()
