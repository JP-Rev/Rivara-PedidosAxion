// Cliente de la API propia (FastAPI + SQLite). nginx redirige /api al backend.
// La sesion viaja en una cookie HttpOnly (pa_session) que pone el backend.
const BASE = '/api';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const FIELD_NAMES: Record<string, string> = {
  name: 'El nombre',
  email: 'El email',
  password: 'La contraseña',
};

// Convierte el "detail" de FastAPI en un mensaje para mostrar al usuario
function errorMessage(status: number, body: any): string {
  const detail = body?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    const d = detail[0];
    const field = FIELD_NAMES[d.loc?.[d.loc.length - 1]] ?? 'Un dato';
    if (d.type === 'string_too_short') return `${field} debe tener al menos ${d.ctx?.min_length} caracteres.`;
    if (d.type === 'string_too_long') return `${field} es demasiado largo.`;
    if (field === 'El email') return 'El email no es válido.';
    return `${field} no es válido.`;
  }
  if (status === 429) return 'Demasiados intentos. Esperá unos minutos.';
  return 'No se pudo conectar con el servidor. Probá de nuevo.';
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isForm = options.body instanceof FormData; // el navegador pone el boundary
  const res = await fetch(`${BASE}${path}`, {
    headers: isForm ? {} : { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, errorMessage(res.status, body));
  return body as T;
}

const post = <T>(path: string, data?: unknown) =>
  request<T>(path, { method: 'POST', body: data === undefined ? undefined : JSON.stringify(data) });
const patch = <T>(path: string, data: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(data) });
const fileForm = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return fd;
};
const enc = encodeURIComponent;

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface Etiquetas {
  suave: string | null;  // "Más vendido", "Nuevo"…
  promo: string | null;  // "2x1", "Oferta"…
}

export interface Etiqueta {
  id: number;
  tipo: 'suave' | 'promo';
  texto: string;
  uso: number; // en cuantos productos esta puesta
}

export interface Producto {
  codigo: string;
  descripcion: string;
  precio: number;
  rubro: string;
  familia: string;
  pedido: boolean; // se puede pedir (su rubro esta habilitado)
  destacado: boolean; // publicitado en el inicio
  imagen: string | null;
  etiquetas: Etiquetas;
}

export interface Rubro {
  id: string;      // como viene en el PDF: BEBIDAS
  nombre: string;  // para mostrar: Bebidas
  pedido: boolean;
}

export interface Catalogo {
  updated_at: string | null;
  rubros: Rubro[];
  productos: Producto[];
}

export interface ProductoAdmin extends Omit<Producto, 'pedido'> {
  impuestos: number;
  oculto: boolean;
  destacado: boolean;
  etiqueta_ids: { suave: number | null; promo: number | null };
  editado: boolean;      // tiene precio/rubro/familia editados a mano
  precio_pdf: number;
  rubro_pdf: string;
  familia_pdf: string;
}

export interface Ajustes {
  precio?: number | null;  // null = volver al valor del PDF
  rubro?: string | null;
  familia?: string | null;
}

export interface CatalogoAdmin {
  updated_at: string | null;
  rubros: (Rubro & { cantidad: number })[];
  productos: ProductoAdmin[];
}

export interface ResumenImportacion {
  aplicado: boolean;
  total: number;
  altas: number;
  bajas: number;
  cambios_precio: number;
  omitidos: number;
  editados: number;          // con rubro/familia editados (se mantienen)
  precios_editados: number;  // precios editados a mano que el PDF reemplaza
  ejemplos: {
    altas: string[];
    bajas: string[];
    cambios: { descripcion: string; antes: number; ahora: number }[];
    omitidos: string[];
  };
  por_rubro: { nombre: string; cantidad: number }[];
}

export interface UsuarioAdmin extends User {
  created_at: string;
  orders: number;
  last_order: string | null;
}

export interface OrderRow {
  id: string;
  customer_name: string;
  payment_method: string;
  total: number;
  items: any[];
  created_at: string;
  status: 'pending' | 'processed';
  authorization_status: 'pending' | 'authorized' | 'rejected';
  processed_at: string | null;
  observations: string | null;
}

