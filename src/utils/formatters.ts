export const formatPrice = (price: number): string =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(price);

export const formatDate = (date: Date): string =>
  new Intl.DateTimeFormat('es-CL', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(date);

export const hhmm = (date: Date): string =>
  new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);

// Fecha local YYYY-MM-DD (no UTC: un pedido de las 22 hs es de hoy, no de mañana)
export const localIso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// Colores suaves para el fondo de productos sin foto, uno por rubro
const TINTES = ['#F4E6EC', '#FBEFE6', '#E9F0F6', '#FCE8EE', '#EFEAF6', '#E8F3EE', '#FFF4E0', '#EEF0F4'];
export const tinteDe = (clave: string): string => {
  let h = 0;
  for (const c of clave) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TINTES[h % TINTES.length];
};

export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
