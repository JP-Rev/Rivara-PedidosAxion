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

// ---------- Nombres de producto en formato titulo ----------
// El sistema exporta todo en mayusculas ("HAMBURGUESA GDE C/JAM Y QUES"). Para el cliente se muestra
// "Hamburguesa Gde c/Jam y Ques". Solo es presentacion: lo guardado, el ticket y el mostrador no cambian.
const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'o', 'u', 'con', 'sin', 'en', 'a', 'al',
  'por', 'para', 'x', 'c', 's', 'p']);
const UNIDADES = /^(\d+([.,]\d+)?)?(cc|ml|l|lt|lts|ltr|ltrs|litro|litros|gr|grs|g|kg|kgr|k|mg|un|u|cm|mts|mt|m|w|oz)\.?$/i;

function palabra(w: string, primera: boolean): string {
  if (!w) return w;
  const lower = w.toLowerCase();
  if (UNIDADES.test(w)) return lower;                      // 500CC -> 500cc, GRS -> grs
  if (/\d/.test(w)) return lower.replace(/^[a-z]/, (c) => c.toUpperCase()); // 7UP -> 7up, G86 -> G86
  if (/^[A-ZÑ]{2,4}$/.test(w) && !/[AEIOUÁÉÍÓÚ]/.test(w)) return w; // siglas: SDP, JYQ, DDL
  if (!primera && MINUSCULAS.has(lower.replace(/[^a-zñ]/g, ''))) return lower;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function titulo(texto: string): string {
  let primera = true;
  return texto
    .split(/(\s+)/)
    .map((tok) => {
      if (/^\s+$/.test(tok)) return tok;
      // tambien las partes separadas por / o - : "JAM/QUE" -> "Jam/Que", "C/PICO" -> "c/Pico"
      const out = tok.split(/([/-])/).map((parte, i) => (/^[/-]$/.test(parte) ? parte : palabra(parte, primera && i === 0))).join('');
      primera = false;
      return out;
    })
    .join('');
}
