import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, Minus, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PAYMENT_METHODS, PaymentMethod, useOrder } from '../context/OrderContext';
import { useProducts } from '../context/ProductContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice, titulo } from '../utils/formatters';
import { ProductImage } from './ui';

const ETIQUETA = 'text-[13px] font-bold text-muted uppercase tracking-[0.06em]';

// Carrito a pantalla completa (diseño v3: fondo bordo oscuro, formulario blanco abajo)
const CartSheet: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { cart, cartCount, cartTotal, setQty, completeOrder } = useOrder();
  const { porCodigo } = useProducts();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [pay, setPay] = useState<PaymentMethod>('Efectivo');
  const [obs, setObs] = useState('');
  const [nameErr, setNameErr] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open && !name && user?.name) setName(user.name.split(' ')[0].toUpperCase());
    if (!open) { setDone(false); setError(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;

  const enviar = async () => {
    if (!name.trim()) return setNameErr(true);
    setSending(true);
    setError('');
    try {
      await completeOrder(name.trim().toUpperCase(), pay, obs);
      setObs('');
      setDone(true);
      window.setTimeout(onClose, 7000); // tiempo para leer que se acerque al mostrador
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-ink/50 flex justify-center">
      <div role="dialog" aria-modal="true" aria-label="Mi pedido"
           className="relative w-full max-w-[560px] h-dvh bg-wine flex flex-col overflow-y-auto">
        <div className="flex items-center gap-3.5 px-5 py-4">
          <button onClick={onClose} aria-label="Volver"
                  className="w-[46px] h-[46px] rounded-full bg-white/10 text-white flex items-center justify-center flex-none">
            <ChevronLeft size={20} strokeWidth={2.25} />
          </button>
          <h2 className="m-0 text-lg font-bold text-white flex-1">Mi pedido</h2>
          {!done && (
            <span className="text-[13px] font-extrabold tracking-[0.06em] uppercase text-accent-soft whitespace-nowrap">
              {cartCount} {cartCount === 1 ? 'ítem' : 'ítems'}
            </span>
          )}
        </div>

        {done ? (
          <div className="flex-1 flex flex-col items-center justify-center px-7 pb-20 text-center text-white">
            <div className="w-[110px] h-[110px] rounded-full bg-accent flex items-center justify-center shadow-[0_0_0_14px_rgba(225,1,133,0.18)]">
              <Check size={48} strokeWidth={3} />
            </div>
            <div className="mt-[30px] text-2xl font-extrabold">¡Pedido enviado!</div>
            <p className="mt-2.5 max-w-[300px] text-[15px] leading-normal text-white/85">
              Acercate al mostrador para abonar. Te llamamos por tu nombre cuando esté listo.
            </p>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-7 pb-20 text-center text-white">
            <div className="text-xl font-extrabold">Tu pedido está vacío</div>
            <p className="mt-2 text-[15px] text-white/80">Elegí productos tocando el botón + de cada uno.</p>
            <button onClick={() => { onClose(); navigate('/pedido'); }}
                    className="mt-6 h-12 px-6 rounded-xl bg-white text-primary font-bold">
              Ver productos
            </button>
          </div>
        ) : (
          <>
            <div className="px-5 pt-1.5 pb-6 flex flex-col gap-[18px]">
              {cart.map((ci) => {
                const p = porCodigo(ci.codigo);
                return (
                  <div key={ci.codigo} className="flex gap-4 items-center text-white">
                    <ProductImage src={p?.imagen ?? null} alt={ci.descripcion} tinte={p?.rubro ?? ''}
                                  className="w-[110px] h-24 rounded-[22px] flex-none" iconSize={24} />
                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                      <div className="text-base font-bold leading-snug">{titulo(ci.descripcion)}</div>
                      <div className="text-[19px] font-extrabold">{formatPrice(ci.subtotal)}</div>
                      <div className="flex items-center gap-3">
                        <button onClick={() => setQty(ci, ci.cantidad - 1)} aria-label="Quitar uno"
                                className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
                          <Minus size={16} strokeWidth={2.75} />
                        </button>
                        <span className="min-w-[18px] text-center font-extrabold">{ci.cantidad}</span>
                        <button onClick={() => setQty(ci, ci.cantidad + 1)} aria-label="Agregar uno"
                                className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
                          <Plus size={16} strokeWidth={2.75} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-auto bg-white rounded-t-3xl px-5 pt-6 pb-[calc(20px+env(safe-area-inset-bottom))] flex flex-col gap-[18px]">
              <label className={`flex flex-col gap-2 ${ETIQUETA}`}>
                ¿A nombre de quién?
                <input
                  value={name}
                  onChange={(e) => { setName(e.target.value.toUpperCase()); setNameErr(false); }}
                  placeholder="TU NOMBRE"
                  autoComplete="given-name"
                  maxLength={60}
                  className={`campo font-bold uppercase tracking-normal ${nameErr ? '!border-accent' : ''}`}
                />
                {nameErr && (
                  <span className="text-[13px] text-danger font-semibold normal-case tracking-normal">
                    Ingresá tu nombre para continuar
                  </span>
                )}
              </label>

              <div className="flex flex-col gap-2">
                <span className={ETIQUETA}>Método de pago</span>
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Método de pago">
                  {PAYMENT_METHODS.map((p) => {
                    const on = pay === p;
                    return (
                      <button key={p} role="radio" aria-checked={on} onClick={() => setPay(p)}
                              className={`min-h-[52px] rounded-xl flex items-center gap-2.5 px-3.5 border-2 text-sm font-bold text-left ${
                                on ? 'bg-tint text-primary border-primary' : 'bg-white text-ink border-line'}`}>
                        <span className={`w-[18px] h-[18px] rounded-full border-2 flex-none shadow-[inset_0_0_0_3px_#fff] ${
                          on ? 'border-primary bg-primary' : 'border-line bg-white'}`} />
                        {p === 'Tarj. de Debito' ? 'Tarj. de Débito' : p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className={`flex flex-col gap-2 ${ETIQUETA}`}>
                Observaciones (opcional)
                <textarea
                  value={obs}
                  onChange={(e) => setObs(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Sin azúcar, para llevar…"
                  className="px-[18px] py-4 rounded-xl bg-field border-[1.5px] border-transparent text-base text-ink resize-none normal-case tracking-normal font-normal"
                />
              </label>

              {error && <div className="px-3.5 py-3 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">{error}</div>}

              <div className="flex items-baseline justify-between pt-1">
                <span className={ETIQUETA}>Total</span>
                <span className="text-[28px] font-extrabold text-ink">{formatPrice(cartTotal)}</span>
              </div>
              <button onClick={enviar} disabled={sending}
                      className="w-full h-[62px] rounded-xl bg-primary hover:bg-primary-dark text-white text-[15px] font-extrabold tracking-[0.06em] uppercase disabled:opacity-60">
                {sending ? 'Enviando…' : 'Confirmar pedido'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CartSheet;
