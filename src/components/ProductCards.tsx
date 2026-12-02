import React from 'react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import type { Producto } from '../lib/api';
import { useOrder } from '../context/OrderContext';
import { formatPrice, titulo } from '../utils/formatters';
import { useCartUI } from './Layout';
import { EtiquetasFila, ProductImage } from './ui';

const Stepper: React.FC<{ p: Producto; qty: number; grande?: boolean }> = ({ p, qty, grande }) => {
  const { setQty } = useOrder();
  return (
    <div className={`h-11 rounded-full bg-wine grid grid-cols-[44px_minmax(0,1fr)_44px] items-center text-white ${grande ? 'w-[140px]' : ''}`}>
      <button onClick={() => setQty(p, qty - 1)} aria-label={`Quitar uno de ${p.descripcion}`}
              className="w-11 h-11 rounded-full flex items-center justify-center">
        <Minus size={16} strokeWidth={2.75} />
      </button>
      <span className="text-center font-extrabold" aria-live="polite">{qty}</span>
      <button onClick={() => setQty(p, qty + 1)} aria-label={`Agregar uno de ${p.descripcion}`}
              className="w-11 h-11 rounded-full flex items-center justify-center">
        <Plus size={16} strokeWidth={2.75} />
      </button>
    </div>
  );
};

// Agregar al carrito: carrito con un "+" chico, como en Mercado Libre
const AddButton: React.FC<{ p: Producto }> = ({ p }) => {
  const { setQty } = useOrder();
  return (
    <button onClick={() => setQty(p, 1)} aria-label={`Agregar ${p.descripcion} al pedido`} title="Agregar al pedido"
            className="relative w-11 h-11 rounded-full flex items-center justify-center bg-white border-[1.5px] border-spot/30 text-spot flex-none hover:bg-tint hover:border-spot active:scale-95 transition">
      <ShoppingCart size={19} strokeWidth={2.1} />
      <span className="absolute top-[7px] right-[6px] w-[14px] h-[14px] rounded-full bg-spot text-white flex items-center justify-center ring-2 ring-white">
        <Plus size={10} strokeWidth={3.5} />
      </span>
    </button>
  );
};

// Tarjeta de la grilla (diseño v3). El codigo NO se muestra al cliente.
export const ProductCard: React.FC<{ p: Producto }> = ({ p }) => {
  const { qtyOf } = useOrder();
  const qty = qtyOf(p.codigo);
  return (
    <div className="bg-white rounded-3xl p-2.5 pb-3 shadow-card flex flex-col">
      <ProductImage src={p.imagen} alt={titulo(p.descripcion)} tinte={p.rubro} className="aspect-[4/3] rounded-2xl" />
      <EtiquetasFila suave={p.etiquetas.suave} promo={p.etiquetas.promo} chica className="-mt-[18px] px-0.5" />
      <div className="px-1 pt-3 flex-1">
        <div className="text-[15px] font-bold leading-[1.3] text-ink line-clamp-2 min-h-[39px]">{titulo(p.descripcion)}</div>
        {p.familia && <div className="text-[13px] text-muted mt-0.5 truncate">{p.familia}</div>}
      </div>
      {qty === 0 ? (
        <div className="flex items-center justify-between gap-2 pt-2.5 pl-1">
          <span className="text-[17px] font-extrabold text-ink whitespace-nowrap">{formatPrice(p.precio)}</span>
          <AddButton p={p} />
        </div>
      ) : (
        <>
          <div className="pt-1.5 pl-1 text-[17px] font-extrabold text-ink">{formatPrice(p.precio)}</div>
          <div className="mt-2"><Stepper p={p} qty={qty} /></div>
        </>
      )}
    </div>
  );
};

// Barra flotante "Ver pedido"
export const CartBar: React.FC = () => {
  const { cartCount, cartTotal } = useOrder();
  const { open } = useCartUI();
  if (cartCount === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom))] z-[35] px-5 pointer-events-none">
      <button onClick={open}
              className="pointer-events-auto w-full max-w-[520px] mx-auto h-[62px] rounded-xl flex items-center gap-3 px-[18px] bg-primary hover:bg-primary-dark text-white shadow-[0_14px_30px_rgba(116,31,72,0.35)]">
        <span className="min-w-7 h-7 px-2 rounded-full bg-accent text-[13px] font-extrabold flex items-center justify-center">{cartCount}</span>
        <span className="flex-1 text-left text-sm font-extrabold tracking-[0.06em] uppercase">Ver pedido</span>
        <span className="text-[17px] font-extrabold">{formatPrice(cartTotal)}</span>
      </button>
    </div>
  );
};

export const GridSkeleton: React.FC = () => (
  <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-3.5 gap-y-4 animate-pulse">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="rounded-3xl bg-field h-[250px]" />
    ))}
  </div>
);
