# Migración de Axion Pedidos al VPS Hostinger

Runbook para pasar la app de la intranet Rivara (`http://192.168.0.200:1013`) al VPS Hostinger,
accesible desde internet. Sigue las convenciones de
[`JP-Rev/Infra-Notes-VPS-Hostinger`](https://github.com/JP-Rev/Infra-Notes-VPS-Hostinger)
(en el VPS: `/srv/infra-notes`). El modelo es la migración de **Monitoreos**, que hizo el mismo
camino (`proyectos/monitoreos.md` sección 12 de ese repo).

> Regla de oro: **un paso, verificar, siguiente paso.** Nada de esto borra datos de la intranet:
> hasta el paso 11 la intranet sigue intacta y sirve de vuelta atrás.

## 0. Decisiones (cambiar acá si hace falta, y en el `.env` y el sitio de nginx)

| Qué | Valor |
|---|---|
| Dominio | `pedidosaxion.com.ar` — registrado en NIC.ar, delegado a Cloudflare (ver sección 9) |
| Código | `/srv/docker/pedidosaxion` (clon de `JP-Rev/Rivara-PedidosAxion`) |
| Datos | `/srv/storage/pedidosaxion/` → `database/pedidosaxion.db` + `imagenes/` |
| Puerto | `127.0.0.1:3022` (verificar que esté libre, paso 1) |
| Correo | SMTP propio de Rivara, autenticado (`rivaras-a@rivara.com.ar`) — **no** el relay del VPS, ver abajo |
| HTTPS | Cloudflare (proxied, Full strict) + `snippets/ssl-origen.conf` del nginx del host |
| Backups | los automáticos del VPS (`/srv/scripts`): toman todo lo que esté bajo `/srv/storage` |

Qué cambia respecto de la intranet y por qué ya está resuelto en el código:

- **Correo — se decidió NO usar el relay del VPS.** Los mails tienen que salir de la casilla de
  Rivara (`rivaras-a@rivara.com.ar`), y el relay `mail` sale por Mailgun, que **rechaza** cualquier
  remitente que no sea `@mail.frodosoft.com.ar` (`vps/mail.md`, sección «Dominio y remitente»).
  Así que la app se conecta directo al SMTP del proveedor de esa casilla, autenticada:
  `SMTP_SECURITY=starttls` + `SMTP_USER` + `SMTP_PASSWORD` en el `.env` (ver `backend/app/mailer.py`).
  - 🔴 `SMTP_PASSWORD` es el único secreto del despliegue: se escribe a mano en el `.env` del
    servidor (`chmod 600`), nunca en el repo ni por chat. El backup de configuración del VPS
    (`backup-config.sh`) ya cubre los `.env`.
  - El certificado del servidor SMTP **se valida** (contexto TLS por defecto de Python).
  - La API igual se suma a `mail_net`, para poder volver al relay cambiando solo el `.env`.
  - Un fallo de envío no corta la operación del usuario (sale en background y se loguea), así que
    después de levantar hay que probarlo a propósito: `python -m app.probar_mail <destino>`.
- **IP real del visitante:** detrás de Cloudflare la API usa `CF-Connecting-IP` (`backend/app/auth.py`,
  `client_ip`). Sin eso todos compartirían la IP de Cloudflare y el límite de intentos de login
  bloquearía a todos a la vez.
- **Cookie de sesión** solo por HTTPS: `COOKIE_SECURE=true`.
- **Puerto** solo en loopback: `WEB_BIND=127.0.0.1`. En este VPS UFW **no** protege los puertos que
  publica Docker; lo que decide si algo queda expuesto es el `ports:` del compose.

## 1. Comprobaciones previas en el VPS

```bash
docker network ls | grep mail_net                 # la red del relay tiene que existir
docker ps --format '{{.Names}}' | grep -x mail     # el relay tiene que estar corriendo
ls /etc/nginx/snippets/ssl-origen.conf             # snippet TLS compartido
ss -tlnp | grep ':3022 ' || echo "3022 libre"      # el puerto elegido tiene que estar libre
```

Si el 3022 está ocupado, elegir otro libre de la tabla de `vps/servidor-base.md` (sección 5,
«Reparto de puertos en loopback») y usarlo en el `.env` (`WEB_PORT`) y en el sitio de nginx.

## 2. Código

```bash
git clone https://github.com/JP-Rev/Rivara-PedidosAxion.git /srv/docker/pedidosaxion
cd /srv/docker/pedidosaxion
git branch --show-current       # main
git log --oneline -1
```

## 3. Configuración (`.env`)

```bash
cd /srv/docker/pedidosaxion
cp .env.example .env
nano .env        # completar SMTP_HOST y SMTP_PASSWORD (dicen COMPLETAR); el resto va tal cual
chmod 600 .env
# Ojo: sin SMTP_PASSWORD en el grep, que "config" la imprime en claro
docker compose config | grep -E "host_ip|published|source:|SMTP_HOST|SMTP_PORT|SMTP_SECURITY|SMTP_USER|MAIL_FROM|PUBLIC_URL|name: mail_net"
```

Tiene que mostrar `127.0.0.1` / `3022` / `/srv/storage/pedidosaxion` / el host SMTP del proveedor /
`starttls` / `rivaras-a@rivara.com.ar` / `https://...` / `mail_net`.

🔴 Las dos variables a completar a mano son del correo:

| Variable | Qué poner |
|---|---|
| `SMTP_HOST` | `smtp.office365.com` — la casilla está en **Microsoft 365** |
| `SMTP_PASSWORD` | la contraseña de la casilla. Con MFA hace falta una **contraseña de aplicación**, no la del usuario |

Antes de completar nada, comprobar que el tenant deja autenticar y que el 587 de salida no está
bloqueado (no toca nada, y la contraseña se tipea, no queda en el historial):

```bash
python3 -c "
import smtplib, getpass
s = smtplib.SMTP('smtp.office365.com', 587, timeout=20)
s.starttls()
s.login('rivaras-a@rivara.com.ar', getpass.getpass('Contrasena: '))
print('AUTH OK')
s.quit()"
```

Verificado el 02/12/2026: **`AUTH OK`**.

> ⏳ **Pendiente con fecha: Microsoft apaga la autenticación básica de SMTP AUTH a fin de
> diciembre de 2026** (ya viene deshabilitada por defecto en los tenants existentes; la fecha se
> movió dos veces, confirmar con el administrador del tenant de Rivara). Cuando eso pase, el
> usuario y contraseña dejan de servir y los mails fallan **en silencio** — sale en background y
> solo se loguea. Los dos reemplazos, por orden de preferencia:
>
> 1. **Mailgun con el dominio de Rivara**: dar de alta `rivara.com.ar` (o `mail.rivara.com.ar`) en
>    Mailgun, sus TXT de SPF/DKIM en el DNS de Rivara, y un relay propio para esta app (o
>    `sender_dependent_relayhost_maps` en el relay compartido — pero ese relay lo usan las otras
>    apps, así que es preferible no tocarlo). No depende de Microsoft y no suma secretos al VPS.
> 2. **M365 con OAuth2**: app registrada en Entra ID con `Mail.Send` acotado a ese buzón por
>    Application Access Policy, y el mailer pasando a XOAUTH2 o a Graph `/sendMail`.
>
> Mientras tanto, dejar un recordatorio: si los mails dejan de llegar en enero, mirar esto primero.

`SMTP_USER` y `MAIL_FROM` tienen que ser **la misma** dirección: casi todos los proveedores
rechazan un remitente distinto de la casilla autenticada.

Si el proveedor usa SSL implícito en el 465 en vez de STARTTLS en el 587:
`SMTP_SECURITY=ssl` y `SMTP_PORT=465`.

## 4. Carpetas de datos

```bash
mkdir -p /srv/storage/pedidosaxion/database /srv/storage/pedidosaxion/imagenes
```

La base va en `database/` por convención del VPS (los scripts de backup la encuentran igual).
🔴 Se bind-montea el **directorio** `/srv/storage/pedidosaxion` como `/data`, jamás el `.db` suelto.

## 5. Datos: traer los de la intranet (o arrancar de cero)

### 5a. Traer los de la intranet (recomendado: usuarios, pedidos, fotos, ajustes, etiquetas)

**En la intranet (192.168.0.200)**, primero frenar la web para que nadie cargue pedidos durante la
copia (la API sigue arriba para poder exportar):

```bash
cd ~/Rivara-PedidosAxion            # o donde esté clonada en la intranet
docker compose stop web
docker compose exec api python -m app.exportar /data/export-vps.db      # copia + filas por tabla
cd /storage/pedidosaxion && sudo tar czf /tmp/pedidosaxion-imagenes.tgz imagenes && ls -lh /tmp/pedidosaxion-imagenes.tgz
```

Anotar las filas por tabla que muestra. `VACUUM INTO` hace una copia consistente con la app viva
(nunca `cp` del `.db`). Si la intranet corre una versión anterior y no tiene `app.exportar`, primero
`git pull && docker compose up -d --build api` ahí (las migraciones de tablas son automáticas).

Copiar los dos archivos al VPS (desde la intranet o pasando por la PC):

```bash
scp /storage/pedidosaxion/export-vps.db /tmp/pedidosaxion-imagenes.tgz root@<IP-del-VPS>:/tmp/
```

**En el VPS**, con la app todavía apagada:

```bash
mv /tmp/export-vps.db /srv/storage/pedidosaxion/database/pedidosaxion.db
tar xzf /tmp/pedidosaxion-imagenes.tgz -C /srv/storage/pedidosaxion/
ls /srv/storage/pedidosaxion/imagenes | wc -l
```

Los nombres de archivo de las fotos no dependen de la carpeta, así que la tabla `product_images`
sigue apuntando bien.

### 5b. Arrancar de cero (alternativa)

No copiar nada. Después del paso 6: crear el admin (`app.crear_admin`), subir el PDF del
«Listado de precios» desde la app y cargar las fotos de Comidas (`app.cargar_fotos`). Ver README.

## 6. Levantar

```bash
cd /srv/docker/pedidosaxion
docker compose up -d --build
docker compose ps                                   # los dos "healthy" (puede tardar ~30 s)
curl -s http://127.0.0.1:3022/api/health            # {"status":"ok"}
```

Si se trajeron datos, comparar los conteos con los de la intranet (paso 5a):

```bash
docker compose exec api python -m app.exportar --conteos
```

Probar el correo **antes** de dar la app por buena (un fallo de envío no se ve en la pantalla
del usuario, sale en background):

```bash
docker compose exec api python -m app.probar_mail tu@mail.com
```

Imprime la configuración en uso (sin la contraseña), manda un mensaje de prueba y, si falla,
muestra el error con la causa probable. Tiene que terminar en `OK` **y** llegar el mail
(revisar también el spam: es la primera vez que esa casilla manda desde el VPS).

La API igual queda en la red del relay, por si más adelante se vuelve a él:

```bash
docker network inspect mail_net --format '{{range .Containers}}{{.Name}} {{end}}'   # incluye pedidosaxion_server
```

## 7. Nginx del host y DNS

Requisito: la zona `pedidosaxion.com.ar` activa en Cloudflare y el certificado Origin del dominio
ya instalado. Las dos cosas se hacen una sola vez y están paso a paso en la **sección 9**.

```bash
cp deploy/nginx/ssl-origen-pedidosaxion.conf /etc/nginx/snippets/
cp deploy/nginx/pedidosaxion-com-ar.conf /etc/nginx/sites-available/pedidosaxion-com-ar
ln -s /etc/nginx/sites-available/pedidosaxion-com-ar /etc/nginx/sites-enabled/pedidosaxion-com-ar
nginx -t && systemctl reload nginx
```

🔴 `nginx -t` **antes** del reload, siempre: nginx es el proxy único del VPS y un error de sintaxis
impide recargar y se lleva puestas todas las apps, no solo esta.

```bash
sleep 3
curl -sI https://pedidosaxion.com.ar/ | head -1            # 200
curl -s  https://pedidosaxion.com.ar/api/health            # {"status":"ok"}
curl -sI https://www.pedidosaxion.com.ar/ | head -1        # 301 a sin www
```

El `sleep` no es decorativo: si el `curl` sale durante la ventana del reload, nginx puede
contestarlo con un worker viejo y la respuesta llega vacía, lo que parece un error y no lo es.

## 8. Pruebas funcionales (desde el celular y la PC)

1. Ingresar con el admin (si se migraron datos, es el mismo usuario y contraseña de la intranet).
   Si se arrancó de cero: `docker compose exec api python -m app.crear_admin tu@email.com "Tu Nombre"`.
2. Registrar un cliente de prueba con un mail real → tiene que llegar el mail de bienvenida.
   Si no llega: `docker compose exec api python -m app.probar_mail tu@mail.com` (muestra el error),
   y `docker compose logs --tail=50 api | grep -i mail`.
3. «¿Olvidaste tu contraseña?» → el link del mail tiene que abrir `https://pedidosaxion.com.ar/restablecer?token=...`
   (si apunta a otro lado, `PUBLIC_URL` del `.env` quedó mal).
4. **Pedir sin cuenta** (es como lo usa la mayoría): entrar sin iniciar sesión, armar el pedido,
   escribir el nombre en el carrito y confirmar → tiene que aparecer en Órdenes con ese nombre.
5. Hacer un pedido con sesión iniciada → verlo en Órdenes como admin → autorizar, imprimir, procesar.
6. Admin → Productos → Subir PDF → «Aplicar cambios» (ver sección 10 si falla).
7. Cerrar sesión y volver a entrar: la cookie es `secure`, solo funciona por HTTPS.

## 9. El dominio propio `pedidosaxion.com.ar` (hecho el 03/12/2026)

Así se dio de alta. Queda documentado para repetirlo con otro dominio y para entender por qué este
proyecto tiene snippet TLS propio, a diferencia del resto de las apps del VPS.

Durante la migración la app estuvo un día en `pedidosaxion.frodosoft.com.ar`, con el certificado
wildcard compartido. **Ese subdominio ya no existe**: se eliminó en vez de dejarlo redirigiendo,
porque vivió un día y nadie llegó a guardarlo. Si hiciera falta recrearlo, es un `CNAME` en la zona
`frodosoft.com.ar` más un sitio de nginx con `include snippets/ssl-origen.conf`.

El remitente de los mails **no se toca**: sale de la casilla de Rivara por su propio SMTP, no del
relay del VPS, así que no depende del dominio del sitio.

### 9.1 Agregar la zona en Cloudflare

En Cloudflare: **Add a domain** → `pedidosaxion.com.ar` → plan **Free**. Al terminar da **dos
nameservers** (del estilo `xxx.ns.cloudflare.com`). Anotarlos: son para el paso siguiente.

Cloudflare va a importar los registros que encuentre; como el dominio es nuevo, probablemente no
haya ninguno. No importa, los creamos en 9.3.

### 9.2 Delegar el dominio en NIC.ar

En [nic.ar](https://nic.ar), ingresando con CUIT y Clave Fiscal (autentica contra ARCA):

1. En la lista de dominios, botón **DELEGAR** a la derecha de `pedidosaxion.com.ar`.
2. **Borrar** los dos DNS que estén cargados (ícono de cesto).
3. **+ Agregar una nueva delegación** y cargar los dos nameservers de Cloudflare, **uno por vez,
   guardando cada uno**. Conviene **escribirlos a mano**: pegarlos suele dar error.
   - El campo de IP va **vacío**: solo se completa si el nameserver pertenece al mismo dominio
     que se está delegando (no es el caso).
   - **No** usar «Autodelegar»: eso le pide a NIC que use *sus* servidores, justo lo contrario.
4. 🔴 **EJECUTAR CAMBIOS.** Es el paso que más se olvida: sin eso no se aplica nada.

Tarda entre 30 minutos y unas horas. Para verificar:

```bash
dig +short NS pedidosaxion.com.ar        # tienen que ser los de Cloudflare
```

### 9.3 Registros y modo SSL en Cloudflare

Con la zona ya activa (Cloudflare avisa por mail), en **DNS → Records**:

| Tipo | Nombre | Destino | Proxy |
|---|---|---|---|
| `A` | `@` | `179.198.127.11` | **Proxied** (naranja) |
| `CNAME` | `www` | `pedidosaxion.com.ar` | **Proxied** (naranja) |

Y en **SSL/TLS → Overview** de **esta zona**: modo **Full (strict)**. El modo es por zona, así que
el de `frodosoft.com.ar` no se hereda. Con «Flexible» se arma un bucle de redirecciones, porque
nginx escucha en 443 y el 80 solo redirige.

### 9.4 Certificado Origin y snippet TLS en el VPS

El certificado actual cubre `frodosoft.com.ar` y `*.frodosoft.com.ar`: **no sirve** para este
dominio. En Cloudflare, **SSL/TLS → Origin Server → Create Certificate**, con los nombres
`pedidosaxion.com.ar` y `*.pedidosaxion.com.ar`. La clave privada se muestra **una sola vez**.

```bash
mkdir -p /etc/ssl/cloudflare && chmod 700 /etc/ssl/cloudflare
nano /etc/ssl/cloudflare/pedidosaxion.com.ar.pem    # bloque "Origin Certificate"
nano /etc/ssl/cloudflare/pedidosaxion.com.ar.key    # bloque "Private key"
chmod 600 /etc/ssl/cloudflare/*
```

Que el par coincida (las dos líneas tienen que dar el mismo hash):

```bash
openssl x509 -noout -modulus -in /etc/ssl/cloudflare/pedidosaxion.com.ar.pem | openssl md5
openssl rsa  -noout -modulus -in /etc/ssl/cloudflare/pedidosaxion.com.ar.key | openssl md5
```

```bash
cd /srv/docker/pedidosaxion && git pull
cp deploy/nginx/ssl-origen-pedidosaxion.conf /etc/nginx/snippets/
```

### 9.5 Sitio de nginx y `PUBLIC_URL`

```bash
cd /srv/docker/pedidosaxion
cp deploy/nginx/pedidosaxion-com-ar.conf /etc/nginx/sites-available/pedidosaxion-com-ar
ln -s /etc/nginx/sites-available/pedidosaxion-com-ar /etc/nginx/sites-enabled/pedidosaxion-com-ar
nginx -t && systemctl reload nginx
```

`PUBLIC_URL` en el `.env` (es lo que va en los links de los mails):

```bash
sed -i 's|^PUBLIC_URL=.*|PUBLIC_URL=https://pedidosaxion.com.ar|' .env
grep ^PUBLIC_URL .env
docker compose up -d          # sin --build: solo cambia una variable de entorno
```

Verificar:

```bash
curl -sI https://pedidosaxion.com.ar/ | head -1              # 200
curl -s  https://pedidosaxion.com.ar/api/health               # {"status":"ok"}
curl -sI https://www.pedidosaxion.com.ar/ | head -2           # 301 a sin www
```

### 9.6 Baja del subdominio de transición

Con el dominio propio verificado:

```bash
rm /etc/nginx/sites-enabled/pedidosaxion-frodosoft /etc/nginx/sites-available/pedidosaxion-frodosoft
nginx -t && systemctl reload nginx
```

Y en Cloudflare, borrar el `CNAME pedidosaxion` de la zona `frodosoft.com.ar`.

Si en una migración futura conviniera conservarlo, lo normal sería dejarlo redirigiendo con un
`301` al dominio nuevo durante meses: los clientes suelen tener la dirección vieja en favoritos o
en la pantalla de inicio del celular. Acá no aplicó porque el subdominio vivió un solo día.

**Vuelta atrás** mientras el dominio nuevo no esté verificado: dejar `PUBLIC_URL` como estaba y no
borrar el sitio del subdominio hasta el final.

## 10. Problemas conocidos

| Síntoma | Causa probable / qué mirar |
|---|---|
| `502 Bad Gateway` | el contenedor `pedidosaxion` no está en `127.0.0.1:3022`: `docker compose ps`, `docker compose logs web` |
| Los mails no llegan | correr `docker compose exec api python -m app.probar_mail <destino>`: muestra el error que la app se tragó |
| `SMTPAuthenticationError` | usuario o contraseña mal. Con 2FA hace falta **contraseña de aplicación**, no la del usuario. **Si empezó a pasar de un día para el otro (enero 2027 o después), es el apagado de la autenticación básica de Microsoft** — ver el aviso de la sección 3 |
| `SMTPSenderRefused` | `MAIL_FROM` distinto de `SMTP_USER`, o el proveedor no deja mandar con ese remitente |
| El envío queda colgado y corta a los 30 s | el puerto de salida está bloqueado. Probar `nc -vz <SMTP_HOST> 587` desde el host; muchos proveedores de VPS bloquean el **25** de salida (el 587 suele estar abierto) |
| `SSLCertVerificationError` | `SMTP_HOST` no coincide con el nombre del certificado del proveedor: usar el host exacto que documenta |
| Nadie puede iniciar sesión tras unos intentos fallidos | no llega `CF-Connecting-IP` (¿el tráfico no pasa por Cloudflare?) — ver `client_ip` en `backend/app/auth.py` |
| Inicia sesión pero «rebota» al login | se entró por `http://` con `COOKIE_SECURE=true`: usar `https://` |
| «Failed to fetch» al aplicar el PDF | pendiente de diagnóstico desde la intranet: `docker compose logs --tail=60 api web` justo después del error |
| `413` al subir foto o PDF | `client_max_body_size` del nginx del host (20M en este sitio) |

## 11. Después de migrar

- **Apagar la intranet** cuando todo esté verificado: `docker compose down` en 192.168.0.200.
  Dejar `/storage/pedidosaxion` unos días como respaldo antes de borrarlo.
- **Documentar en Infra-Notes** (`/srv/infra-notes`, como se hizo con Monitoreos):
  - `proyectos/pedidosaxion.md` con este esquema (stack, rutas, contenedores, `.env`, backups).
  - fila en la tabla «Proyectos alojados» del `README.md`.
  - el **3022** en la tabla de puertos de `vps/servidor-base.md` sección 5.
  - copia del sitio en `nginx/pedidosaxion-com-ar.conf` y del snippet TLS propio
    (`nginx/snippets/ssl-origen-pedidosaxion.conf`): es el primer proyecto del VPS con dominio
    propio, así que no alcanza con el snippet compartido.
  - en la tabla «Proyectos alojados», el acceso público es `https://pedidosaxion.com.ar/`, el
    único que no es un subdominio de frodosoft.
  - en `vps/mail.md`, anotar que Pedidos Axion es la **excepción**: no usa el relay, manda por el
    SMTP de Rivara para que el remitente sea `rivaras-a@rivara.com.ar` (y por qué).
- **Backups:** confirmar en la próxima corrida que aparecen la base y `imagenes/`
  (`vps/backups.md`, scripts `backup-databases.sh` y `backup-storage.sh`).
- Quitar el puerto 1013 de la tabla del contrato de la intranet (`Rivara-Infraestructura`,
  `docs/contrato-despliegue-apps.md` §1) si ya no se usa.

## 12. Actualizar la app en el VPS

```bash
cd /srv/docker/pedidosaxion
git pull
docker compose up -d --build
docker compose ps && curl -s http://127.0.0.1:3022/api/health
```
