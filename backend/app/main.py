import json
import logging
import uuid
from datetime import datetime, timezone
from typing import List, Literal, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, Field

from .admin import router as admin_router
from .catalogo import precios_reales
from .catalogo import router as catalogo_router
from .auth import client_ip, current_user_opt, require_admin
from .auth import router as auth_router
from .db import get_conn, init_db
from .security import RateLimiter

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

# docs desactivadas: la API es publica a traves de nginx
app = FastAPI(title="Pedidos Axion API", root_path="/api", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(catalogo_router)

# Pedidos sin cuenta: tope por IP para que nadie llene el mostrador de pedidos falsos.
# Generoso a proposito: varios clientes en el wifi del local comparten la misma IP publica.
pedido_limiter = RateLimiter(max_hits=20, window_s=60 * 60)

Status = Literal["pending", "processed"]
AuthStatus = Literal["pending", "authorized", "rejected"]


class OrderItem(BaseModel):
    codigo: str
    descripcion: str
    precio: float = 0          # se ignora: el servidor usa el precio del catalogo
    cantidad: int
    subtotal: float = 0


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=60)
    payment_method: str = Field(min_length=1, max_length=40)
    total: float = 0               # se ignora: lo recalcula el servidor
    items: List[OrderItem]
    observations: Optional[str] = Field(default="", max_length=500)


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
def list_orders(status: Optional[Status] = Query(None), _admin: dict = Depends(require_admin)):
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
def create_order(order: OrderCreate, request: Request,
                 user: Optional[dict] = Depends(current_user_opt)):
    """Alta de un pedido. Se puede pedir SIN cuenta: el nombre que da el cliente es lo que ve
    el mostrador, y user_id queda en NULL. Con sesion iniciada, el pedido queda asociado."""
    if user is None and not pedido_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Hubo muchos pedidos desde esta conexión. Probá en un rato.")
    order_id = str(uuid.uuid4())
    with get_conn() as conn:
        items, total = precios_reales(conn, [i.model_dump() for i in order.items], solo_pedibles=True)
        conn.execute(
            """INSERT INTO orders (id, customer_name, payment_method, total, items,
                                   created_at, status, authorization_status, observations, user_id)
               VALUES (?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?)""",
            (
                order_id,
                order.customer_name,
                order.payment_method or "Efectivo",
                total,
                json.dumps(items, ensure_ascii=False),
                now_iso(),
                order.observations or "",
                user["id"] if user else None,
            ),
        )
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return row_to_dict(row)


@app.patch("/orders/{order_id}")
def update_order(order_id: str, changes: OrderUpdate, _admin: dict = Depends(require_admin)):
    data = changes.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(400, "Sin campos para actualizar")
    with get_conn() as conn:
        if "items" in data:
            items, total = precios_reales(conn, data["items"])
            data["items"] = json.dumps(items, ensure_ascii=False)
            data["total"] = total
        # Las claves vienen del modelo Pydantic (lista cerrada), no del cliente: seguro para el SQL
        sets = ", ".join(f"{k} = ?" for k in data)
        cur = conn.execute(f"UPDATE orders SET {sets} WHERE id = ?", (*data.values(), order_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Pedido no encontrado")
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return row_to_dict(row)
