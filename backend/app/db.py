import os
import sqlite3
from contextlib import contextmanager

DB_PATH = os.getenv("DB_PATH", "/data/pedidosaxion.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS orders (
    id                   TEXT PRIMARY KEY,
    customer_name        TEXT NOT NULL,
    payment_method       TEXT NOT NULL,
    total                REAL NOT NULL,
    items                TEXT NOT NULL,              -- JSON
    created_at           TEXT NOT NULL,              -- ISO 8601 UTC
    status               TEXT NOT NULL DEFAULT 'pending',
    authorization_status TEXT NOT NULL DEFAULT 'pending',
    processed_at         TEXT,
    observations         TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE,              -- siempre en minusculas
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,                     -- sha256 del token de la cookie
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,                     -- sha256 del token del mail
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at    TEXT
);
"""


def _migrate(conn: sqlite3.Connection) -> None:
    """Cambios sobre tablas que ya existian en bases creadas por versiones anteriores."""
    cols = {r[1] for r in conn.execute("PRAGMA table_info(orders)")}
    if "user_id" not in cols:
        conn.execute("ALTER TABLE orders ADD COLUMN user_id INTEGER REFERENCES users(id)")


def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript(SCHEMA)
        _migrate(conn)


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=5000")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
