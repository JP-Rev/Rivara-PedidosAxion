"""
Envio de correo. Dos modos, se elige por el .env (ver .env.example):

1. Relay SMTP interno, sin login ni TLS (SMTP_SECURITY=none, SMTP_USER vacio):
   - Intranet Rivara: relay `notificador` (red Docker `correo`).
   - VPS Hostinger:   relay `mail` (Postfix -> Mailgun, red `mail_net`). Con este relay el
     remitente TIENE que ser @mail.frodosoft.com.ar: Mailgun rechaza cualquier otro dominio.
   El relay solo es alcanzable desde su red Docker, por eso no pide credenciales.

2. SMTP del proveedor de la casilla, autenticado (SMTP_SECURITY=starttls o ssl + SMTP_USER
   y SMTP_PASSWORD). Es lo que se usa en el VPS para mandar como rivaras-a@rivara.com.ar,
   salteando el relay. El certificado del servidor SE VALIDA (contexto TLS por defecto).

La contrasena sale del .env del servidor (chmod 600, ignorado por git): nunca va al repo.
El remitente lo fija MAIL_FROM y, con el SMTP propio, tiene que ser la casilla autenticada:
casi todos los proveedores rechazan un From distinto del usuario que inicio sesion.

Los fallos de envio se loguean y no cortan la operacion del usuario. Para verlos en pantalla:
  python -m app.probar_mail <destino>
"""
import html
import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

log = logging.getLogger("mailer")

