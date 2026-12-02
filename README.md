# Axion Pedidos

App de pedidos para la tienda de la estación Axion. Los clientes se registran, arman su pedido
y lo retiran en el mostrador; el personal autoriza, imprime el ticket y procesa.

- **Frontend:** React + Vite + Tailwind (diseño v3), servido por nginx.
- **Backend:** FastAPI + SQLite (`backend/`). nginx redirige `/api` al backend.
- **Correo:** por el relay interno `notificador` de Rivara-Infraestructura (sin credenciales).

## Roles

| Cliente | Mostrador (admin) |
|---|---|
| Inicio con destacados, Hacer pedido, Lista de precios | Órdenes, Procesadas, Productos, Usuarios |

El cliente nunca ve los códigos de producto ni los impuestos. Los precios de cada pedido los
recalcula el servidor con el catálogo vigente.

## Catálogo

Para agentes (Claude Code): ver [`CLAUDE.md`](CLAUDE.md).

El admin sube en **Productos → Subir PDF** el «Listado de precios» exportado del sistema
(RUBRO / FAMILIA / código / descripción / impuestos / precio). Antes de aplicar se ve un resumen
de altas, bajas y cambios de precio. Las fotos, los destacados y los productos ocultos se
conservan entre importaciones (van por código).

## Despliegue

Toda la configuración va en `.env` (plantilla en [`.env.example`](.env.example), con un bloque para
cada servidor).

- **VPS Hostinger (internet):** runbook completo en [`docs/migracion-vps.md`](docs/migracion-vps.md)
  — puerto en loopback detrás del nginx del host, Cloudflare, relay `mail`, datos en `/srv/storage`.
- **Intranet Rivara (192.168.0.200):** los valores por defecto del compose son los de la intranet.

```bash
cp .env.example .env && nano .env      # elegir el bloque del servidor
docker compose up -d --build
docker compose exec api python -m app.crear_admin tu@email.com "Tu Nombre"
docker compose exec api python -m app.cargar_fotos     # fotos CC0 de Comidas (opcional)
```

Copia consistente de la base (nunca `cp` del `.db` vivo):

```bash
docker compose exec api python -m app.exportar /data/backup-$(date +%F).db
docker compose exec api python -m app.exportar --conteos
```

## Desarrollo

```bash
npm install && npm run dev                       # frontend (proxy /api a mano o build + nginx)
cd backend && pip install -r requirements.txt && DB_PATH=./dev.db uvicorn app.main:app --reload
```
