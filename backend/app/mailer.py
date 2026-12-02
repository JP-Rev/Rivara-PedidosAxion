"""
Envio de correo por un relay SMTP interno, sin usuario ni contrasena.

- Intranet Rivara: relay `notificador` (red Docker `correo`), remitente rivaras-a@rivara.com.ar.
- VPS Hostinger:   relay `mail` (Postfix -> Mailgun, red Docker `mail_net`),
                   remitente OBLIGATORIO @mail.frodosoft.com.ar (Mailgun rechaza otro dominio).

En los dos casos el relay solo es alcanzable desde su red Docker y no pide TLS ni login:
por eso aca NO hay login() ni starttls(), y no hace falta ningun secreto en el .env.
Host, puerto y remitente salen del .env (SMTP_HOST, SMTP_PORT, MAIL_FROM).
"""
import html
import logging
import os
import smtplib
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

log = logging.getLogger("mailer")

SMTP_HOST = os.getenv("SMTP_HOST", "notificador")
SMTP_PORT = int(os.getenv("SMTP_PORT", "25"))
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


def _send(to: str, subject: str, text: str, html_body: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((MAIL_FROM_NAME, MAIL_FROM))
    msg["To"] = to
    msg["Message-ID"] = make_msgid(domain=MAIL_FROM.split("@")[-1])
    msg.set_content(text)
    msg.add_alternative(html_body, subtype="html")
    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as s:
            s.send_message(msg)
        log.info("Mail enviado a %s: %s", to, subject)
    except Exception:
        # Se loguea y no se propaga: corre en background, el usuario ya recibio su respuesta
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