SMTP_HOST = os.getenv("SMTP_HOST", "notificador")
SMTP_PORT = int(os.getenv("SMTP_PORT", "25"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
# none = relay interno (sin cifrado ni login) | starttls = puerto 587 | ssl = puerto 465
SMTP_SECURITY = os.getenv("SMTP_SECURITY", "none").strip().lower()
MAIL_FROM = os.getenv("MAIL_FROM", "rivaras-a@rivara.com.ar")
MAIL_FROM_NAME = os.getenv("MAIL_FROM_NAME", "Axion Pedidos")
PUBLIC_URL = os.getenv("PUBLIC_URL", "").rstrip("/")

PRIMARY = "#741F48"
ACCENT = "#E10185"


def _layout(titulo: str, cuerpo_html: str, boton: tuple[str, str] | None = None, pie: str = "") -> str:
    """Plantilla comun: tablas + estilos inline para que se vea bien en Outlook/Gmail."""
    btn = ""
    if boton:
        texto, url = boton
        btn = f"""
        <tr><td align="center" style="padding:8px 32px 28px">
          <a href="{html.escape(url)}" style="display:inline-block;background:{ACCENT};color:#ffffff;
             text-decoration:none;font-weight:600;font-size:16px;padding:14px 32px;border-radius:8px">
            {html.escape(texto)}
          </a>
        </td></tr>"""

    return f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>{html.escape(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Open Sans',Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08)">
    <tr><td style="background:{PRIMARY};padding:22px 32px">
      <span style="color:#ffffff;font-size:22px;font-weight:800;letter-spacing:2px">AXION</span>
      <span style="color:#ffffff;opacity:.8;font-size:14px;padding-left:8px">Pedidos</span>
    </td></tr>
    <tr><td style="height:4px;background:{ACCENT};font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td style="padding:28px 32px 8px">
      <h1 style="margin:0 0 16px;font-size:22px;color:{PRIMARY}">{html.escape(titulo)}</h1>
      <div style="font-size:15px;line-height:1.6;color:#374151">{cuerpo_html}</div>
    </td></tr>
    {btn}
    <tr><td style="padding:16px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;line-height:1.5">
      {pie or "Este es un mensaje automático de Axion Pedidos. No respondas a este correo."}
    </td></tr>
  </table>
</td></tr></table>
</body></html>"""


def _armar(to: str, subject: str, text: str, html_body: str) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((MAIL_FROM_NAME, MAIL_FROM))
    msg["To"] = to
    msg["Message-ID"] = make_msgid(domain=MAIL_FROM.split("@")[-1])
    msg.set_content(text)
    msg.add_alternative(html_body, subtype="html")
    return msg


def _conectar() -> smtplib.SMTP:
    """Conexion al SMTP segun SMTP_SECURITY, con login solo si hay SMTP_USER.

    El timeout es holgado (30 s): un SMTP de internet tarda mucho mas que el relay local.
    """
    if SMTP_SECURITY == "ssl":
        s = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=30,
                             context=ssl.create_default_context())
    else:
        s = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=30)
        if SMTP_SECURITY == "starttls":
            s.starttls(context=ssl.create_default_context())
            s.ehlo()
    if SMTP_USER:
        s.login(SMTP_USER, SMTP_PASSWORD)
    return s


def enviar(msg: EmailMessage) -> None:
    """Envia y PROPAGA el error. Lo usa app.probar_mail para mostrarlo en pantalla."""
    with _conectar() as s:
        s.send_message(msg)


def _send(to: str, subject: str, text: str, html_body: str) -> None:
    try:
        enviar(_armar(to, subject, text, html_body))
        log.info("Mail enviado a %s: %s", to, subject)
    except Exception:
        # Se loguea y no se propaga: corre en background, el usuario ya recibio su respuesta.
        # Para ver el error en pantalla: python -m app.probar_mail <destino>
        log.exception("No se pudo enviar el mail a %s (%s)", to, subject)


def enviar_bienvenida(to: str, nombre: str) -> None:
    url = f"{PUBLIC_URL}/" if PUBLIC_URL else ""
    n = html.escape(nombre)
    cuerpo = (f"<p>Hola <b>{n}</b>,</p>"
              f"<p>Tu cuenta en <b>Axion Pedidos</b> quedó creada. Ya podés armar tu pedido "
              f"y consultar la lista de precios.</p>"
              f"<p style='background:#fdf2f8;border-left:4px solid {ACCENT};padding:10px 14px;border-radius:4px'>"
              f"Tu usuario es: <b>{html.escape(to)}</b></p>")
    texto = (f"Hola {nombre},\n\nTu cuenta en Axion Pedidos quedó creada.\n"
             f"Tu usuario es: {to}\n\n{url}\n")
    _send(to, "Bienvenido a Axion Pedidos", texto,
          _layout("¡Bienvenido!", cuerpo, ("Hacer un pedido", url) if url else None))


def enviar_recuperacion(to: str, nombre: str, token: str, minutos: int) -> None:
    url = f"{PUBLIC_URL}/restablecer?token={token}"
    n = html.escape(nombre)
    cuerpo = (f"<p>Hola <b>{n}</b>,</p>"
              f"<p>Recibimos un pedido para recuperar el acceso a tu cuenta.</p>"
              f"<p style='background:#fdf2f8;border-left:4px solid {ACCENT};padding:10px 14px;border-radius:4px'>"
              f"Tu usuario es: <b>{html.escape(to)}</b></p>"
              f"<p>Si también necesitás una contraseña nueva, tocá el botón. "
              f"El enlace vence en <b>{minutos} minutos</b> y sirve una sola vez.</p>")
    texto = (f"Hola {nombre},\n\nRecibimos un pedido para recuperar el acceso a tu cuenta.\n"
             f"Tu usuario es: {to}\n\nPara elegir una contraseña nueva entrá a:\n{url}\n\n"
             f"El enlace vence en {minutos} minutos.\n"
             f"Si no fuiste vos, ignorá este correo: tu contraseña no cambia.\n")
    _send(to, "Recuperá tu acceso a Axion Pedidos", texto,
          _layout("Recuperá tu acceso", cuerpo, ("Elegir contraseña nueva", url),
                  "Si no pediste esto, ignorá este correo: tu contraseña no cambia."))


def enviar_aviso_cambio_clave(to: str, nombre: str) -> None:
    n = html.escape(nombre)
    cuerpo = (f"<p>Hola <b>{n}</b>,</p>"
              f"<p>La contraseña de tu cuenta <b>{html.escape(to)}</b> se cambió recién.</p>"
              f"<p>Si no fuiste vos, pedí una recuperación de acceso desde la pantalla de "
              f"ingreso lo antes posible.</p>")
    texto = (f"Hola {nombre},\n\nLa contraseña de tu cuenta {to} se cambió recién.\n"
             f"Si no fuiste vos, pedí una recuperación de acceso lo antes posible.\n")
    _send(to, "Tu contraseña de Axion Pedidos cambió", texto,
          _layout("Contraseña actualizada", cuerpo))
