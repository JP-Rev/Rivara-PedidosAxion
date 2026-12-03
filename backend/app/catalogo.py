"""
Catalogo de productos: importacion del PDF "Listado de precios" del sistema de la estacion.

El PDF viene agrupado asi:
    RUBRO: BEBIDAS
    FAMILIA: AGUA MINERAL
      Codigo   Descripcion                         Impuestos    Precio
      2045     AGUA ECO DE LOS 1 LITRO C/ PICO          0.00   3400.00

Rubro y familia se toman tal cual del PDF: las categorias de la app son las del sistema.
Las columnas Impuestos y Precio se distinguen por su posicion horizontal (no por el orden del
texto), porque algunas librerias invierten el orden cuando el precio tiene 5 cifras.
"""
import io
import re
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from .auth import require_admin
from .db import get_conn

router = APIRouter(tags=["catalogo"])

MAX_UPLOAD = 15 * 1024 * 1024
MIN_PRODUCTOS = 20  # un PDF con menos productos se rechaza (seguro es otro archivo)

# Orden sugerido de los rubros en pantalla; los que no esten aca van al final, en orden del PDF
ORDEN_RUBROS = ["CAFETERIA", "COMIDAS", "PANIFICADOS", "BEBIDAS", "LACTEOS", "HELADOS", "GOLOSINAS",
                "CIGARRILLOS"]

# Nombres para mostrar: el PDF viene en mayusculas y sin acentos
ACENTOS = {
    "CAFETERIA": "cafetería", "LACTEOS": "lácteos", "SANDWICHS": "sándwiches", "PRODUCCION": "producción",
    "ELABORACION": "elaboración", "TE": "té", "CAFE": "café", "INFUSION": "infusión",
}


def nombre_lindo(texto: str) -> str:
    """'SANDWICHS ELABORACION PROPIA' -> 'Sándwiches elaboración propia'."""
    s = " ".join(ACENTOS.get(p, p.lower()) for p in texto.split())
    return s[:1].upper() + s[1:]


# ---------------------------------------------------------------------
# Lectura del PDF
# ---------------------------------------------------------------------

NUM = re.compile(r"-?\d+\.\d\d")
IGNORAR = re.compile(r"Fecha|Hora|P.gina|Listado de precios|Copyright|z-system", re.I)


def _renglones(words: list[dict], tol: float = 3) -> list[list[dict]]:
    filas: list[list] = []
    for w in sorted(words, key=lambda w: (w["top"], w["x0"])):
        if filas and abs(w["top"] - filas[-1][0]) <= tol:
            filas[-1][1].append(w)
        else:
            filas.append([w["top"], [w]])
    return [sorted(ws, key=lambda w: w["x0"]) for _, ws in filas]


def parsear_pdf(contenido: bytes) -> tuple[list[dict], list[str]]:
    import pdfplumber

    productos: dict[str, dict] = {}
    raros: list[str] = []
    rubro = familia = None
    try:
        pdf = pdfplumber.open(io.BytesIO(contenido))
    except Exception:
        raise HTTPException(400, "No se pudo leer el archivo. Subí el «Listado de precios» en PDF.")
    with pdf:
        for page in pdf.pages:
            words = page.extract_words()
            cab = {w["text"]: w for w in words if w["text"] in ("Impuestos", "Precio")}
            if len(cab) < 2:
                continue  # pagina sin la tabla de precios
            x_imp, x_pre = cab["Impuestos"]["x1"], cab["Precio"]["x1"]
            for ws in _renglones(words):
                txt = " ".join(w["text"] for w in ws)
                if txt.startswith("RUBRO:"):
                    rubro, familia = txt[6:].strip(), ""
                    continue
                if txt.startswith("FAMILIA:"):
                    familia = txt[8:].strip()
                    continue
                if not rubro:
                    continue
                nums = [w for w in ws[1:] if NUM.fullmatch(w["text"]) and w["x0"] > x_imp - 80]
                if len(nums) >= 2 and len(ws) >= 4:
                    pre = min(nums, key=lambda w: abs(w["x1"] - x_pre))
                    imp = min(nums, key=lambda w: abs(w["x1"] - x_imp))
                    desc = " ".join(w["text"] for w in ws[1:] if w is not pre and w is not imp)
                    precio = float(pre["text"])
                    codigo = ws[0]["text"]
                    if precio <= 0 or len(desc) < 2:
                        raros.append(f"{codigo} {desc[:40]} (precio {precio:.2f})")
                        continue
                    productos[codigo] = {
                        "codigo": codigo, "descripcion": desc, "precio": precio,
                        "impuestos": float(imp["text"]), "rubro": rubro, "familia": familia or "",
                        "orden": len(productos),
                    }
                elif NUM.search(txt) and not IGNORAR.search(txt):
                    raros.append(txt[:80])  # parece un producto pero no se pudo leer
    return list(productos.values()), raros


