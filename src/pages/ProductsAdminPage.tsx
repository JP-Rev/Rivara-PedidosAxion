import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Eye, EyeOff, FileUp, ImageOff, Pencil, Star } from 'lucide-react';
import { api, CatalogoAdmin, Etiqueta, ProductoAdmin, ResumenImportacion } from '../lib/api';
import { useProducts } from '../context/ProductContext';
import { useToast } from '../context/ToastContext';
import { formatPrice, normalizar, plural } from '../utils/formatters';
import { EmptyState, EtiquetaPromo, EtiquetaSuave, PageTitle, ProductImage, SearchBox, Sheet, Toggle } from '../components/ui';
import EditarProducto from '../components/EditarProducto';
import EtiquetasABM from '../components/EtiquetasABM';

type Filtro = 'todos' | 'destacados' | 'editados' | 'sin-foto' | 'ocultos';
const POR_PAGINA = 60;

const Card: React.FC<{ title: string; children: React.ReactNode; right?: React.ReactNode }> = ({ title, children, right }) => (
  <section className="bg-white rounded-[20px] shadow-soft p-4 mb-4">
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="m-0 text-lg font-extrabold">{title}</h2>
      {right}
    </div>
    {children}
  </section>
);

const Num: React.FC<{ n: number; label: string; color?: string }> = ({ n, label, color = 'text-ink' }) => (
  <div className="flex-1 min-w-[70px] p-3 rounded-2xl bg-field text-center">
    <div className={`text-2xl font-extrabold ${color}`}>{n}</div>
    <div className="text-xs font-bold text-muted">{label}</div>
  </div>
);

