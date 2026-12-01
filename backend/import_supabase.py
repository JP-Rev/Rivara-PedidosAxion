"""
Importa la tabla `orders` desde Supabase a SQLite (una sola vez).

Uso (dentro del contenedor api):
  docker compose exec -e SUPABASE_URL=https://xxx.supabase.co -e SUPABASE_KEY=<anon_key> \
      api python import_supabase.py

Es idempotente: usa INSERT OR IGNORE por id, se puede correr varias veces sin duplicar.
"""
import json
import os
import sys
import urllib.request

from app.db import get_conn, init_db

url = os.environ.get("SUPABASE_URL", "").rstrip("/")
key = os.environ.get("SUPABASE_KEY", "")
if not url or not key:
    sys.exit("Faltan SUPABASE_URL y/o SUPABASE_KEY")

init_db()

PAGE = 1000
offset = 0
total_leidos = 0
insertados = 0

while True:
    req = urllib.request.Request(
        f"{url}/rest/v1/orders?select=*&order=created_at&limit={PAGE}&offset={offset}",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        rows = json.load(resp)
    if not rows:
        break

    with get_conn() as conn:
        for r in rows:
            cur = conn.execute(
                """INSERT OR IGNORE INTO orders (id, customer_name, payment_method, total, items,
                       created_at, status, authorization_status, processed_at, observations)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    r["id"],
                    r.get("customer_name") or "Sin nombre",
                    r.get("payment_method") or "Efectivo",
                    float(r.get("total") or 0),
                    json.dumps(r.get("items") or [], ensure_ascii=False),
                    r.get("created_at"),
                    r.get("status") or "pending",
                    r.get("authorization_status") or "pending",
                    r.get("processed_at"),
                    r.get("observations") or "",
                ),
            )
            insertados += cur.rowcount

    total_leidos += len(rows)
    offset += PAGE

print(f"Leídos de Supabase: {total_leidos} | Insertados nuevos en SQLite: {insertados}")
