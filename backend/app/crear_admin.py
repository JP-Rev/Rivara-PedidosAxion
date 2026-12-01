"""
Crea un usuario administrador, o convierte en admin a uno existente.

Uso (en el servidor):
  docker compose exec api python -m app.crear_admin tu@email.com "Tu Nombre"

La contrasena se pide por teclado (no queda en el historial de bash).
Para quitarle el rol de admin a alguien:
  docker compose exec api python -m app.crear_admin --quitar tu@email.com
"""
import getpass
import sys
from datetime import datetime, timezone

from .auth import MIN_PASSWORD, normalize_email
from .db import get_conn, init_db
from .security import hash_password


def main(argv: list[str]) -> int:
    init_db()

    if len(argv) == 2 and argv[0] == "--quitar":
        email = normalize_email(argv[1])
        with get_conn() as conn:
            cur = conn.execute("UPDATE users SET role = 'user' WHERE email = ?", (email,))
        print(f"{email}: ya no es admin." if cur.rowcount else f"No existe el usuario {email}.")
        return 0 if cur.rowcount else 1

    if len(argv) not in (1, 2):
        print(__doc__)
        return 2

    try:
        email = normalize_email(argv[0])
    except ValueError:
        print(f"Email inválido: {argv[0]}")
        return 2
    nombre = argv[1].strip() if len(argv) == 2 else "Administrador"

    with get_conn() as conn:
        existente = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()

    if existente:
        resp = input(f"{email} ya existe (rol: {existente['role']}). ¿Hacerlo admin y cambiarle la contraseña? [s/N] ")
        if resp.strip().lower() != "s":
            print("Cancelado.")
            return 1

    while True:
        pw = getpass.getpass(f"Contraseña para {email} (mínimo {MIN_PASSWORD} caracteres): ")
        if len(pw) < MIN_PASSWORD:
            print("Muy corta.")
            continue
        if pw != getpass.getpass("Repetila: "):
            print("No coinciden.")
            continue
        break

    with get_conn() as conn:
        if existente:
            conn.execute("UPDATE users SET role = 'admin', password_hash = ? WHERE id = ?",
                         (hash_password(pw), existente["id"]))
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (existente["id"],))
        else:
            conn.execute(
                "INSERT INTO users (email, name, password_hash, role, created_at) VALUES (?, ?, ?, 'admin', ?)",
                (email, nombre, hash_password(pw), datetime.now(timezone.utc).isoformat()),
            )
    print(f"Listo: {email} es administrador.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
