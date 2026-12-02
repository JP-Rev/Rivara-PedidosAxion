import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { api, CatalogoAdmin, ProductoAdmin } from '../lib/api';
import { formatPrice } from '../utils/formatters';
import { Sheet } from './ui';

const NUEVO = '__nuevo__';

// Nombre lindo de un rubro: el del listado si existe, si no el texto tal cual
const nombreDe = (id: string, rubros: CatalogoAdmin['rubros']) =>
  rubros.find((r) => r.id === id)?.nombre ?? id.charAt(0) + id.slice(1).toLowerCase();

// Editor de precio, rubro y familia. Lo editado gana sobre el PDF y se mantiene en cada importacion.
const EditarProducto: React.FC<{
  producto: ProductoAdmin | null;
  catalogo: CatalogoAdmin;
  onClose: () => void;
  onGuardado: (msg: string) => void;
}> = ({ producto: p, catalogo, onClose, onGuardado }) => {
  const [precio, setPrecio] = useState('');
  const [rubro, setRubro] = useState('');
  const [rubroNuevo, setRubroNuevo] = useState('');
  const [familia, setFamilia] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!p) return;
    setPrecio(String(p.precio));
    setRubro(p.rubro);
    setRubroNuevo('');
    setFamilia(p.familia);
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
      onGuardado('Producto actualizado');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGuardando(false);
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
        <div>
          <div className="font-extrabold leading-tight">{p.descripcion}</div>
          <div className="text-xs text-muted mt-0.5">Cód. {p.codigo}</div>
        </div>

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