# ---------------------------------------------------------------------
# Consultas
# ---------------------------------------------------------------------

def _rubros(conn) -> list[dict]:
    """Rubros presentes en el catalogo, en orden de pantalla, con su configuracion."""
    conf = {r["rubro"]: bool(r["pedido"]) for r in conn.execute("SELECT * FROM category_settings")}
    presentes = [r["rubro"] for r in conn.execute(
        "SELECT rubro, MIN(orden) AS o, COUNT(*) AS n FROM v_products GROUP BY rubro ORDER BY o")]
    cant = {r["rubro"]: r["n"] for r in conn.execute("SELECT rubro, COUNT(*) AS n FROM v_products GROUP BY rubro")}
    orden = [r for r in ORDEN_RUBROS if r in presentes] + [r for r in presentes if r not in ORDEN_RUBROS]
    return [{"id": r, "nombre": nombre_lindo(r), "pedido": conf.get(r, True), "cantidad": cant[r]} for r in orden]


def _productos(conn, incluir_ocultos: bool) -> list:
    return conn.execute(
        f"""SELECT p.*, i.filename, i.updated_at AS img_at, h.codigo IS NOT NULL AS oculto,
                  f.codigo IS NOT NULL AS destacado, f.created_at AS destacado_at,
                  ls.texto AS etiqueta_suave, lp.texto AS etiqueta_promo,
                  t.suave_id, t.promo_id
            FROM v_products p
            LEFT JOIN product_tags t ON t.codigo = p.codigo
            LEFT JOIN labels ls ON ls.id = t.suave_id
            LEFT JOIN labels lp ON lp.id = t.promo_id
            LEFT JOIN product_images i ON i.codigo = p.codigo
            LEFT JOIN hidden_products h ON h.codigo = p.codigo
            LEFT JOIN featured_products f ON f.codigo = p.codigo
            {'' if incluir_ocultos else 'WHERE h.codigo IS NULL'}
            ORDER BY p.orden"""
    ).fetchall()


def _actualizado(conn):
    row = conn.execute("SELECT value FROM settings WHERE key = 'products_updated_at'").fetchone()
    return row["value"] if row else None


@router.get("/products")
def listar():
    """Catalogo para la app. PUBLICO: se puede mirar sin cuenta.

    Al cliente no se le manda nada que no deba ver (ni ocultos ni impuestos, ni precios de
    rubros que no se piden). El codigo viaja porque identifica al producto en el pedido.
    """
    from .admin import _image_url
    with get_conn() as conn:
        rubros = _rubros(conn)
        rows = _productos(conn, incluir_ocultos=False)
        actualizado = _actualizado(conn)
    pedibles = {r["id"] for r in rubros if r["pedido"]}
    return {
        "updated_at": actualizado,
        "rubros": [{"id": r["id"], "nombre": r["nombre"], "pedido": r["pedido"]} for r in rubros],
        "productos": [{
            # el codigo viaja porque identifica al producto en el pedido, pero el cliente no lo ve
            "codigo": r["codigo"], "descripcion": r["descripcion"], "precio": r["precio"],
            "rubro": r["rubro"], "familia": nombre_lindo(r["familia"]) if r["familia"] else "",
            "pedido": r["rubro"] in pedibles,
            # destacado solo si ademas se puede pedir: no se publicita lo que no se vende
            "destacado": bool(r["destacado"]) and r["rubro"] in pedibles,
            "imagen": _image_url(r["filename"], r["img_at"]) if r["filename"] else None,
            "etiquetas": {"suave": r["etiqueta_suave"], "promo": r["etiqueta_promo"]},
        } for r in rows],
    }


