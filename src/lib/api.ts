// Cliente de la API propia (FastAPI + SQLite). nginx redirige /api al backend.
const BASE = '/api';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    ...options,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${detail}`);
  }
  return res.json() as Promise<T>;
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
  listOrders: (status?: 'pending' | 'processed') =>
    request<OrderRow[]>(`/orders${status ? `?status=${status}` : ''}`),

  createOrder: (body: {
    customer_name: string;
    payment_method: string;
    total: number;
    items: any[];
    observations?: string;
  }) => request<OrderRow>('/orders', { method: 'POST', body: JSON.stringify(body) }),

  updateOrder: (id: string, changes: Partial<Pick<OrderRow,
    'status' | 'authorization_status' | 'processed_at' | 'items' | 'total'>>) =>
    request<OrderRow>(`/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    }),
};
