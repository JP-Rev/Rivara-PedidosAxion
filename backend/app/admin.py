"""Endpoints solo para administradores: gestion de usuarios e imagenes de productos."""
import hashlib
import io
import os
import secrets
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import (APIRouter, BackgroundTasks, Depends, File, HTTPException, Query,
                     UploadFile)
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field

from . import mailer
from .auth import RESET_MINUTES, crear_token_reset, current_user, require_admin
from .db import IMAGES_DIR, get_conn
from .security import hash_password

router = APIRouter(tags=["admin"])

MAX_UPLOAD = 10 * 1024 * 1024          # 10 MB (fotos de celular)
MAX_SIDE = 800                         # px del lado mayor al guardar
Image.MAX_IMAGE_PIXELS = 40_000_000    # evita "bombas" de descompresion


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# =====================================================================
# Usuarios
# =====================================================================

class UserPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    role: Optional[Literal["user", "admin"]] = None


def _user_out(r) -> dict:
    return {
        "id": r["id"], "email": r["email"], "name": r["name"], "role": r["role"],
        "created_at": r["created_at"], "orders": r["orders"], "last_order": r["last_order"],
    }


USERS_SQL = """
    SELECT u.*, COUNT(o.id) AS orders, MAX(o.created_at) AS last_order
    FROM users u LEFT JOIN orders o ON o.user_id = u.id
"""


def _get_user(conn, user_id: int):
    row = conn.execute(USERS_SQL + " WHERE u.id = ? GROUP BY u.id", (user_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Usuario no encontrado")
    return row


@router.get("/admin/users")
def list_users(q: str = Query("", max_length=100), _admin: dict = Depends(require_admin)):
    like = f"%{q.strip().lower()}%"
    with get_conn() as conn:
        rows = conn.execute(
            USERS_SQL + " WHERE lower(u.email) LIKE ? OR lower(u.name) LIKE ? "
                        "GROUP BY u.id ORDER BY u.role = 'admin' DESC, u.created_at DESC",
            (like, like),
        ).fetchall()
    return [_user_out(r) for r in rows]


@router.patch("/admin/users/{user_id}")
def update_user(user_id: int, data: UserPatch, admin: dict = Depends(require_admin)):
    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(400, "Sin cambios")
    if user_id == admin["id"] and changes.get("role") == "user":
        raise HTTPException(400, "No podés quitarte el rol de administrador a vos mismo.")
    if "name" in changes:
        changes["name"] = changes["name"].strip()
    sets = ", ".join(f"{k} = ?" for k in changes)  # claves de una lista cerrada (Pydantic)
    with get_conn() as conn:
        _get_user(conn, user_id)
        conn.execute(f"UPDATE users SET {sets} WHERE id = ?", (*changes.values(), user_id))
        if changes.get("role") == "user":
            # Que pierda el acceso de admin ya, no cuando venza su sesion
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
        return _user_out(_get_user(conn, user_id))


@router.post("/admin/users/{user_id}/send-reset")
def send_reset(user_id: int, bg: BackgroundTasks, _admin: dict = Depends(require_admin)):
    if not mailer.PUBLIC_URL:
        raise HTTPException(503, "El envío de mails no está configurado (falta PUBLIC_URL).")
    with get_conn() as conn:
        row = _get_user(conn, user_id)
        token = crear_token_reset(conn, user_id)
    bg.add_task(mailer.enviar_recuperacion, row["email"], row["name"], token, RESET_MINUTES)
    return {"ok": True, "message": f"Le enviamos a {row['email']} un mail para elegir contraseña nueva."}


def _temp_password() -> str:
    # Sin caracteres que se confunden al dictarla (0/O, 1/l/I)
    alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
    return "-".join("".join(secrets.choice(alphabet) for _ in range(4)) for _ in range(3))


@router.post("/admin/users/{user_id}/temp-password")
def temp_password(user_id: int, bg: BackgroundTasks, admin: dict = Depends(require_admin)):
    """Pone una contrasena temporal y la devuelve UNA vez, para que el admin se la pase al usuario."""
    if user_id == admin["id"]:
        raise HTTPException(400, "Para tu propia cuenta usá «¿Olvidaste tu contraseña?».")
    pw = _temp_password()
    with get_conn() as conn:
        row = _get_user(conn, user_id)
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(pw), user_id))
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    bg.add_task(mailer.enviar_aviso_cambio_clave, row["email"], row["name"])
    return {"ok": True, "password": pw}


