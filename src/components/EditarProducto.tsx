import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ImageOff, RotateCcw } from 'lucide-react';
import { api, CatalogoAdmin, Etiqueta, ProductoAdmin } from '../lib/api';
import { formatPrice } from '../utils/formatters';
import { EtiquetasFila, ProductImage, Sheet } from './ui';

const NUEVO = '__nuevo__';
// Nombre lindo de un rubro: el del listado si existe, si no el texto tal cual
const nombreDe = (id: string, rubros: CatalogoAdmin['rubros']) =>
  rubros.find((r) => r.id === id)?.nombre ?? id.charAt(0) + id.slice(1).toLowerCase();

// Editor de precio, rubro y familia. Lo editado gana sobre el PDF y se mantiene en cada importacion.
const EditarProducto: React.FC<{
  producto: ProductoAdmin | null;
  catalogo: CatalogoAdmin;
  etiquetas: Etiqueta[];
  onClose: () => void;
  onGuardado: (msg: string) => void;
  onFoto: (msg: string) => void;   // la foto se guarda al toque: recargar sin cerrar
}> = ({ producto: p, catalogo, etiquetas, onClose, onGuardado, onFoto }) => {
  const fotoInput = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [precio, setPrecio] = useState('');
  const [rubro, setRubro] = useState('');
  const [rubroNuevo, setRubroNuevo] = useState('');
  const [familia, setFamilia] = useState('');
  const [suaveId, setSuaveId] = useState('');
  const [promoId, setPromoId] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!p) return;
    setPrecio(String(p.precio));
    setRubro(p.rubro);
    setRubroNuevo('');
    setFamilia(p.familia);
    setFoto(p.imagen);
    setSuaveId(p.etiqueta_ids.suave ? String(p.etiqueta_ids.suave) : '');
    setPromoId(p.etiqueta_ids.promo ? String(p.etiqueta_ids.promo) : '');
    setError('');
  }, [p]);

  const rubroFinal = rubro === NUEVO ? rubroNuevo.trim() : rubro;

  // Familias que ya existen en el rubro elegido, como sugerencias
  const familias = useMemo(() => {
    const s = new Set(catalogo.productos.filter((x) => x.rubro === rubroFinal && x.familia).map((x) => x.familia));
    return [...s].sort();
  }, [catalogo.productos, rubroFinal]);

  if (!p) return null;

  const guardar = async () => {
    const n = Number(precio.replace(',', '.'));
    if (!n || n <= 0) return setError('Ingresá un precio mayor a cero.');
    if (!rubroFinal) return setError('Elegí un rubro o escribí uno nuevo.');
    setGuardando(true);
    setError('');
    try {
      await api.ajustarProducto(p.codigo, { precio: n, rubro: rubroFinal, familia: familia.trim() || null });
      await api.ponerEtiquetas(p.codigo, { suave_id: suaveId ? Number(suaveId) : null, promo_id: promoId ? Number(promoId) : null });
      onGuardado('Producto actualizado');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const subirFoto = async (f: File | undefined) => {
    if (fotoInput.current) fotoInput.current.value = '';
    if (!f) return;
    setSubiendo(true);
    setError('');
    try {
      const r = await api.subirImagen(p.codigo, f);
      setFoto(r.url);
      onFoto('Foto guardada');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubiendo(false);
    }
  };

  const quitarFoto = async () => {
    if (!window.confirm('¿Quitar la foto de este producto?')) return;
    setSubiendo(true);
    try {
      await api.borrarImagen(p.codigo);
      setFoto(null);
      onFoto('Foto quitada');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubiendo(false);
    }
  };

  const volverAlPdf = async () => {
    if (!window.confirm('¿Volver al precio, rubro y familia que vienen en el PDF?')) return;
    setGuardando(true);
    try {
      await api.quitarAjustes(p.codigo);
      onGuardado('Se restauraron los valores del PDF');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const Original: React.FC<{ distinto: boolean; children: React.ReactNode }> = ({ distinto, children }) =>
    distinto ? <span className="text-xs text-muted font-semibold">En el PDF: {children}</span> : null;

  return (
    <Sheet open={!!p} onClose={() => !guardando && onClose()} title="Editar producto">
      <div className="flex flex-col gap-4">
        <div className="flex gap-3.5 items-start">
          <ProductImage src={foto} alt={p.descripcion} tinte={p.rubro} className="w-[132px] aspect-[4/3] rounded-2xl flex-none">

            {subiendo && (
              <span className="absolute inset-0 bg-white/70 flex items-center justify-center">
                <span className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              </span>
            )}
          </ProductImage>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold leading-tight">{p.descripcion}</div>
            <div className="text-xs text-muted mt-0.5">Cód. {p.codigo}</div>
            <input ref={fotoInput} type="file" accept="image/*" hidden onChange={(e) => subirFoto(e.target.files?.[0])} />
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              <button type="button" onClick={() => fotoInput.current?.click()} disabled={subiendo}
                      className="h-9 px-3 rounded-xl bg-tint text-primary text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
                <Camera size={15} /> {foto ? 'Cambiar foto' : 'Subir foto'}
              </button>
              {foto && (
                <button type="button" onClick={quitarFoto} disabled={subiendo}
                        className="h-9 px-3 rounded-xl bg-field text-muted text-xs font-bold flex items-center gap-1.5 hover:text-danger disabled:opacity-60">
                  <ImageOff size={15} /> Quitar
                </button>
              )}
            </div>
          </div>
        </div>

        <EtiquetasFila
          suave={etiquetas.find((e) => String(e.id) === suaveId)?.texto ?? null}
          promo={etiquetas.find((e) => String(e.id) === promoId)?.texto ?? null}
          className="-mt-2 max-w-[300px]"
        />

        <label className="etiqueta">
          Precio
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-muted">$</span>
            <input type="number" inputMode="decimal" min="0" step="0.01" value={precio}
                   onChange={(e) => setPrecio(e.target.value)} className="campo-borde pl-8" />
          </div>
          <Original distinto={Number(precio) !== p.precio_pdf}>{formatPrice(p.precio_pdf)}</Original>
        </label>

        <label className="etiqueta">
          Rubro
          <select value={rubro} onChange={(e) => setRubro(e.target.value)} className="campo-borde">
            {catalogo.rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
            {!catalogo.rubros.some((r) => r.id === p.rubro_pdf) && (
              <option value={p.rubro_pdf}>{nombreDe(p.rubro_pdf, catalogo.rubros)}</option>
            )}
            <option value={NUEVO}>+ Nuevo rubro…</option>
          </select>
          {rubro === NUEVO && (
            <input value={rubroNuevo} onChange={(e) => setRubroNuevo(e.target.value)} maxLength={60}
                   placeholder="Ej.: Promos del día" className="campo-borde" autoFocus />
          )}
          <Original distinto={rubroFinal !== p.rubro_pdf}>{nombreDe(p.rubro_pdf, catalogo.rubros)}</Original>
        </label>

        <label className="etiqueta">
          Familia <span className="font-medium text-muted -mt-1.5">Agrupa los productos dentro del rubro</span>
          <input list="familias-sugeridas" value={familia} onChange={(e) => setFamilia(e.target.value)} maxLength={80}
                 placeholder="Ej.: Combos" className="campo-borde" />
          <datalist id="familias-sugeridas">
            {familias.map((f) => <option key={f} value={f} />)}
          </datalist>
          <Original distinto={familia.trim().toLowerCase() !== p.familia_pdf.toLowerCase()}>{p.familia_pdf || '(sin familia)'}</Original>
        </label>

        <div className="flex flex-col gap-3 pt-1 border-t border-line-soft">
          <div className="pt-3 text-[13px] font-bold text-ink-3">Etiquetas sobre la foto <span className="font-medium text-muted">(opcionales)</span></div>

          {(['suave', 'promo'] as const).map((tipo) => (
            <label key={tipo} className="etiqueta">
              {tipo === 'suave' ? 'Etiqueta suave' : 'Etiqueta promo'}
              <select value={tipo === 'suave' ? suaveId : promoId}
                      onChange={(e) => (tipo === 'suave' ? setSuaveId : setPromoId)(e.target.value)}
                      className="campo-borde">
                <option value="">Ninguna</option>
                {etiquetas.filter((e) => e.tipo === tipo).map((e) => <option key={e.id} value={e.id}>{e.texto}</option>)}
              </select>
            </label>
          ))}
          <span className="text-xs text-muted">Las etiquetas se crean y renombran en Productos → Etiquetas. Se mantienen aunque subas un PDF nuevo.</span>
        </div>

        {error && <div className="px-3.5 py-3 rounded-[14px] bg-danger-bg text-danger text-sm font-semibold">{error}</div>}

        <p className="m-0 text-xs text-muted">
          Los pedidos se cobran con el precio editado <b>hasta que subas un PDF nuevo</b>, que vuelve a poner
          el precio del sistema. El rubro y la familia que cambies se mantienen.
        </p>

        <div className="flex gap-2">
          <button onClick={onClose} disabled={guardando} className="flex-1 h-12 rounded-[14px] bg-tint text-primary font-bold">
            Cancelar
          </button>
          <button onClick={guardar} disabled={guardando}
                  className="flex-[1.4] h-12 rounded-[14px] bg-primary text-white font-bold disabled:opacity-60">
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
        {p.editado && (
          <button onClick={volverAlPdf} disabled={guardando}
                  className="h-11 rounded-[14px] text-sm font-bold text-danger flex items-center justify-center gap-2 hover:bg-danger-bg">
            <RotateCcw size={16} /> Volver a los valores del PDF
          </button>
        )}
      </div>
    </Sheet>
  );
};

export default EditarProducto;
