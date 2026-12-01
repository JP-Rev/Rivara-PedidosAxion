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
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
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

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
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