@router.delete("/admin/users/{user_id}")
def delete_user(user_id: int, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(400, "No podés eliminar tu propia cuenta.")
    with get_conn() as conn:
        _get_user(conn, user_id)
        # Los pedidos se conservan (historial de ventas), solo pierden el vinculo
        conn.execute("UPDATE orders SET user_id = NULL WHERE user_id = ?", (user_id,))
        conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
    return {"ok": True}


# =====================================================================
# Imagenes de productos
# =====================================================================

def _filename_for(codigo: str) -> str:
    # El codigo viene de la planilla: se hashea para no usarlo nunca como ruta
    return hashlib.sha1(codigo.encode()).hexdigest()[:20] + ".webp"


def _image_url(filename: str, updated_at: str) -> str:
    version = hashlib.sha1(updated_at.encode()).hexdigest()[:8]
    return f"/api/images/{filename}?v={version}"


@router.get("/products/images")
def product_images(_user: dict = Depends(current_user)):
    """{codigo: url} de los productos que tienen foto."""
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM product_images").fetchall()
    return {r["codigo"]: _image_url(r["filename"], r["updated_at"]) for r in rows}


@router.get("/images/{filename}")
def get_image(filename: str):
    if not filename.endswith(".webp") or "/" in filename or ".." in filename:
        raise HTTPException(404)
    path = os.path.join(IMAGES_DIR, filename)
    if not os.path.isfile(path):
        raise HTTPException(404)
    # La URL lleva ?v=..., asi que se puede cachear "para siempre"
    return FileResponse(path, media_type="image/webp",
                        headers={"Cache-Control": "public, max-age=31536000, immutable"})


@router.put("/admin/products/{codigo}/image")
async def upload_image(codigo: str, file: UploadFile = File(...), _admin: dict = Depends(require_admin)):
    if not codigo.strip() or len(codigo) > 100:
        raise HTTPException(400, "Código inválido")
    raw = await file.read(MAX_UPLOAD + 1)
    if len(raw) > MAX_UPLOAD:
        raise HTTPException(413, "La imagen pesa más de 10 MB.")
    try:
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img)          # respeta la rotacion de fotos de celular
        img = img.convert("RGB")
        img.thumbnail((MAX_SIDE, MAX_SIDE))
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError):
        raise HTTPException(400, "El archivo no es una imagen válida (usá JPG, PNG o WebP).")

    filename = _filename_for(codigo)
    tmp = os.path.join(IMAGES_DIR, filename + ".tmp")
    img.save(tmp, "WEBP", quality=82, method=4)
    os.replace(tmp, os.path.join(IMAGES_DIR, filename))   # reemplazo atomico

    now = utcnow_iso()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO product_images (codigo, filename, updated_at) VALUES (?, ?, ?)
               ON CONFLICT(codigo) DO UPDATE SET filename = excluded.filename, updated_at = excluded.updated_at""",
            (codigo, filename, now),
        )
    return {"codigo": codigo, "url": _image_url(filename, now)}


@router.delete("/admin/products/{codigo}/image")
def delete_image(codigo: str, _admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM product_images WHERE codigo = ?", (codigo,)).fetchone()
        if not row:
            raise HTTPException(404, "Ese producto no tiene imagen")
        conn.execute("DELETE FROM product_images WHERE codigo = ?", (codigo,))
    try:
        os.remove(os.path.join(IMAGES_DIR, row["filename"]))
    except FileNotFoundError:
        pass
    return {"ok": True}
