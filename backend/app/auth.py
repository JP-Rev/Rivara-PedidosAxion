import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

from . import mailer
from .db import get_conn
from .security import (DUMMY_HASH, RateLimiter, hash_password, new_token, token_hash,
                       verify_password)

router = APIRouter(prefix="/auth", tags=["auth"])

COOKIE_NAME = "pa_session"
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"  # true cuando haya HTTPS
SESSION_DAYS = 30
RESET_MINUTES = 60
MIN_PASSWORD = 8
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

login_limiter = RateLimiter(max_hits=10, window_s=15 * 60)     # por IP
forgot_ip_limiter = RateLimiter(max_hits=5, window_s=60 * 60)  # por IP
forgot_mail_limiter = RateLimiter(max_hits=3, window_s=60 * 60)  # por email destino
register_limiter = RateLimiter(max_hits=5, window_s=60 * 60)   # por IP


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def client_ip(request: Request) -> str:
    """IP real del visitante, para los limites de intentos.

    - VPS (Cloudflare -> nginx del host -> nginx del contenedor -> API): Cloudflare manda la IP
      del visitante en CF-Connecting-IP. Sin esto, todos los clientes compartirian la IP de
      Cloudflare y el limite de login bloquearia a todo el mundo a la vez.
    - Intranet (sin Cloudflare): el nginx del contenedor manda X-Real-IP.
    La API nunca esta expuesta directo: solo la alcanza el nginx del contenedor.
    """
    return (request.headers.get("cf-connecting-ip")
            or request.headers.get("x-real-ip")
            or (request.client.host if request.client else "?"))


def normalize_email(v: str) -> str:
    v = (v or "").strip().lower()
    if not EMAIL_RE.match(v) or len(v) > 254:
        raise ValueError("Email inválido")
    return v


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str = Field(min_length=MIN_PASSWORD, max_length=200)

    _email = field_validator("email")(normalize_email)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return v.strip()


