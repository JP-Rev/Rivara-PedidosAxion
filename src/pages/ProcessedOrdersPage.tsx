import React, { useMemo, useState } from 'react';
import { Check, Printer } from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { formatPrice, hhmm, localIso, plural } from '../utils/formatters';
import { imprimirTicket } from '../utils/ticket';
import { EmptyState, PageTitle, Segmented } from '../components/ui';

type Modo = 'hoy' | 'fecha' | 'todas';

const ProcessedOrdersPage: React.FC = () => {
  const { processedOrders } = useOrder();
  const [abierta, setAbierta] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>('hoy');
  const [fecha, setFecha] = useState(localIso(new Date()));

  const hoy = localIso(new Date());
  const lista = useMemo(() => processedOrders.filter((o) => {
    if (modo === 'todas') return true;
    const d = localIso(o.processedAt ?? o.timestamp);
    return d === (modo === 'hoy' ? hoy : fecha);
  }), [processedOrders, modo, fecha, hoy]);
  const total = lista.reduce((s, o) => s + o.total, 0);

  return (
    <div className="max-w-[760px] mx-auto px-4 pt-1">
      <PageTitle title="Procesadas" sub={`${plural(lista.length, 'orden', 'órdenes')} · ${formatPrice(total)} en total`} />
      <div className="flex flex-wrap gap-2.5 items-center py-4">
        <Segmented<Modo> value={modo} onChange={setModo} options={[['hoy', 'Hoy'], ['fecha', 'Fecha'], ['todas', 'Todas']]} />
        {modo === 'fecha' && (
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha"
                 className="h-[46px] px-3 rounded-[14px] border-[1.5px] border-line bg-white text-base" />
        )}
      </div>

      {lista.length === 0 ? (
        <EmptyState title="Todavía no hay órdenes procesadas" text="Cuando proceses una orden en Órdenes, aparece acá." />
      ) : (
        <div className="flex flex-col gap-2.5">
          {lista.map((o) => {
            const ex = abierta === o.id;
            return (
              <div key={o.id} className="bg-white rounded-[20px] shadow-soft overflow-hidden">
                <button onClick={() => setAbierta(ex ? null : o.id)} aria-expanded={ex}
                        className="w-full flex gap-3 items-center px-4 py-3.5 text-left text-ink">
                  <div className="w-11 h-11 rounded-[14px] bg-tint text-primary flex items-center justify-center flex-none">
                    <Check size={20} strokeWidth={2.5} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-extrabold truncate">{o.customerName}</div>
                    <div className="text-[13px] text-muted mt-0.5 font-medium">
                      {modo !== 'hoy' && `${(o.processedAt ?? o.timestamp).toLocaleDateString('es-AR')} `}
                      {hhmm(o.timestamp)} → {o.processedAt ? hhmm(o.processedAt) : '—'} · {o.paymentMethod}
                    </div>
                  </div>
                  <div className="text-base font-extrabold text-primary">{formatPrice(o.total)}</div>
                </button>
                {ex && (
                  <div className="mx-3 mb-3 px-3 py-1 bg-cream rounded-[14px]">
                    {o.items.map((it) => (
                      <div key={it.codigo} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2.5 py-2 border-b border-line-soft text-sm">
                        <span className="font-extrabold text-accent">{it.cantidad}×</span>
                        <span className="font-semibold">{it.descripcion} <span className="text-xs text-muted">· {it.codigo}</span></span>
                        <span className="font-bold">{formatPrice(it.precio * it.cantidad)}</span>
                      </div>
                    ))}
                    <button onClick={() => imprimirTicket(o)} className="my-2.5 h-10 px-3 rounded-xl bg-tint text-primary text-sm font-bold flex items-center gap-2">
                      <Printer size={16} /> Reimprimir ticket
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProcessedOrdersPage;
