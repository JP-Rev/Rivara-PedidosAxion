import os
import sqlite3
from contextlib import contextmanager

DB_PATH = os.getenv("DB_PATH", "/data/pedidos.db")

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
"""


def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript(SCHEMA)


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
