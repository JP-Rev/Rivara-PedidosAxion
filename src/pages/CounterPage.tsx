import React, { useMemo, useState } from 'react';
import { Minus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Order, OrderItem, useOrder } from '../context/OrderContext';
import { useProducts } from '../context/ProductContext';
import { useToast } from '../context/ToastContext';
import { formatPrice, hhmm, localIso, normalizar, plural } from '../utils/formatters';
import { imprimirTicket } from '../utils/ticket';
import { ActionButton, Chevron, EmptyState, PageTitle, Segmented } from '../components/ui';

type Modo = 'hoy' | 'fecha' | 'todas';

// Mostrador: ordenes pendientes y autorizadas. Se actualizan solas cada 5 s (OrderContext).
const CounterPage: React.FC = () => {
  const { orders, fetchOrders, authorizeOrder, rejectOrder, markOrderAsProcessed, updateOrderItems } = useOrder();
  const { productos, refreshProducts } = useProducts();
  const toast = useToast();
  const [modo, setModo] = useState<Modo>('hoy');
  const [fecha, setFecha] = useState(localIso(new Date()));
  const [abierta, setAbierta] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [editItems, setEditItems] = useState<OrderItem[]>([]);
  const [buscar, setBuscar] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [refrescando, setRefrescando] = useState(false);

  const hoy = localIso(new Date());
  const lista = useMemo(() => orders
    .filter((o) => o.authorizationStatus !== 'rejected')
    .filter((o) => modo === 'todas' || localIso(o.timestamp) === (modo === 'hoy' ? hoy : fecha))
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()), [orders, modo, fecha, hoy]);

  const resultados = useMemo(() => {
    const n = normalizar(buscar.trim());
    if (!n) return [];
    return productos.filter((p) => normalizar(p.descripcion).includes(n) || p.codigo.toLowerCase().includes(n)).slice(0, 6);
  }, [buscar, productos]);

  const accion = async (id: string, fn: () => Promise<void>, ok?: string) => {
    setOcupado(id);
    try {
      await fn();
      if (ok) toast(ok);
    } catch (e: any) {
      toast(e.message || 'No se pudo completar la acción');
    } finally {
      setOcupado(null);
    }
  };

  const refrescar = async () => {
    setRefrescando(true);
    await Promise.all([fetchOrders(), refreshProducts()]);
    setRefrescando(false);
    toast('Órdenes y productos actualizados');
  };

  const empezarEdicion = (o: Order) => {
    setEditando(o.id);
    setEditItems(o.items.map((i) => ({ ...i })));
    setBuscar('');
  };

  const cambiarCant = (idx: number, cant: number) =>
    setEditItems((its) => its.map((it, i) => (i === idx ? { ...it, cantidad: Math.max(0, cant), subtotal: Math.max(0, cant) * it.precio } : it)));

  const agregar = (codigo: string) => {
    const p = productos.find((x) => x.codigo === codigo);
    if (!p) return;
    setEditItems((its) => {
      const i = its.findIndex((it) => it.codigo === codigo);
      if (i >= 0) return its.map((it, k) => (k === i ? { ...it, cantidad: it.cantidad + 1, subtotal: (it.cantidad + 1) * it.precio } : it));
      return [...its, { codigo: p.codigo, descripcion: p.descripcion, precio: p.precio, cantidad: 1, subtotal: p.precio }];
    });
    setBuscar('');
  };

  const guardar = (o: Order) => accion(o.id, async () => {
    const items = editItems.filter((i) => i.cantidad > 0);
    if (!items.length) throw new Error('El pedido no puede quedar vacío. Si no va, rechazalo.');
    await updateOrderItems(o.id, items);
    setEditando(null);
    setAbierta(o.id);
  }, `Pedido de ${o.customerName} actualizado`);

  const totalEdit = editItems.reduce((s, i) => s + i.precio * i.cantidad, 0);

  return (
    <div className="max-w-[1120px] mx-auto px-4 pt-1">
      <PageTitle
        title="Órdenes"
        sub={`${plural(lista.length, 'orden', 'órdenes')}${modo === 'todas' ? ' · todas las fechas' : modo === 'hoy' ? ' de hoy' : ` · ${fecha.split('-').reverse().join('/')}`}`}
        right={
          <button onClick={refrescar} disabled={refrescando}
                  className="h-11 rounded-[14px] flex items-center gap-2 px-3.5 bg-white shadow-[0_2px_10px_rgba(116,31,72,0.08)] text-primary text-sm font-bold hover:bg-tint">
            <RefreshCw size={16} strokeWidth={2.25} className={refrescando ? 'animate-spin' : ''} />
            {refrescando ? 'Actualizando…' : 'Actualizar'}
          </button>
        }
      />

      <div className="flex flex-wrap gap-2.5 items-center py-4">
        <Segmented<Modo> value={modo} onChange={setModo} options={[['hoy', 'Hoy'], ['fecha', 'Fecha'], ['todas', 'Todas']]} />
        {modo === 'fecha' && (
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha"
                 className="h-[46px] px-3 rounded-[14px] border-[1.5px] border-line bg-white text-base" />
        )}
      </div>

      {lista.length === 0 ? (
        <EmptyState title="No hay órdenes pendientes" text="Las nuevas aparecen acá solas, sin recargar." />
      ) : (
        <div className="flex flex-col gap-2.5 max-w-[760px]">
          {lista.map((o) => {
            const pendiente = o.authorizationStatus === 'pending';
            const isEd = editando === o.id;
            const open = abierta === o.id && !isEd;
            const cant = o.items.reduce((s, i) => s + i.cantidad, 0);
            const busy = ocupado === o.id;
            return (
              <article key={o.id} className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(150,150,154,0.22)] overflow-hidden">
                <button onClick={() => setAbierta(open ? null : o.id)} aria-expanded={open || isEd}
                        className="flex items-center gap-3 w-full text-left px-3.5 py-3 min-h-[72px] text-ink">
                  <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center font-extrabold text-base flex-none ${
                    pendiente ? 'bg-danger-bg text-danger' : 'bg-tint text-primary'}`}>
                    {o.customerName.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base font-extrabold truncate">{o.customerName}</span>
                      <span className={`flex-none px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        pendiente ? 'bg-danger-bg text-danger' : 'bg-primary text-white'}`}>
                        {pendiente ? 'Pendiente' : 'Autorizado'}
                      </span>
                    </div>
                    <div className="text-[13px] text-muted mt-1 font-medium truncate">
                      {modo !== 'hoy' && `${o.timestamp.toLocaleDateString('es-AR')} `}{hhmm(o.timestamp)} · {plural(cant, 'ítem', 'ítems')} · {o.paymentMethod}
                    </div>
                  </div>
                  <div className="flex-none flex items-center gap-2">
                    <span className="text-base font-extrabold text-primary whitespace-nowrap">{formatPrice(o.total)}</span>
                    <Chevron open={open || isEd} />
                  </div>
                </button>

                {open && (
                  <div className="mx-3 px-3 py-1 bg-cream rounded-[14px]">
                    {o.items.map((it) => (
                      <div key={it.codigo} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2.5 items-baseline py-2.5 border-b border-line-soft last:border-0">
                        <span className="text-sm font-extrabold text-accent">{it.cantidad}×</span>
                        <span className="text-sm font-semibold leading-snug">
                          {it.descripcion}
                          <span className="block text-xs text-muted font-semibold">Cód. {it.codigo}</span>
                        </span>
                        <span className="text-sm font-bold whitespace-nowrap">{formatPrice(it.precio * it.cantidad)}</span>
                      </div>
                    ))}
                    {o.observations && (
                      <div className="py-2.5 text-sm leading-snug text-ink-3"><strong className="text-ink">Nota:</strong> {o.observations}</div>
                    )}
                  </div>
                )}

                {isEd && (
                  <div className="mx-3 px-3 pt-2 pb-3 bg-cream rounded-[14px]">
                    <div className="text-xs font-extrabold uppercase tracking-[0.08em] text-accent py-1">Editando pedido</div>
                    {editItems.map((e, idx) => (
                      <div key={e.codigo} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-1.5 items-center py-2 border-b border-line-soft">
                        <div className="min-w-0">
                          <div className="text-sm font-bold leading-tight">{e.descripcion}</div>
                          <div className="text-[13px] text-muted font-semibold">Cód. {e.codigo} · {formatPrice(e.precio * e.cantidad)}</div>
                        </div>
                        <div className="flex items-center bg-white rounded-xl">
                          <button onClick={() => cambiarCant(idx, e.cantidad - 1)} aria-label="Menos" className="w-10 h-10 rounded-xl text-primary flex items-center justify-center"><Minus size={16} strokeWidth={2.5} /></button>
                          <span className="min-w-[22px] text-center font-extrabold text-primary">{e.cantidad}</span>
                          <button onClick={() => cambiarCant(idx, e.cantidad + 1)} aria-label="Más" className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center"><Plus size={16} strokeWidth={2.5} /></button>
                        </div>
                        <button onClick={() => setEditItems((its) => its.filter((_, i) => i !== idx))} aria-label="Eliminar"
                                className="w-10 h-10 rounded-xl text-danger flex items-center justify-center hover:bg-danger-bg">
                          <Trash2 size={18} />
                        </button>
                      </div>
                    ))}
                    <div className="mt-2.5">
                      <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="+ Agregar producto (nombre o código)…"
                             className="w-full h-[46px] px-3.5 rounded-xl border-[1.5px] border-line bg-white text-base" />
                      <div className="flex flex-col gap-1 mt-1">
                        {resultados.map((p) => (
                          <button key={p.codigo} onClick={() => agregar(p.codigo)}
                                  className="w-full flex justify-between gap-2.5 text-left px-3 py-2.5 bg-white rounded-[10px] text-sm hover:bg-tint">
                            <span className="font-semibold"><span className="text-muted">{p.codigo}</span> · {p.descripcion}</span>
                            <span className="font-extrabold text-primary whitespace-nowrap">{formatPrice(p.precio)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-baseline justify-between mt-3">
                      <span className="text-sm font-bold text-ink-3">Nuevo total</span>
                      <span className="text-xl font-extrabold text-primary">{formatPrice(totalEdit)}</span>
                    </div>
                  </div>
                )}

                {(open || isEd) && (
                  <div className="flex gap-2 p-3">
                    {isEd ? (
                      <>
                        <ActionButton className="flex-1" onClick={() => setEditando(null)}>Cancelar</ActionButton>
                        <ActionButton className="flex-[1.4]" kind="primary" disabled={busy} onClick={() => guardar(o)}>Guardar cambios</ActionButton>
                      </>
                    ) : (
                      <>
                        <ActionButton className="flex-1" kind="danger" disabled={busy}
                          onClick={() => window.confirm(`¿Rechazar el pedido de ${o.customerName}?`) &&
                            accion(o.id, () => rejectOrder(o.id), `Pedido de ${o.customerName} rechazado`)}>
                          Rechazar
                        </ActionButton>
                        {pendiente ? (
                          <>
                            <ActionButton className="flex-1" onClick={() => empezarEdicion(o)}>Editar</ActionButton>
                            <ActionButton className="flex-[1.4]" kind="primary" disabled={busy}
                              onClick={() => accion(o.id, () => authorizeOrder(o.id), `Pedido de ${o.customerName} autorizado`)}>
                              Autorizar
                            </ActionButton>
                          </>
                        ) : (
                          <>
                            <ActionButton className="flex-1" onClick={() => imprimirTicket(o)}>Imprimir</ActionButton>
                            <ActionButton className="flex-[1.4]" kind="primary" disabled={busy}
                              onClick={() => accion(o.id, () => markOrderAsProcessed(o.id), `${o.customerName} pasó a Procesadas`)}>
                              Procesar
                            </ActionButton>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CounterPage;
