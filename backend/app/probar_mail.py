"""
Prueba el envio de correo con la configuracion vigente y MUESTRA el error si falla.

Uso (dentro del contenedor de la API):
  python -m app.probar_mail destino@ejemplo.com

Hace falta porque los mails de la app salen en background: si fallan, el usuario ve su
registro/recuperacion como exitoso y el error queda solo en los logs (ver mailer._send).

No imprime la contrasena, solo si hay una configurada.
"""
import sys

from . import mailer


def main(argv: list[str]) -> int:
    if len(argv) != 1 or argv[0].startswith("-"):
        print(__doc__)
        return 2
    destino = argv[0]

    print("Configuracion en uso:")
    print(f"  SMTP_HOST      {mailer.SMTP_HOST}")
    print(f"  SMTP_PORT      {mailer.SMTP_PORT}")
    print(f"  SMTP_SECURITY  {mailer.SMTP_SECURITY or '(vacio)'}")
    print(f"  SMTP_USER      {mailer.SMTP_USER or '(sin login)'}")
    print(f"  SMTP_PASSWORD  {'(configurada)' if mailer.SMTP_PASSWORD else '(vacia)'}")
    print(f"  MAIL_FROM      {mailer.MAIL_FROM}")
    print(f"  PUBLIC_URL     {mailer.PUBLIC_URL or '(vacio)'}")

    dominio_from = mailer.MAIL_FROM.split("@")[-1].lower()
    if mailer.SMTP_USER and mailer.SMTP_USER.lower() != mailer.MAIL_FROM.lower():
        print("\n  Aviso: SMTP_USER y MAIL_FROM no coinciden. Muchos proveedores rechazan")
        print("  un remitente distinto de la casilla autenticada.")
    if not mailer.SMTP_USER and dominio_from not in ("mail.frodosoft.com.ar", "rivara.com.ar"):
        print(f"\n  Aviso: relay sin login con remitente @{dominio_from}.")

    print(f"\nEnviando a {destino} ...")
    msg = mailer._armar(
        destino,
        "Prueba de correo - Axion Pedidos",
        "Si lees esto, el envio de correo de Axion Pedidos funciona.\n",
        "<p>Si leés esto, el envío de correo de <b>Axion Pedidos</b> funciona.</p>",
    )
    try:
        mailer.enviar(msg)
    except Exception as e:
        print(f"\nFALLO: {type(e).__name__}: {e}")
        print("\nSMTPAuthenticationError  -> usuario o contrasena mal (en Gmail/Microsoft 365,")
        print("                            suele hacer falta una contrasena de aplicacion).")
        print("SMTPSenderRefused        -> el proveedor no acepta ese MAIL_FROM.")
        print("timeout / Network        -> el puerto de salida esta bloqueado o el host es otro.")
        print("SSLError / CERTIFICATE   -> el host no coincide con el certificado del servidor.")
        return 1
    print("OK: el servidor acepto el mensaje. Revisa la bandeja (y el spam) de", destino)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
