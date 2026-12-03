# Axion Pedidos — guía para agentes

App de pedidos de la **tienda/cafetería de la estación Axion** (cliente de Rivara). Los clientes se
registran, arman su pedido desde el celular y lo pagan/retiran en el mostrador. El personal
(rol admin) autoriza, imprime el ticket y procesa. UI en castellano rioplatense (voseo).

## Si estás configurando el servidor

- **Migración/instalación en el VPS Hostinger:** seguí [`docs/migracion-vps.md`](docs/migracion-vps.md)
  paso a paso. Respeta las convenciones de `JP-Rev/Infra-Notes-VPS-Hostinger` (en el VPS:
  `/srv/infra-notes`); de ese repo leé `README.md`, `vps/servidor-base.md` (secciones 4 y 5: nginx y
  puertos), `vps/mail.md` (relay `mail` / red `mail_net`), `vps/backups.md` y
  `proyectos/monitoreos.md` (la app que hizo la misma migración desde la intranet).
- Configuración: todo por `.env` (plantilla comentada en [`.env.example`](.env.example), bloque VPS e
  intranet). Sitio de nginx del host: [`deploy/nginx/pedidosaxion-com-ar.conf`](deploy/nginx/pedidosaxion-com-ar.conf)
  y su snippet TLS propio [`ssl-origen-pedidosaxion.conf`](deploy/nginx/ssl-origen-pedidosaxion.conf):
  el dominio es `pedidosaxion.com.ar`, así que el certificado wildcard de frodosoft no sirve.
- El usuario trabaja paso a paso: un comando, mostrar la salida, seguir. Antes de tocar datos,
  volúmenes o configuración del servidor, ofrecé una forma de volver atrás.

## Stack y estructura

| Parte | Qué | Dónde |
|---|---|---|
| Frontend | React 18 + Vite + Tailwind, servido por nginx (contenedor `pedidosaxion`) | `src/`, `nginx.conf`, `Dockerfile` |
| API | FastAPI + `sqlite3` de la stdlib (contenedor `pedidosaxion_server`) | `backend/app/` |
| Base | SQLite en modo WAL, un archivo | `/data/...` dentro del contenedor (ver `.env`) |
| Proxy | el nginx del contenedor sirve el front y pasa `/api/*` a la API (quita el prefijo) | `nginx.conf` |

Backend (`backend/app/`):
- `main.py` pedidos · `auth.py` sesiones (cookie HttpOnly `pa_session`, scrypt), registro, login,
  recuperación por mail, límites de intentos por IP real · `admin.py` usuarios e imágenes ·
  `catalogo.py` catálogo, importación del PDF, ajustes manuales, rubros, etiquetas ·
  `mailer.py` mails HTML · `db.py` esquema, migraciones livianas y vista `v_products`.
- Comandos: `python -m app.crear_admin <email> "<nombre>"` (y `--quitar`),
  `python -m app.cargar_fotos` (fotos CC0 de Comidas en `backend/seed/`),
  `python -m app.exportar <destino.db>` / `--conteos` (copia con `VACUUM INTO`),
  `python -m app.probar_mail <destino>` (prueba el correo y **muestra** el error).

Frontend (`src/`): `pages/` (cliente: Home, Order, PriceList; admin: Counter, ProcessedOrders,
ProductsAdmin, Users; auth), `components/` (Layout con encabezado y barra inferior, Splash,
ProductCards, CartSheet, EditarProducto, EtiquetasABM, ui), `context/` (Auth, Product, Order, Toast),
`lib/api.ts` (cliente de la API).

## Reglas de negocio que no son obvias

- **La app se usa sin cuenta.** Inicio, Pedido y Precios son públicos y se puede pedir sin
  registrarse: el pedido guarda el nombre que escribe el cliente y `orders.user_id` queda en NULL.
  El login es **opcional**, y sirve para el personal y para que el pedido salga a nombre del
  usuario. En la API eso lo permite `current_user_opt` (`auth.py`), que devuelve `None` en vez de
  cortar con 401; `GET /products` y las fotos son públicos. En el front, `ClientRoute`.
- **Tope anti-spam:** 20 pedidos por hora por IP, solo para los pedidos **sin cuenta**
  (`pedido_limiter` en `main.py`). Generoso a propósito: varios clientes en el wifi del local
  comparten la misma IP pública. Sin esto, cualquiera con la URL podía llenar el mostrador.
