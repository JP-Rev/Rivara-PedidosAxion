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

CREATE TABLE IF NOT EXISTS products (
    codigo      TEXT PRIMARY KEY,
    descripcion TEXT NOT NULL,
    precio      REAL NOT NULL,
    impuestos   REAL NOT NULL DEFAULT 0,
    rubro       TEXT NOT NULL,                       -- tal como viene en el PDF (BEBIDAS)
    familia     TEXT NOT NULL DEFAULT '',            -- idem (AGUA MINERAL)
    orden       INTEGER NOT NULL DEFAULT 0,          -- posicion en el PDF
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_rubro ON products(rubro);

-- Productos que el admin oculta (se conservan entre importaciones: van por codigo)
CREATE TABLE IF NOT EXISTS hidden_products (codigo TEXT PRIMARY KEY);

-- Productos que el admin publicita en el inicio (landing)
CREATE TABLE IF NOT EXISTS featured_products (codigo TEXT PRIMARY KEY, created_at TEXT NOT NULL);

-- Que rubros aparecen en "Pedido" (si no hay fila, aparece)
CREATE TABLE IF NOT EXISTS category_settings (rubro TEXT PRIMARY KEY, pedido INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

-- Etiquetas (ABM del admin). Dos tipos:
--   suave: "Más vendido", "Nuevo"...     promo: "2x1", "Oferta", "Black Friday"...
CREATE TABLE IF NOT EXISTS labels (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo       TEXT NOT NULL CHECK (tipo IN ('suave', 'promo')),
    texto      TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (tipo, texto)
);

-- Que etiqueta de cada tipo lleva cada producto (va por codigo: sobrevive al PDF).
-- Al borrar una etiqueta del ABM, se quita sola de los productos (SET NULL).
CREATE TABLE IF NOT EXISTS product_tags (
    codigo   TEXT PRIMARY KEY,
    suave_id INTEGER REFERENCES labels(id) ON DELETE SET NULL,
    promo_id INTEGER REFERENCES labels(id) ON DELETE SET NULL
);

-- Ajustes manuales del admin sobre lo que vino en el PDF (NULL = usar el valor del PDF).
-- El precio es provisorio: al importar un PDF nuevo se borra. Rubro y familia se conservan.
CREATE TABLE IF NOT EXISTS product_overrides (
    codigo     TEXT PRIMARY KEY,
    precio     REAL,
    rubro      TEXT,
    familia    TEXT,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS product_images (
    codigo     TEXT PRIMARY KEY,                     -- codigo del producto (Google Sheets)
    filename   TEXT NOT NULL,                        -- archivo dentro de IMAGES_DIR
    updated_at TEXT NOT NULL
);
"""

# Fotos de productos. Por defecto, al lado de la base; en el VPS la base va en database/ y las
# fotos aparte (IMAGES_DIR=/data/imagenes), segun la convencion de /srv/storage.
IMAGES_DIR = os.getenv("IMAGES_DIR") or os.path.join(os.path.dirname(DB_PATH) or ".", "imagenes")


def _migrate(conn: sqlite3.Connection) -> None:
    """Cambios sobre tablas que ya existian en bases creadas por versiones anteriores."""
    cols = {r[1] for r in conn.execute("PRAGMA table_info(orders)")}
    if "user_id" not in cols:
        conn.execute("ALTER TABLE orders ADD COLUMN user_id INTEGER REFERENCES users(id)")


# Catalogo vigente = PDF + ajustes manuales. Se recrea en cada arranque (es solo una consulta).
VISTA_CATALOGO = """
DROP VIEW IF EXISTS v_products;
CREATE VIEW v_products AS
SELECT p.codigo, p.descripcion, p.impuestos, p.orden, p.updated_at,
       COALESCE(o.precio, p.precio)   AS precio,
       COALESCE(o.rubro, p.rubro)     AS rubro,
       COALESCE(o.familia, p.familia) AS familia,
       p.precio AS precio_pdf, p.rubro AS rubro_pdf, p.familia AS familia_pdf,
       o.codigo IS NOT NULL AS editado
FROM products p LEFT JOIN product_overrides o ON o.codigo = p.codigo;
"""


ETIQUETAS_INICIALES = [("suave", "Más vendido"), ("suave", "Nuevo"), ("suave", "Casero"),
                       ("promo", "2x1"), ("promo", "Oferta"), ("promo", "Combo")]


def _sembrar_etiquetas(conn: sqlite3.Connection) -> None:
    """Carga unas etiquetas de ejemplo UNA sola vez (si despues el admin las borra, no vuelven)."""
    if conn.execute("SELECT 1 FROM settings WHERE key = 'labels_seeded'").fetchone():
        return
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()
    conn.executemany("INSERT OR IGNORE INTO labels (tipo, texto, created_at) VALUES (?, ?, ?)",
                     [(t, x, now) for t, x in ETIQUETAS_INICIALES])
    conn.execute("INSERT INTO settings (key, value) VALUES ('labels_seeded', '1')")


def init_db() -> None:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    os.makedirs(IMAGES_DIR, exist_ok=True)
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript(SCHEMA)
        _migrate(conn)
        conn.executescript(VISTA_CATALOGO)
        _sembrar_etiquetas(conn)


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
