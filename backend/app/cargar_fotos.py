"""
Carga las fotos ilustrativas de Comidas que vienen con la app (seed/comidas).

Uso (en el servidor):
  docker compose exec api python -m app.cargar_fotos              # solo productos SIN foto
  docker compose exec api python -m app.cargar_fotos --reemplazar # pisa tambien las existentes

Las fotos son CC0 / dominio publico (Openverse): se pueden usar sin atribucion.
El detalle de cada una (autor, licencia, fuente) esta en seed/comidas/fotos.json.
Se asocian por codigo de producto, asi que se pueden cargar antes o despues de subir el PDF.
"""
import json
import os
import shutil
import sys
from datetime import datetime, timezone

from .admin import _filename_for
from .db import IMAGES_DIR, get_conn, init_db

SEED = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "seed", "comidas")


def main(argv: list[str]) -> int:
    reemplazar = "--reemplazar" in argv
    init_db()
    datos = json.load(open(os.path.join(SEED, "fotos.json"), encoding="utf-8"))
    now = datetime.now(timezone.utc).isoformat()
    cargadas = salteadas = 0
    with get_conn() as conn:
        con_foto = {r["codigo"] for r in conn.execute("SELECT codigo FROM product_images")}
        for codigo, foto in datos["productos"].items():
            if codigo in con_foto and not reemplazar:
                salteadas += 1
                continue
            origen = os.path.join(SEED, "fotos", f"{foto}.webp")
            destino = _filename_for(codigo)
            shutil.copyfile(origen, os.path.join(IMAGES_DIR, destino))
            conn.execute(
                """INSERT INTO product_images (codigo, filename, updated_at) VALUES (?, ?, ?)
                   ON CONFLICT(codigo) DO UPDATE SET filename = excluded.filename, updated_at = excluded.updated_at""",
                (codigo, destino, now),
            )
            cargadas += 1
    print(f"Fotos cargadas: {cargadas} · ya tenían foto (sin tocar): {salteadas}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
