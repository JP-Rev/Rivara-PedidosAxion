import json
import uuid
from datetime import datetime, timezone
from typing import List, Literal, Optional

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel

from .db import get_conn, init_db

app = FastAPI(title="Pedidos Axion API", root_path="/api")

Status = Literal["pending", "processed"]
AuthStatus = Literal["pending", "authorized", "rejected"]


class OrderItem(BaseModel):
    codigo: str
    descripcion: str
    precio: float
    cantidad: float
    subtotal: float


class OrderCreate(BaseModel):
    customer_name: str
    payment_method: str
    total: float
    items: List[OrderItem]
    observations: Optional[str] = ""


class OrderUpdate(BaseModel):
    status: Optional[Status] = None
    authorization_status: Optional[AuthStatus] = None
    processed_at: Optional[str] = None
    items: Optional[List[OrderItem]] = None
    total: Optional[float] = None


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def row_to_dict(row) -> dict:
    d = dict(row)
    d["items"] = json.loads(d["items"])
    return d


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/health")
def health():
    with get_conn() as conn:
        conn.execute("SELECT 1")
    return {"status": "ok"}


@app.get("/orders")
def list_orders(status: Optional[Status] = Query(None)):
    sql = "SELECT * FROM orders"
    params: tuple = ()
    if status:
        sql += " WHERE status = ?"
        params = (status,)
    sql += " ORDER BY created_at"
    with get_conn() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [row_to_dict(r) for r in rows]


@app.post("/orders", status_code=201)
def create_order(order: OrderCreate):
    order_id = str(uuid.uuid4())
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO orders (id, customer_name, payment_method, total, items,
                                   created_at, status, authorization_status, observations)
               VALUES (?, ?, ?, ?, ?, ?, 'pending', 'pending', ?)""",
            (
                order_id,
                order.customer_name,
                order.payment_method or "Efectivo",
                order.total,
                json.dumps([i.model_dump() for i in order.items], ensure_ascii=False),
                now_iso(),
                order.observations or "",
            ),
        )
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return row_to_dict(row)


@app.patch("/orders/{order_id}")
def update_order(order_id: str, changes: OrderUpdate):
    data = changes.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(400, "Sin campos para actualizar")
    if "items" in data:
        data["items"] = json.dumps(data["items"], ensure_ascii=False)
    # Las claves vienen del modelo Pydantic (lista cerrada), no del cliente: seguro para el SQL
    sets = ", ".join(f"{k} = ?" for k in data)
    with get_conn() as conn:
        cur = conn.execute(f"UPDATE orders SET {sets} WHERE id = ?", (*data.values(), order_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Pedido no encontrado")
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return row_to_dict(row)
