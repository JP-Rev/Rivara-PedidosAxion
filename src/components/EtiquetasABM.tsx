import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api, Etiqueta } from '../lib/api';
import { plural } from '../utils/formatters';
import { EtiquetaPromo, EtiquetaSuave } from './ui';

type Tipo = Etiqueta['tipo'];

const TIPOS: { tipo: Tipo; titulo: string; ayuda: string; ejemplo: string }[] = [
  { tipo: 'suave', titulo: 'Suaves', ayuda: 'Para destacar: «Más vendido», «Nuevo»…', ejemplo: 'Ej.: Recomendado' },
  { tipo: 'promo', titulo: 'Promo', ayuda: 'Para ofertas: «2x1», «Black Friday»…', ejemplo: 'Ej.: Black Friday' },
];

const Muestra: React.FC<{ tipo: Tipo; texto: string }> = ({ tipo, texto }) =>
  tipo === 'suave' ? <EtiquetaSuave texto={texto} /> : <EtiquetaPromo texto={texto} />;

// ABM de etiquetas: alta, renombrar y baja. Renombrar cambia el texto en todos los productos que la usan.
const EtiquetasABM: React.FC<{
  etiquetas: Etiqueta[];
  onCambio: () => void;             // recargar listado de etiquetas y catalogo
  avisar: (msg: string) => void;
}> = ({ etiquetas, onCambio, avisar }) => {
  const [nueva, setNueva] = useState<Record<Tipo, string>>({ suave: '', promo: '' });
  const [editando, setEditando] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setOcupado(true);
    try {
      await fn();
      avisar(ok);
      onCambio();
      return true;
    } catch (e: any) {
      avisar(e.message);
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const crear = async (tipo: Tipo) => {
    const t = nueva[tipo].trim();
    if (!t) return;
    if (await run(() => api.crearEtiqueta(tipo, t), 'Etiqueta creada')) setNueva((n) => ({ ...n, [tipo]: '' }));
  };

  const guardar = async (e: Etiqueta) => {
    if (!texto.trim() || texto.trim() === e.texto) return setEditando(null);
    if (await run(() => api.renombrarEtiqueta(e.id, texto.trim()), 'Etiqueta actualizada')) setEditando(null);
  };

  const borrar = (e: Etiqueta) => {
    const msg = e.uso
      ? `¿Borrar «${e.texto}»? Se va a quitar de ${plural(e.uso, 'producto', 'productos')}.`
      : `¿Borrar «${e.texto}»?`;
    if (window.confirm(msg)) run(() => api.borrarEtiqueta(e.id), 'Etiqueta borrada');
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {TIPOS.map(({ tipo, titulo, ayuda, ejemplo }) => {
        const lista = etiquetas.filter((e) => e.tipo === tipo);
        return (
          <div key={tipo}>
            <div className="font-extrabold">{titulo}</div>
            <div className="text-xs text-muted mb-2">{ayuda}</div>
            <div className="divide-y divide-line-soft">
              {lista.length === 0 && <div className="py-3 text-sm text-muted">Todavía no hay. Creá la primera abajo.</div>}
              {lista.map((e) => (
                <div key={e.id} className="flex items-center gap-2 py-2 min-h-[52px]">
                  {editando === e.id ? (
                    <>
                      <input value={texto} onChange={(ev) => setTexto(ev.target.value)} maxLength={24} autoFocus
                             onKeyDown={(ev) => { if (ev.key === 'Enter') guardar(e); if (ev.key === 'Escape') setEditando(null); }}
                             className="flex-1 min-w-0 h-10 px-3 rounded-xl border-[1.5px] border-line bg-white text-sm font-semibold" />
                      <button onClick={() => guardar(e)} disabled={ocupado} aria-label="Guardar"
                              className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center"><Check size={18} /></button>
                      <button onClick={() => setEditando(null)} aria-label="Cancelar"
                              className="w-10 h-10 rounded-xl bg-field text-muted flex items-center justify-center"><X size={18} /></button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 min-w-0"><Muestra tipo={tipo} texto={e.texto} /></span>
                      <span className="text-xs text-muted whitespace-nowrap">{e.uso ? plural(e.uso, 'producto', 'productos') : 'sin uso'}</span>
                      <button onClick={() => { setEditando(e.id); setTexto(e.texto); }} aria-label={`Renombrar ${e.texto}`}
                              className="w-10 h-10 rounded-xl bg-field text-muted hover:text-primary flex items-center justify-center"><Pencil size={16} /></button>
                      <button onClick={() => borrar(e)} disabled={ocupado} aria-label={`Borrar ${e.texto}`}
                              className="w-10 h-10 rounded-xl bg-field text-muted hover:text-danger flex items-center justify-center"><Trash2 size={16} /></button>
                    </>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-2">
              <input value={nueva[tipo]} onChange={(e) => setNueva((n) => ({ ...n, [tipo]: e.target.value }))}
                     onKeyDown={(e) => e.key === 'Enter' && crear(tipo)} maxLength={24} placeholder={ejemplo}
                     aria-label={`Nueva etiqueta ${titulo.toLowerCase()}`}
                     className="flex-1 min-w-0 h-11 px-3 rounded-xl border-[1.5px] border-line bg-white text-sm" />
              <button onClick={() => crear(tipo)} disabled={ocupado || !nueva[tipo].trim()}
                      className="h-11 px-3.5 rounded-xl bg-primary text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-50">
                <Plus size={16} /> Agregar
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default EtiquetasABM;