export const api = {
  // ---- sesion ----
  me: () => request<User>('/auth/me'),
  login: (email: string, password: string) => post<User>('/auth/login', { email, password }),
  register: (name: string, email: string, password: string) =>
    post<User>('/auth/register', { name, email, password }),
  logout: () => post<{ ok: boolean }>('/auth/logout'),
  forgot: (email: string) => post<{ ok: boolean; message: string }>('/auth/forgot', { email }),
  reset: (token: string, password: string) => post<User>('/auth/reset', { token, password }),

  // ---- catalogo ----
  catalogo: () => request<Catalogo>('/products'),

  // ---- admin: catalogo ----
  catalogoAdmin: () => request<CatalogoAdmin>('/admin/products'),
  subirListado: (file: File, confirmar: boolean) =>
    request<ResumenImportacion>(`/admin/products/upload?confirmar=${confirmar}`, {
      method: 'POST',
      body: fileForm(file),
    }),
  configurarProducto: (codigo: string, cambios: { oculto?: boolean; destacado?: boolean }) =>
    patch<{ oculto?: boolean; destacado?: boolean }>(`/admin/products/${enc(codigo)}`, cambios),
  configurarRubro: (rubro: string, pedido: boolean) =>
    patch<{ pedido: boolean }>(`/admin/rubros/${enc(rubro)}`, { pedido }),
  ajustarProducto: (codigo: string, ajustes: Ajustes) =>
    request<{ precio: number; rubro: string; familia: string; editado: boolean }>(
      `/admin/products/${enc(codigo)}/ajustes`, { method: 'PUT', body: JSON.stringify(ajustes) }),
  ponerEtiquetas: (codigo: string, ids: { suave_id: number | null; promo_id: number | null }) =>
    request<{ ok?: boolean }>(`/admin/products/${enc(codigo)}/etiquetas`, { method: 'PUT', body: JSON.stringify(ids) }),
  etiquetas: () => request<Etiqueta[]>('/admin/labels'),
  crearEtiqueta: (tipo: 'suave' | 'promo', texto: string) => post<Etiqueta>('/admin/labels', { tipo, texto }),
  renombrarEtiqueta: (id: number, texto: string) => patch<Etiqueta>(`/admin/labels/${id}`, { texto }),
  borrarEtiqueta: (id: number) => request<{ ok: boolean }>(`/admin/labels/${id}`, { method: 'DELETE' }),
  quitarAjustes: (codigo: string) =>
    request<{ ok: boolean }>(`/admin/products/${enc(codigo)}/ajustes`, { method: 'DELETE' }),
  subirImagen: (codigo: string, file: File) =>
    request<{ url: string }>(`/admin/products/${enc(codigo)}/image`, { method: 'PUT', body: fileForm(file) }),
  borrarImagen: (codigo: string) =>
    request<{ ok: boolean }>(`/admin/products/${enc(codigo)}/image`, { method: 'DELETE' }),

  // ---- admin: usuarios ----
  usuarios: (q = '') => request<UsuarioAdmin[]>(`/admin/users?q=${enc(q)}`),
  actualizarUsuario: (id: number, data: { role?: Role; name?: string }) =>
    patch<UsuarioAdmin>(`/admin/users/${id}`, data),
  enviarRecuperacion: (id: number) => post<{ message: string }>(`/admin/users/${id}/send-reset`),
  claveTemporal: (id: number) => post<{ password: string }>(`/admin/users/${id}/temp-password`),
  eliminarUsuario: (id: number) => request<{ ok: boolean }>(`/admin/users/${id}`, { method: 'DELETE' }),

  // ---- pedidos ----
  listOrders: (status?: 'pending' | 'processed') =>
    request<OrderRow[]>(`/orders${status ? `?status=${status}` : ''}`),

  createOrder: (body: {
    customer_name: string;
    payment_method: string;
    total: number;
    items: any[];
    observations?: string;
  }) => post<OrderRow>('/orders', body),

  updateOrder: (id: string, changes: Partial<Pick<OrderRow,
    'status' | 'authorization_status' | 'processed_at' | 'items' | 'total'>>) =>
    request<OrderRow>(`/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }),
};
