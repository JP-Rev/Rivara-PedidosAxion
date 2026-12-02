"""
Copia consistente de la base y conteo de filas, para migrar o respaldar.

Uso (dentro del contenedor de la API):
  python -m app.exportar /data/export-vps.db   # copia con VACUUM INTO (sirve con la app andando)
  python -m app.exportar --conteos             # filas por tabla de la base en uso
  python -m app.exportar --conteos /data/x.db  # filas por tabla de otra base

Nunca copiar el .db con cp mientras la app corre: puede quedar a medio escribir.
"""
import os
import sqlite3
import sys

from .db import DB_PATH


def conteos(ruta: str) -> dict:
    con = sqlite3.connect(f"file:{ruta}?mode=ro", uri=True)
    try:
        tablas = [r[0] for r in con.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
        return {t: con.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tablas}
    finally:
        con.close()


def main(argv: list[str]) -> int:
    if argv and argv[0] == "--conteos":
        ruta = argv[1] if len(argv) > 1 else DB_PATH
        for tabla, n in conteos(ruta).items():
            print(f"{tabla:22} {n}")
        return 0
    if len(argv) != 1:
        print(__doc__)
        return 2
    destino = argv[0]
    if os.path.exists(destino):
        print(f"Ya existe {destino}: borralo o elegí otro nombre (no se pisa nada).")
        return 1
    con = sqlite3.connect(DB_PATH)
    try:
        con.execute("VACUUM INTO ?", (destino,))
    finally:
        con.close()
    print(f"Copia lista: {destino}")
    for tabla, n in conteos(destino).items():
        print(f"{tabla:22} {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