@router.get("/admin/products")
def listar_admin(_admin: dict = Depends(require_admin)):
    from .admin import _image_url
    with get_conn() as conn:
        rubros = _rubros(conn)
        rows = _productos(conn, incluir_ocultos=True)
        actualizado = _actualizado(conn)
    return {
        "updated_at": actualizado,
        "rubros": rubros,
        "productos": [{
            "codigo": r["codigo"], "descripcion": r["descripcion"], "precio": r["precio"],
            "impuestos": r["impuestos"], "rubro": r["rubro"],
            "familia": nombre_lindo(r["familia"]) if r["familia"] else "",
            "oculto": bool(r["oculto"]), "destacado": bool(r["destacado"]),
            # valores originales del PDF, para mostrar que cambio y poder volver
            "etiqueta_ids": {"suave": r["suave_id"], "promo": r["promo_id"]},
            "editado": bool(r["editado"]), "precio_pdf": r["precio_pdf"], "rubro_pdf": r["rubro_pdf"],
            "familia_pdf": nombre_lindo(r["familia_pdf"]) if r["familia_pdf"] else "",
            "imagen": _image_url(r["filename"], r["img_at"]) if r["filename"] else None,
            "etiquetas": {"suave": r["etiqueta_suave"], "promo": r["etiqueta_promo"]},
        } for r in rows],
    }


@router.post("/admin/products/upload")
async def subir(file: UploadFile = File(...), confirmar: bool = Query(False),
                _admin: dict = Depends(require_admin)):
    """
    confirmar=false: lee el PDF y devuelve el resumen de cambios, sin tocar nada.
    confirmar=true:  reemplaza el catalogo. Imagenes y productos ocultos se conservan (van por codigo).
    """
    contenido = await file.read(MAX_UPLOAD + 1)
    if len(contenido) > MAX_UPLOAD:
        raise HTTPException(413, "El archivo pesa más de 15 MB.")
    if not contenido.startswith(b"%PDF"):
        raise HTTPException(400, "El archivo no es un PDF. Subí el «Listado de precios» exportado del sistema.")
    nuevos, raros = parsear_pdf(contenido)
    if len(nuevos) < MIN_PRODUCTOS:
        raise HTTPException(400, f"Encontré solo {len(nuevos)} productos en el PDF. "
                                 "¿Es el «Listado de precios» del sistema?")

    with get_conn() as conn:
        actuales = {r["codigo"]: r for r in conn.execute("SELECT * FROM products")}
        cod_nuevos = {p["codigo"] for p in nuevos}
        altas = [p for p in nuevos if p["codigo"] not in actuales]
        bajas = [dict(r) for c, r in actuales.items() if c not in cod_nuevos]
        cambios = [
            {"descripcion": p["descripcion"], "antes": actuales[p["codigo"]]["precio"], "ahora": p["precio"]}
            for p in nuevos
            if p["codigo"] in actuales and abs(actuales[p["codigo"]]["precio"] - p["precio"]) > 0.001
        ]
        por_rubro: dict[str, int] = {}
        for p in nuevos:
            por_rubro[p["rubro"]] = por_rubro.get(p["rubro"], 0) + 1

        resumen = {
            "aplicado": False,
            "total": len(nuevos),
            "altas": len(altas), "bajas": len(bajas), "cambios_precio": len(cambios),
            "omitidos": len(raros),
            # precios editados a mano: el PDF nuevo los reemplaza (el ajuste es provisorio)
            "precios_editados": conn.execute(
                "SELECT COUNT(*) FROM product_overrides WHERE precio IS NOT NULL").fetchone()[0],
            # rubro/familia editados a mano: se mantienen
            "editados": conn.execute(
                f"""SELECT COUNT(*) FROM product_overrides WHERE (rubro IS NOT NULL OR familia IS NOT NULL)
                    AND codigo IN ({','.join('?' * len(cod_nuevos))})""",
                tuple(cod_nuevos)).fetchone()[0],
            "ejemplos": {
                "altas": [p["descripcion"] for p in altas[:8]],
                "bajas": [p["descripcion"] for p in bajas[:8]],
                "cambios": cambios[:8],
                "omitidos": raros[:8],
            },
            "por_rubro": [{"nombre": nombre_lindo(r), "cantidad": n} for r, n in por_rubro.items()],
        }
        if not confirmar:
            return resumen

        now = datetime.now(timezone.utc).isoformat()
        conn.execute("DELETE FROM products")
        # El PDF nuevo manda en los precios: se descartan los precios editados a mano.
        # Rubro y familia editados se conservan.
        conn.execute("UPDATE product_overrides SET precio = NULL WHERE precio IS NOT NULL")
        conn.execute("DELETE FROM product_overrides WHERE precio IS NULL AND rubro IS NULL AND familia IS NULL")
        conn.executemany(
            "INSERT INTO products (codigo, descripcion, precio, impuestos, rubro, familia, orden, updated_at) "
            "VALUES (:codigo, :descripcion, :precio, :impuestos, :rubro, :familia, :orden, :updated_at)",
            [{**p, "updated_at": now} for p in nuevos],
        )
        conn.execute("INSERT INTO settings (key, value) VALUES ('products_updated_at', ?) "
                     "ON CONFLICT(key) DO UPDATE SET value = excluded.value", (now,))
    resumen["aplicado"] = True
    return resumen


