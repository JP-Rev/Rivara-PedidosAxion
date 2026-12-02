import React from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { tinteDe } from '../utils/formatters';

// Buscador del diseño v3 (gris claro, icono a la izquierda, boton para limpiar)
export const SearchBox: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}> = ({ value, onChange, placeholder, className = '' }) => (
  <div className={`relative ${className}`}>
    <Search size={20} className="absolute left-[18px] top-1/2 -translate-y-1/2 text-muted-3 pointer-events-none" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="campo pl-[50px] pr-12"
      aria-label={placeholder}
    />
    {value && (
      <button
        onClick={() => onChange('')}
        aria-label="Limpiar búsqueda"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-muted"
      >
        <X size={18} strokeWidth={2.25} />
      </button>
    )}
  </div>
);

// Imagen del producto, o un fondo de color con icono si todavia no tiene foto
export const ProductImage: React.FC<{
  src: string | null;
  alt: string;
  tinte: string;
  className?: string;
  iconSize?: number;
  children?: React.ReactNode; // superpuesto (etiquetas)
}> = ({ src, alt, tinte, className = '', iconSize = 28, children }) => (
  <div
    className={`relative overflow-hidden flex items-center justify-center text-primary ${className}`}
    style={{ background: tinteDe(tinte) }}
  >
    {src ? (
      <img src={src} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
    ) : (
      <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
           strokeLinecap="round" strokeLinejoin="round" className="opacity-40" aria-hidden="true">
        <rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" />
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
      </svg>
    )}
    {children}
  </div>
);

// Etiquetas del producto.
// Suave: estilo "Black Friday" de Frávega pero con la marca Spot -> [ Spot | MÁS VENDIDO ]
export const EtiquetaSuave: React.FC<{ texto: string; chica?: boolean }> = ({ texto, chica }) => (
  <span className={`inline-flex items-stretch rounded-[9px] bg-spot p-[2px] leading-none shadow-[0_2px_6px_rgba(201,0,130,0.25)] ${chica ? '' : 'p-[2.5px]'}`}>
    <span className={`bg-white text-spot font-spot rounded-[7px] flex items-center ${chica ? 'px-1.5 text-[15px] pb-px' : 'px-2 text-[19px] pb-px'}`}>
      Spot
    </span>
    <span className={`text-white font-extrabold uppercase tracking-[0.02em] flex items-center ${chica ? 'px-1.5 text-[9.5px]' : 'px-2 text-[11.5px]'}`}>
      {texto}
    </span>
  </span>
);

// Promo: recuadro bordo oscuro con texto blanco ("2x1", "Oferta"...)
export const EtiquetaPromo: React.FC<{ texto: string; chica?: boolean }> = ({ texto, chica }) => (
  <span className={`inline-flex items-center rounded-[9px] bg-spot-dark text-white font-extrabold uppercase leading-none tracking-[0.02em] ring-2 ring-spot ring-inset shadow-[0_2px_8px_rgba(70,0,45,0.3)] ${
    chica ? 'px-2 py-[6px] text-[10px]' : 'px-2.5 py-[8px] text-[12px]'}`}>
    {texto}
  </span>
);

// Fila de etiquetas: va en un marco blanco apoyado sobre el borde inferior de la foto (como en Frávega),
// asi se leen mejor que encima de la imagen. Suave a la izquierda, promo a la derecha.
export const EtiquetasFila: React.FC<{ suave: string | null; promo: string | null; chica?: boolean; className?: string }> = ({
  suave, promo, chica, className = '',
}) => (suave || promo ? (
  <div className={`relative z-[1] flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 ${className}`}>
    <span className="min-w-0 rounded-[11px] bg-white p-[3px]">{suave && <EtiquetaSuave texto={suave} chica={chica} />}</span>
    <span className="min-w-0 rounded-[11px] bg-white p-[3px]">{promo && <EtiquetaPromo texto={promo} chica={chica} />}</span>
  </div>
) : null);

// Selector segmentado (Hoy / Fecha / Todas)
export function Segmented<T extends string>({ value, options, onChange }: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex p-1 bg-line rounded-[14px]" role="tablist">
      {options.map(([k, label]) => (
        <button
          key={k}
          role="tab"
          aria-selected={value === k}
          onClick={() => onChange(k)}
          className={`h-[38px] px-4 rounded-[10px] text-sm font-bold ${
            value === k ? 'bg-white text-primary shadow-[0_2px_8px_rgba(116,31,72,0.12)]' : 'text-muted'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const PageTitle: React.FC<{ title: string; sub?: React.ReactNode; right?: React.ReactNode }> = ({
  title, sub, right,
}) => (
  <div className="flex items-end justify-between gap-3 flex-wrap">
    <div className="min-w-0">
      <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em] leading-tight">{title}</h1>
      {sub && <p className="mt-1 text-sm text-muted font-medium">{sub}</p>}
    </div>
    {right}
  </div>
);

export const EmptyState: React.FC<{ title: string; text: string; children?: React.ReactNode }> = ({
  title, text, children,
}) => (
  <div className="px-5 py-10 text-center bg-field rounded-3xl">
    <div className="text-[17px] font-bold">{title}</div>
    <div className="text-sm text-muted mt-1">{text}</div>
    {children}
  </div>
);

export const Chevron: React.FC<{ open: boolean }> = ({ open }) => (
  <span className="w-8 h-8 rounded-full bg-field flex items-center justify-center text-ink flex-none">
    <ChevronDown size={16} strokeWidth={2.5} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
  </span>
);

export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({
  checked, onChange, label, disabled,
}) => (
  <button
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative w-12 h-7 rounded-full flex-none transition-colors disabled:opacity-50 ${checked ? 'bg-primary' : 'bg-line'}`}
  >
    <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
  </button>
);

// Hoja inferior / dialogo modal
export const Sheet: React.FC<{ open: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({
  open, onClose, title, children,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-ink/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(20px+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="m-0 text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="w-10 h-10 rounded-full bg-field flex items-center justify-center">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ActionButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'primary' | 'sec' | 'danger';
}> = ({ kind = 'sec', className = '', ...props }) => {
  const k = {
    primary: 'bg-primary text-white',
    sec: 'bg-tint text-primary',
    danger: 'bg-danger-bg text-danger',
  }[kind];
  return (
    <button
      {...props}
      className={`min-w-0 h-12 rounded-[14px] flex items-center justify-center gap-2 px-3 text-sm font-bold whitespace-nowrap hover:brightness-95 disabled:opacity-60 ${k} ${className}`}
    />
  );
};