const ProductsAdminPage: React.FC = () => {
  const toast = useToast();
  const { refreshProducts } = useProducts();
  const [data, setData] = useState<CatalogoAdmin | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [rubro, setRubro] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);

  // importacion
  const pdfInput = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resumen, setResumen] = useState<ResumenImportacion | null>(null);
  const [importando, setImportando] = useState(false);

  // foto
  const fotoInput = useRef<HTMLInputElement>(null);
  const [fotoPara, setFotoPara] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState<string | null>(null);

  // edicion de precio / rubro / familia
  const [editando, setEditando] = useState<ProductoAdmin | null>(null);
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([]);

  const cargar = useCallback(async () => {
    try {
      const [c, e] = await Promise.all([api.catalogoAdmin(), api.etiquetas()]);
      setData(c);
      setEtiquetas(e);
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const actualizarProducto = (codigo: string, cambios: Partial<ProductoAdmin>) =>
    setData((d) => d && { ...d, productos: d.productos.map((p) => (p.codigo === codigo ? { ...p, ...cambios } : p)) });

  // ---------- PDF ----------
  const elegirPdf = async (f: File | undefined) => {
    if (!f) return;
    setArchivo(f);
    setImportando(true);
    try {
      setResumen(await api.subirListado(f, false));
    } catch (e: any) {
      toast(e.message);
      setArchivo(null);
    } finally {
      setImportando(false);
      if (pdfInput.current) pdfInput.current.value = '';
    }
  };

  const confirmarPdf = async () => {
    if (!archivo) return;
    setImportando(true);
    try {
      const r = await api.subirListado(archivo, true);
      toast(`Lista actualizada: ${plural(r.total, 'producto', 'productos')}`);
      setResumen(null);
      setArchivo(null);
      await Promise.all([cargar(), refreshProducts()]);
    } catch (e: any) {
      toast(e.message);
    } finally {
      setImportando(false);
    }
  };

  // ---------- acciones por producto ----------
  const configurar = async (p: ProductoAdmin, cambios: { oculto?: boolean; destacado?: boolean }) => {
    actualizarProducto(p.codigo, cambios);
    try {
      await api.configurarProducto(p.codigo, cambios);
      refreshProducts();
      if (cambios.destacado !== undefined) toast(cambios.destacado ? 'Destacado en el inicio' : 'Quitado del inicio');
      if (cambios.oculto !== undefined) toast(cambios.oculto ? 'Producto oculto para los clientes' : 'Producto visible otra vez');
    } catch (e: any) {
      actualizarProducto(p.codigo, { oculto: p.oculto, destacado: p.destacado });
      toast(e.message);
    }
  };

  const elegirFoto = (codigo: string) => {
    setFotoPara(codigo);
    fotoInput.current?.click();
  };

  const subirFoto = async (f: File | undefined) => {
    const codigo = fotoPara;
    if (fotoInput.current) fotoInput.current.value = '';
    if (!f || !codigo) return;
    setSubiendo(codigo);
    try {
      const r = await api.subirImagen(codigo, f);
      actualizarProducto(codigo, { imagen: r.url });
      refreshProducts();
      toast('Foto guardada');
    } catch (e: any) {
      toast(e.message);
    } finally {
      setSubiendo(null);
    }
  };

  const borrarFoto = async (p: ProductoAdmin) => {
    if (!window.confirm(`¿Quitar la foto de «${p.descripcion}»?`)) return;
    try {
      await api.borrarImagen(p.codigo);
      actualizarProducto(p.codigo, { imagen: null });
      refreshProducts();
    } catch (e: any) {
      toast(e.message);
    }
  };

  const rubroOn = async (id: string, pedido: boolean) => {
    setData((d) => d && { ...d, rubros: d.rubros.map((r) => (r.id === id ? { ...r, pedido } : r)) });
    try {
      await api.configurarRubro(id, pedido);
      refreshProducts();
    } catch (e: any) {
      toast(e.message);
      cargar();
    }
  };

  // ---------- filtros ----------
  const lista = useMemo(() => {
    if (!data) return [];
    const n = normalizar(q.trim());
    return data.productos.filter((p) =>
      (!rubro || p.rubro === rubro) &&
      (filtro === 'todos' || (filtro === 'destacados' && p.destacado) || (filtro === 'editados' && p.editado) || (filtro === 'sin-foto' && !p.imagen) ||
        (filtro === 'ocultos' && p.oculto)) &&
      (!n || normalizar(p.descripcion).includes(n) || p.codigo.toLowerCase().includes(n)));
  }, [data, q, filtro, rubro]);

  useEffect(() => setLimite(POR_PAGINA), [q, filtro, rubro]);

  const nombreRubro = (id: string) => data?.rubros.find((r) => r.id === id)?.nombre ?? id;
  const destacados = data?.productos.filter((p) => p.destacado).length ?? 0;

  return (
    <div className="max-w-[860px] mx-auto px-4 pt-1">
      <PageTitle title="Productos" sub={data ? `${plural(data.productos.length, 'producto', 'productos')} · ${destacados} destacados en el inicio` : 'Cargando…'} />
      {error && <div className="mt-4 p-3.5 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">{error}</div>}

      <input ref={pdfInput} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => elegirPdf(e.target.files?.[0])} />
      <input ref={fotoInput} type="file" accept="image/*" hidden onChange={(e) => subirFoto(e.target.files?.[0])} />

      <div className="mt-5" />
      <Card
        title="Lista de precios"
        right={
          <button onClick={() => pdfInput.current?.click()} disabled={importando}
                  className="h-11 px-4 rounded-[14px] bg-primary text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60">
            <FileUp size={18} /> {importando && !resumen ? 'Leyendo…' : 'Subir PDF'}
          </button>
        }
      >
        <p className="m-0 text-sm text-muted leading-relaxed">
          Subí el <b className="text-ink">«Listado de precios»</b> exportado del sistema en PDF. De ahí salen los productos,
          los precios, los rubros y las familias. Antes de aplicar vas a ver qué cambia.
          {data?.updated_at && <> Última actualización: <b className="text-ink">{new Date(data.updated_at).toLocaleString('es-AR')}</b>.</>}
        </p>
      </Card>

      {data && data.rubros.length > 0 && (
        <Card title="Rubros que se pueden pedir">
          <div className="divide-y divide-line-soft">
            {data.rubros.map((r) => (
              <div key={r.id} className="flex items-center gap-3 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="font-bold">{r.nombre}</div>
                  <div className="text-xs text-muted">{plural(r.cantidad, 'producto', 'productos')}</div>
                </div>
                <span className="text-xs font-bold text-muted">{r.pedido ? 'Visible' : 'Solo lista de precios'}</span>
                <Toggle checked={r.pedido} onChange={(v) => rubroOn(r.id, v)} label={`${r.nombre} visible en Pedido`} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {data && data.productos.length > 0 && (
        <Card title="Etiquetas">
          <EtiquetasABM etiquetas={etiquetas} avisar={toast} onCambio={() => { cargar(); refreshProducts(); }} />
        </Card>
      )}

      {data && data.productos.length === 0 ? (
        <EmptyState title="Todavía no cargaste productos" text="Subí el PDF del «Listado de precios» con el botón de arriba." />
      ) : data && (
        <Card title="Fotos, destacados y ocultos">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o código" />
          <div className="flex gap-2 overflow-x-auto hide-scrollbar py-3">
            {([['todos', 'Todos'], ['destacados', 'Destacados'], ['editados', 'Editados'], ['sin-foto', 'Sin foto'], ['ocultos', 'Ocultos']] as [Filtro, string][]).map(([k, l]) => (
              <button key={k} onClick={() => setFiltro(k)}
                      className={`flex-none h-9 px-3.5 rounded-full text-sm font-bold ${filtro === k ? 'bg-primary text-white' : 'bg-field text-ink-2'}`}>
                {l}
              </button>
            ))}
            <select value={rubro} onChange={(e) => setRubro(e.target.value)} aria-label="Filtrar por rubro"
                    className="flex-none h-9 px-3 rounded-full bg-field text-sm font-bold text-ink-2 border-0">
              <option value="">Todos los rubros</option>
              {data.rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
            </select>
          </div>

          <div className="text-xs text-muted font-semibold mb-1">{plural(lista.length, 'producto', 'productos')}</div>
          {lista.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted">Ningún producto coincide con el filtro.</div>
          ) : (
            <div className="divide-y divide-line-soft">
              {lista.slice(0, limite).map((p) => (
                <div key={p.codigo} className={`flex items-center gap-3 py-2.5 ${p.oculto ? 'opacity-55' : ''}`}>
                  <button onClick={() => elegirFoto(p.codigo)} aria-label={`Cambiar foto de ${p.descripcion}`}
                          className="relative flex-none group">
                    <ProductImage src={p.imagen} alt={p.descripcion} tinte={p.rubro} className="w-16 h-16 rounded-xl" iconSize={20} />
                    <span className="absolute inset-0 rounded-xl bg-ink/45 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Camera size={18} />
                    </span>
                    {subiendo === p.codigo && (
                      <span className="absolute inset-0 rounded-xl bg-white/70 flex items-center justify-center">
                        <span className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                      </span>
                    )}
                  </button>
                  <button onClick={() => setEditando(p)} aria-label={`Editar ${p.descripcion}`}
                          className="flex-1 min-w-0 text-left rounded-xl -my-1 py-1 px-1 hover:bg-field group">
                    <div className="text-sm font-bold leading-tight line-clamp-2 text-ink">
                      {p.descripcion}
                      <Pencil size={13} className="inline ml-1.5 -mt-0.5 text-muted group-hover:text-primary" />
                    </div>
                    <div className="text-xs text-muted mt-0.5 truncate">
                      Cód. {p.codigo} · {nombreRubro(p.rubro)}{p.familia && ` · ${p.familia}`}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-extrabold text-primary">{formatPrice(p.precio)}</span>
                      {p.precio !== p.precio_pdf && <span className="text-xs text-muted line-through">{formatPrice(p.precio_pdf)}</span>}
                      {p.editado && <span className="px-1.5 py-px rounded-full text-[10px] font-extrabold uppercase bg-accent/10 text-accent">Editado</span>}
                      {p.etiquetas.suave && <EtiquetaSuave texto={p.etiquetas.suave} chica />}
                      {p.etiquetas.promo && <EtiquetaPromo texto={p.etiquetas.promo} chica />}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 flex-none">
                    <button onClick={() => configurar(p, { destacado: !p.destacado })}
                            aria-label={p.destacado ? 'Quitar del inicio' : 'Destacar en el inicio'} aria-pressed={p.destacado}
                            title={p.destacado ? 'Quitar del inicio' : 'Destacar en el inicio'}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center ${p.destacado ? 'bg-accent text-white' : 'bg-field text-muted hover:text-primary'}`}>
                      <Star size={18} fill={p.destacado ? 'currentColor' : 'none'} />
                    </button>
                    <button onClick={() => configurar(p, { oculto: !p.oculto })}
                            aria-label={p.oculto ? 'Mostrar a los clientes' : 'Ocultar a los clientes'} aria-pressed={p.oculto}
                            title={p.oculto ? 'Mostrar a los clientes' : 'Ocultar a los clientes'}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center ${p.oculto ? 'bg-ink text-white' : 'bg-field text-muted hover:text-primary'}`}>
                      {p.oculto ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                    {p.imagen && (
                      <button onClick={() => borrarFoto(p)} aria-label="Quitar foto" title="Quitar foto"
                              className="w-10 h-10 rounded-xl flex items-center justify-center bg-field text-muted hover:text-danger">
                        <ImageOff size={18} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {lista.length > limite && (
            <button onClick={() => setLimite((l) => l + POR_PAGINA)} className="w-full mt-3 h-11 rounded-xl bg-tint text-primary font-bold">
              Ver más ({lista.length - limite} restantes)
            </button>
          )}
        </Card>
      )}

      {data && (
        <EditarProducto
          producto={editando}
          catalogo={data}
          etiquetas={etiquetas}
          onClose={() => setEditando(null)}
          onGuardado={(msg) => { setEditando(null); toast(msg); cargar(); refreshProducts(); }}
          onFoto={(msg) => { toast(msg); cargar(); refreshProducts(); }}
        />
      )}

      <Sheet open={!!resumen} onClose={() => { if (!importando) { setResumen(null); setArchivo(null); } }} title="Revisá antes de aplicar">
        {resumen && (
          <div className="flex flex-col gap-4">
            <p className="m-0 text-sm text-muted">
              <b className="text-ink">{archivo?.name}</b>: {plural(resumen.total, 'producto', 'productos')} en {plural(resumen.por_rubro.length, 'rubro', 'rubros')}.
            </p>
            <div className="flex gap-2 flex-wrap">
              <Num n={resumen.altas} label="Nuevos" color="text-primary" />
              <Num n={resumen.cambios_precio} label="Cambian precio" color="text-accent" />
              <Num n={resumen.bajas} label="Se quitan" color="text-danger" />
            </div>
            {resumen.ejemplos.cambios.length > 0 && (
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-muted mb-1.5">Cambios de precio</div>
                {resumen.ejemplos.cambios.map((c) => (
                  <div key={c.descripcion} className="flex justify-between gap-2 text-sm py-1">
                    <span className="truncate">{c.descripcion}</span>
                    <span className="whitespace-nowrap font-bold">{formatPrice(c.antes)} → <span className="text-primary">{formatPrice(c.ahora)}</span></span>
                  </div>
                ))}
                {resumen.cambios_precio > resumen.ejemplos.cambios.length && <div className="text-xs text-muted">y {resumen.cambios_precio - resumen.ejemplos.cambios.length} más…</div>}
              </div>
            )}
            {resumen.ejemplos.bajas.length > 0 && (
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-muted mb-1.5">Se quitan (no están en el PDF)</div>
                <div className="text-sm text-ink-3">{resumen.ejemplos.bajas.join(' · ')}{resumen.bajas > resumen.ejemplos.bajas.length && ' …'}</div>
              </div>
            )}
            {resumen.precios_editados > 0 && (
              <div className="p-3 rounded-2xl bg-tint text-primary text-sm">
                <b>{plural(resumen.precios_editados, 'precio editado a mano se reemplaza', 'precios editados a mano se reemplazan')}</b> por el del PDF.
              </div>
            )}
            {resumen.omitidos > 0 && (
              <div className="p-3 rounded-2xl bg-danger-bg text-danger text-sm">
                <b>{plural(resumen.omitidos, 'renglón no se pudo leer', 'renglones no se pudieron leer')}</b> y se van a ignorar:
                <div className="mt-1 text-xs">{resumen.ejemplos.omitidos.join(' · ')}</div>
              </div>
            )}
            <div className="text-xs text-muted">
              Las fotos, los destacados y los productos ocultos se conservan.
              {resumen.editados > 0 && <> {plural(resumen.editados, 'producto mantiene', 'productos mantienen')} el rubro y la familia que editaste.</>}
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setResumen(null); setArchivo(null); }} disabled={importando}
                      className="flex-1 h-12 rounded-[14px] bg-tint text-primary font-bold">Cancelar</button>
              <button onClick={confirmarPdf} disabled={importando}
                      className="flex-[1.4] h-12 rounded-[14px] bg-primary text-white font-bold disabled:opacity-60">
                {importando ? 'Aplicando…' : 'Aplicar cambios'}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default ProductsAdminPage;