- **Roles:** `admin` ve Órdenes, Procesadas, Productos y Usuarios, y al ingresar cae en
  `/counter`; si abre una pantalla de cliente, `ClientRoute` lo devuelve a su panel.
- **El cliente nunca ve códigos de producto ni impuestos.** El mostrador sí.
- **Catálogo:** sale del PDF «Listado de precios» del sistema de la estación (RUBRO / FAMILIA /
  código / descripción / impuestos / precio), que el admin sube en Productos. Se lee con
  `pdfplumber` por **posición horizontal** de las columnas (otras librerías invierten precio e
  impuesto cuando el precio tiene 5 cifras). Siempre hay vista previa antes de aplicar.
- **Ajustes manuales** (`product_overrides`, vista `v_products`): el precio editado es
  **provisorio** — el próximo PDF lo pisa. Rubro y familia editados **se conservan**.
- Fotos, destacados, ocultos y etiquetas van por **código** y sobreviven a cada PDF.
- **Precios del lado del servidor:** cada pedido se recalcula con el catálogo vigente
  (`precios_reales`); nunca se confía en el precio que manda el navegador.
- **Etiquetas:** ABM en Productos; dos tipos — `suave` (estilo «Black Friday» con la marca Spot)
  y `promo`. Cada producto: ninguna, una o las dos.
- Nombres de producto: el cliente los ve en formato título (`titulo()` en `src/utils/formatters.ts`);
  lo guardado, el ticket y el mostrador mantienen el texto del sistema.

## Diseño

- Color de marca: magenta del sitio de Axion — degradé `#46002D → #C90082` (token `spot` en
  `tailwind.config.js`); bordó `#741F48` (`primary`) para botones. Tipografía Open Sans (la del sitio
  de Axion) y Caveat solo para la palabra «Spot». Tema claro únicamente.
- Mobile-first: probar siempre a 390 px sin scroll horizontal. Logo horizontal blanco en el
  encabezado (`src/assets/axion-logo-blanco.png`), barra inferior fija.

## Trampas conocidas

- 🔴 Bind-montar el **directorio** de datos, jamás el `.db` (SQLite crea `-wal`/`-shm` al lado).
- 🔴 No copiar el `.db` con `cp` en vivo: `python -m app.exportar`.
- Healthchecks con `127.0.0.1`, nunca `localhost`.
- Detrás de Cloudflare la IP del visitante llega en `CF-Connecting-IP` (`auth.client_ip`); si no, el
  límite de login bloquea a todos a la vez.
- `COOKIE_SECURE=true` solo con HTTPS; por `http://` la sesión no persiste.
- Correo: en el VPS la app **no** usa el relay compartido, porque el remitente tiene que ser
  `rivaras-a@rivara.com.ar` y ese relay sale por Mailgun, que solo acepta `@mail.frodosoft.com.ar`.
  Va por el SMTP del proveedor de la casilla, autenticado (`SMTP_SECURITY`, `SMTP_USER`,
  `SMTP_PASSWORD`). `SMTP_USER` y `MAIL_FROM` tienen que coincidir. La contraseña vive solo en el
  `.env` del servidor. Si se vuelve al relay, el remitente tiene que ser `@mail.frodosoft.com.ar`.
- Un fallo de envío **no se ve**: sale en background y solo se loguea. Probar con `app.probar_mail`.
- ⏳ La casilla es de **Microsoft 365** (`smtp.office365.com:587`) y Microsoft apaga la
  autenticación básica de SMTP AUTH a fin de diciembre de 2026: hay que pasar a Mailgun con el
  dominio de Rivara o a OAuth2. Ver el aviso en `docs/migracion-vps.md` sección 3.
- No poner `name:` en el compose: cambiaría el nombre del proyecto y chocaría con los
  `container_name` existentes.
- Pendiente: un «Failed to fetch» al aplicar el PDF en la intranet nunca se diagnosticó (pedir
  `docker compose logs --tail=60 api web` justo después del error).

## Desarrollo y pruebas

```bash
npm install && npx tsc -p tsconfig.app.json --noEmit && npm run build
cd backend && pip install -r requirements.txt && DB_PATH=./dev.db uvicorn app.main:app --port 8765
```

Para probar el front completo hace falta servir `dist/` con un proxy de `/api` al puerto de la API
(es lo que hace nginx en producción). Verificá en el navegador (Playwright) a 390 px y 1280 px.