class ProductoPatch(BaseModel):
    oculto: Optional[bool] = None
    destacado: Optional[bool] = None   # publicitado en el inicio


@router.patch("/admin/products/{codigo}")
def configurar_producto(codigo: str, data: ProductoPatch, _admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        if not conn.execute("SELECT 1 FROM products WHERE codigo = ?", (codigo,)).fetchone():
            raise HTTPException(404, "Producto no encontrado")
        if data.oculto is True:
            conn.execute("INSERT OR IGNORE INTO hidden_products (codigo) VALUES (?)", (codigo,))
        elif data.oculto is False:
            conn.execute("DELETE FROM hidden_products WHERE codigo = ?", (codigo,))
        if data.destacado is True:
            conn.execute("INSERT OR IGNORE INTO featured_products (codigo, created_at) VALUES (?, ?)",
                         (codigo, datetime.now(timezone.utc).isoformat()))
        elif data.destacado is False:
            conn.execute("DELETE FROM featured_products WHERE codigo = ?", (codigo,))
    return {"codigo": codigo, **data.model_dump(exclude_none=True)}


def _clave(texto: str) -> str:
    """'Sándwiches  de miga' -> 'SANDWICHES DE MIGA' (como vienen los nombres en el PDF)."""
    t = re.sub(r"\s+", " ", texto).strip().upper()
    return t.translate(str.maketrans("ÁÉÍÓÚÜ", "AEIOUU"))


class AjustesIn(BaseModel):
    # Campo ausente = no tocar. null = volver al valor del PDF.
    precio: Optional[float] = Field(default=None, gt=0, lt=100_000_000)
    rubro: Optional[str] = Field(default=None, max_length=60)
    familia: Optional[str] = Field(default=None, max_length=80)


@router.put("/admin/products/{codigo}/ajustes")
def ajustar_producto(codigo: str, data: AjustesIn, _admin: dict = Depends(require_admin)):
    """Precio, rubro y familia editados a mano. El precio vale hasta el proximo PDF; rubro y familia se mantienen."""
    cambios = data.model_dump(exclude_unset=True)
    with get_conn() as conn:
        pdf = conn.execute("SELECT * FROM products WHERE codigo = ?", (codigo,)).fetchone()
        if not pdf:
            raise HTTPException(404, "Producto no encontrado")
        actual = conn.execute("SELECT * FROM product_overrides WHERE codigo = ?", (codigo,)).fetchone()
        nuevo = {k: (actual[k] if actual else None) for k in ("precio", "rubro", "familia")}
        for k, v in cambios.items():
            if isinstance(v, str):
                v = re.sub(r"\s+", " ", v).strip().upper() or None
                if k == "rubro" and v is None:
                    raise HTTPException(400, "El rubro no puede quedar vacío")
                if v:
                    # Si ya existe (con o sin tildes), se usa el nombre existente: no se duplica
                    existentes = {_clave(r[0]): r[0] for r in conn.execute(
                        f"SELECT DISTINCT {k} FROM v_products WHERE {k} != ''")}  # k: lista cerrada
                    v = existentes.get(_clave(v), v)
            if k == "precio" and v is not None:
                v = round(v, 2)
            iguales = (_clave(v) == _clave(pdf[k])) if isinstance(v, str) else v == pdf[k]
            nuevo[k] = None if iguales else v   # igual al PDF = no es un ajuste
        if all(v is None for v in nuevo.values()):
            conn.execute("DELETE FROM product_overrides WHERE codigo = ?", (codigo,))
        else:
            conn.execute(
                """INSERT INTO product_overrides (codigo, precio, rubro, familia, updated_at) VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(codigo) DO UPDATE SET precio = excluded.precio, rubro = excluded.rubro,
                       familia = excluded.familia, updated_at = excluded.updated_at""",
                (codigo, nuevo["precio"], nuevo["rubro"], nuevo["familia"], datetime.now(timezone.utc).isoformat()),
            )
        row = conn.execute("SELECT * FROM v_products WHERE codigo = ?", (codigo,)).fetchone()
    return {"codigo": codigo, "precio": row["precio"], "rubro": row["rubro"],
            "familia": nombre_lindo(row["familia"]) if row["familia"] else "", "editado": bool(row["editado"])}


@router.delete("/admin/products/{codigo}/ajustes")
def quitar_ajustes(codigo: str, _admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        conn.execute("DELETE FROM product_overrides WHERE codigo = ?", (codigo,))
    return {"ok": True}


# ---------------------------------------------------------------------
# Etiquetas: ABM y asignacion a productos
# ---------------------------------------------------------------------

Tipo = Literal["suave", "promo"]


class EtiquetaIn(BaseModel):
    tipo: Tipo
    texto: str = Field(min_length=1, max_length=24)


class EtiquetaPatch(BaseModel):
    texto: str = Field(min_length=1, max_length=24)


def _texto(t: str) -> str:
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        raise HTTPException(400, "La etiqueta no puede quedar vacía")
    return t


@router.get("/admin/labels")
def listar_etiquetas(_admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT l.*, (SELECT COUNT(*) FROM product_tags t
                            WHERE t.suave_id = l.id OR t.promo_id = l.id) AS uso
               FROM labels l ORDER BY l.tipo, l.texto COLLATE NOCASE"""
        ).fetchall()
    return [{"id": r["id"], "tipo": r["tipo"], "texto": r["texto"], "uso": r["uso"]} for r in rows]


@router.post("/admin/labels", status_code=201)
def crear_etiqueta(data: EtiquetaIn, _admin: dict = Depends(require_admin)):
    texto = _texto(data.texto)
    with get_conn() as conn:
        if conn.execute("SELECT 1 FROM labels WHERE tipo = ? AND lower(texto) = lower(?)", (data.tipo, texto)).fetchone():
            raise HTTPException(409, "Ya existe una etiqueta con ese texto")
        cur = conn.execute("INSERT INTO labels (tipo, texto, created_at) VALUES (?, ?, ?)",
                           (data.tipo, texto, datetime.now(timezone.utc).isoformat()))
    return {"id": cur.lastrowid, "tipo": data.tipo, "texto": texto, "uso": 0}


@router.patch("/admin/labels/{label_id}")
def renombrar_etiqueta(label_id: int, data: EtiquetaPatch, _admin: dict = Depends(require_admin)):
    texto = _texto(data.texto)
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM labels WHERE id = ?", (label_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Etiqueta no encontrada")
        if conn.execute("SELECT 1 FROM labels WHERE tipo = ? AND lower(texto) = lower(?) AND id != ?",
                        (row["tipo"], texto, label_id)).fetchone():
            raise HTTPException(409, "Ya existe una etiqueta con ese texto")
        conn.execute("UPDATE labels SET texto = ? WHERE id = ?", (texto, label_id))
    return {"id": label_id, "tipo": row["tipo"], "texto": texto}


@router.delete("/admin/labels/{label_id}")
def borrar_etiqueta(label_id: int, _admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM labels WHERE id = ?", (label_id,))  # SET NULL en product_tags
        if cur.rowcount == 0:
            raise HTTPException(404, "Etiqueta no encontrada")
        conn.execute("DELETE FROM product_tags WHERE suave_id IS NULL AND promo_id IS NULL")
    return {"ok": True}


class EtiquetasProducto(BaseModel):
    suave_id: Optional[int] = None   # null = sin etiqueta de ese tipo
    promo_id: Optional[int] = None


@router.put("/admin/products/{codigo}/etiquetas")
def poner_etiquetas(codigo: str, data: EtiquetasProducto, _admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        if not conn.execute("SELECT 1 FROM products WHERE codigo = ?", (codigo,)).fetchone():
            raise HTTPException(404, "Producto no encontrado")
        for campo, tipo in (("suave_id", "suave"), ("promo_id", "promo")):
            lid = getattr(data, campo)
            if lid is not None and not conn.execute(
                    "SELECT 1 FROM labels WHERE id = ? AND tipo = ?", (lid, tipo)).fetchone():
                raise HTTPException(400, f"La etiqueta elegida no es de tipo «{tipo}» o ya no existe")
        if data.suave_id is None and data.promo_id is None:
            conn.execute("DELETE FROM product_tags WHERE codigo = ?", (codigo,))
        else:
            conn.execute(
                """INSERT INTO product_tags (codigo, suave_id, promo_id) VALUES (?, ?, ?)
                   ON CONFLICT(codigo) DO UPDATE SET suave_id = excluded.suave_id, promo_id = excluded.promo_id""",
                (codigo, data.suave_id, data.promo_id),
            )
    return {"codigo": codigo, "suave_id": data.suave_id, "promo_id": data.promo_id}


class RubroPatch(BaseModel):
    pedido: bool


@router.patch("/admin/rubros/{rubro}")
def configurar_rubro(rubro: str, data: RubroPatch, _admin: dict = Depends(require_admin)):
    with get_conn() as conn:
        if not conn.execute("SELECT 1 FROM v_products WHERE rubro = ?", (rubro,)).fetchone():
            raise HTTPException(404, "Rubro inexistente")
        conn.execute("INSERT INTO category_settings (rubro, pedido) VALUES (?, ?) "
                     "ON CONFLICT(rubro) DO UPDATE SET pedido = excluded.pedido", (rubro, int(data.pedido)))
    return {"id": rubro, "pedido": data.pedido}


# ---------------------------------------------------------------------
# Precios del lado del servidor (los pedidos no confian en el navegador)
# ---------------------------------------------------------------------

def precios_reales(conn, items: list[dict], solo_pedibles: bool = False) -> tuple[list[dict], float]:
    """Reemplaza descripcion/precio de cada item por los del catalogo y recalcula el total."""
    no_pedibles = set()
    if solo_pedibles:
        no_pedibles = {r["rubro"] for r in conn.execute("SELECT rubro FROM category_settings WHERE pedido = 0")}
    salida, total = [], 0.0
    for it in items:
        row = conn.execute(
            """SELECT p.* FROM v_products p LEFT JOIN hidden_products h ON h.codigo = p.codigo
               WHERE p.codigo = ? AND (h.codigo IS NULL OR ?)""",
            (it["codigo"], 0 if solo_pedibles else 1),
        ).fetchone()
        if not row or row["rubro"] in no_pedibles:
            raise HTTPException(400, f"«{it.get('descripcion') or it['codigo']}» ya no está disponible. "
                                     "Sacalo del pedido y volvé a intentar.")
        cant = int(it["cantidad"])
        if cant < 1 or cant > 999:
            raise HTTPException(400, "Cantidad inválida")
        sub = round(row["precio"] * cant, 2)
        salida.append({"codigo": row["codigo"], "descripcion": row["descripcion"],
                       "precio": row["precio"], "cantidad": cant, "subtotal": sub})
        total += sub
    if not salida:
        raise HTTPException(400, "El pedido está vacío")
    return salida, round(total, 2)