class LoginIn(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return (v or "").strip().lower()


class ForgotIn(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return (v or "").strip().lower()


class ResetIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str = Field(min_length=MIN_PASSWORD, max_length=200)


def public_user(row) -> dict:
    return {"id": row["id"], "email": row["email"], "name": row["name"], "role": row["role"]}


def _start_session(response: Response, user_id: int) -> None:
    token = new_token()
    expires = utcnow() + timedelta(days=SESSION_DAYS)
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE expires_at < ?", (utcnow().isoformat(),))
        conn.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                     (token_hash(token), user_id, expires.isoformat()))
    response.set_cookie(COOKIE_NAME, token, max_age=SESSION_DAYS * 86400, httponly=True,
                        samesite="lax", secure=COOKIE_SECURE, path="/")


def crear_token_reset(conn, user_id: int) -> str:
    """Crea un enlace de recuperacion nuevo e invalida los anteriores sin usar."""
    token = new_token()
    now = utcnow()
    conn.execute("UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL",
                 (now.isoformat(), user_id))
    conn.execute(
        "INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token_hash(token), user_id, now.isoformat(), (now + timedelta(minutes=RESET_MINUTES)).isoformat()),
    )
    return token


# ---------- dependencias para proteger rutas ----------

def _usuario_de_cookie(pa_session: Optional[str]) -> Optional[dict]:
    """Usuario de la cookie de sesion, o None si no hay cookie o la sesion vencio."""
    if not pa_session:
        return None
    with get_conn() as conn:
        row = conn.execute(
            """SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
               WHERE s.token_hash = ? AND s.expires_at > ?""",
            (token_hash(pa_session), utcnow().isoformat()),
        ).fetchone()
    return public_user(row) if row else None


def current_user_opt(pa_session: Optional[str] = Cookie(default=None)) -> Optional[dict]:
    """Sesion si la hay, None si no: NUNCA corta con 401.

    La app se usa sin cuenta (mirar el catalogo y hacer un pedido), asi que esos endpoints
    piden la sesion con esta dependencia y solo la usan para mejorar la experiencia
    (por ejemplo, guardar el pedido a nombre del usuario).
    """
    return _usuario_de_cookie(pa_session)


def current_user(pa_session: Optional[str] = Cookie(default=None)) -> dict:
    """Sesion obligatoria: para el panel del personal y lo que es propio de cada usuario."""
    if not pa_session:
        raise HTTPException(401, "No iniciaste sesión")
    user = _usuario_de_cookie(pa_session)
    if not user:
        raise HTTPException(401, "Sesión vencida")
    return user


def require_admin(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(403, "Solo para administradores")
    return user


# ---------- endpoints ----------

@router.post("/register", status_code=201)
def register(data: RegisterIn, request: Request, response: Response, bg: BackgroundTasks):
    if not register_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Demasiados intentos. Probá más tarde.")
    with get_conn() as conn:
        if conn.execute("SELECT 1 FROM users WHERE email = ?", (data.email,)).fetchone():
            raise HTTPException(409, "Ya existe una cuenta con ese email. ¿Olvidaste tu contraseña?")
        cur = conn.execute(
            "INSERT INTO users (email, name, password_hash, role, created_at) VALUES (?, ?, ?, 'user', ?)",
            (data.email, data.name, hash_password(data.password), utcnow().isoformat()),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    _start_session(response, row["id"])
    bg.add_task(mailer.enviar_bienvenida, data.email, data.name)
    return public_user(row)


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response):
    if not login_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Demasiados intentos. Esperá unos minutos.")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (data.email,)).fetchone()
    ok = verify_password(data.password, row["password_hash"] if row else DUMMY_HASH)
    if not row or not ok:
        raise HTTPException(401, "Email o contraseña incorrectos")
    _start_session(response, row["id"])
    return public_user(row)


@router.post("/logout")
def logout(response: Response, pa_session: Optional[str] = Cookie(default=None)):
    if pa_session:
        with get_conn() as conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(pa_session),))
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/me")
def me(user: dict = Depends(current_user)):
    return user


@router.post("/forgot")
def forgot(data: ForgotIn, request: Request, bg: BackgroundTasks):
    """Siempre responde lo mismo, exista o no el email (no revela quien esta registrado)."""
    respuesta = {"ok": True, "message": "Si el email está registrado, te enviamos las instrucciones."}
    if not forgot_ip_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Demasiados pedidos. Probá más tarde.")
    if not forgot_mail_limiter.allow(data.email):
        return respuesta
    if not mailer.PUBLIC_URL:
        raise HTTPException(503, "La recuperación por mail no está configurada (falta PUBLIC_URL).")

    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (data.email,)).fetchone()
        if not row:
            return respuesta
        token = crear_token_reset(conn, row["id"])
    bg.add_task(mailer.enviar_recuperacion, row["email"], row["name"], token, RESET_MINUTES)
    return respuesta


@router.post("/reset")
def reset(data: ResetIn, response: Response, bg: BackgroundTasks):
    now = utcnow().isoformat()
    with get_conn() as conn:
        pr = conn.execute(
            """SELECT * FROM password_resets
               WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?""",
            (token_hash(data.token), now),
        ).fetchone()
        if not pr:
            raise HTTPException(400, "El enlace venció o ya se usó. Pedí uno nuevo.")
        conn.execute("UPDATE password_resets SET used_at = ? WHERE token_hash = ?", (now, pr["token_hash"]))
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?",
                     (hash_password(data.password), pr["user_id"]))
        # Cierra todas las sesiones abiertas de ese usuario (por si alguien mas la tenia)
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (pr["user_id"],))
        row = conn.execute("SELECT * FROM users WHERE id = ?", (pr["user_id"],)).fetchone()
    _start_session(response, row["id"])
    bg.add_task(mailer.enviar_aviso_cambio_clave, row["email"], row["name"])
    return public_user(row)
