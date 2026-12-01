import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, OrderRow } from '../lib/api';
import { useAuth } from './AuthContext';

export type PaymentMethod = 'Efectivo' | 'Mercado Pago' | 'Cuenta DNI' | 'Tarj. de Debito' | 'Tarj. de Crédito' | 'Otros';
export const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo', 'Mercado Pago', 'Cuenta DNI', 'Tarj. de Debito', 'Tarj. de Crédito', 'Otros',
];

export interface OrderItem {
  codigo: string;
  descripcion: string;
  precio: number;
  cantidad: number;
  subtotal: number;
}

export interface Order {
  id: string;
  items: OrderItem[];
  total: number;
  timestamp: Date;
  customerName: string;
  paymentMethod: PaymentMethod;
  status: 'pending' | 'processed';
  authorizationStatus: 'pending' | 'authorized' | 'rejected';
  processedAt?: Date;
  observations: string;
}

interface OrderContextType {
  // carrito del cliente
  cart: OrderItem[];
  cartCount: number;
  cartTotal: number;
  qtyOf: (codigo: string) => number;
  setQty: (item: Omit<OrderItem, 'subtotal' | 'cantidad'>, cantidad: number) => void;
  clearCart: () => void;
  completeOrder: (customerName: string, paymentMethod: PaymentMethod, observations?: string) => Promise<Order>;
  // mostrador (admin)
  orders: Order[];           // pendientes (incluye rechazadas, se filtran en pantalla)
  processedOrders: Order[];
  fetchOrders: () => Promise<void>;
  markOrderAsProcessed: (orderId: string) => Promise<void>;
  authorizeOrder: (orderId: string) => Promise<void>;
  rejectOrder: (orderId: string) => Promise<void>;
  updateOrderItems: (orderId: string, items: OrderItem[]) => Promise<void>;
}

const OrderContext = createContext<OrderContextType>(null as unknown as OrderContextType);
export const useOrder = () => useContext(OrderContext);

const POLL_MS = 5000;

function fromRow(o: OrderRow): Order {
  return {
    id: o.id,
    items: o.items as OrderItem[],
    total: o.total,
    timestamp: new Date(o.created_at),
    customerName: o.customer_name || 'Sin nombre',
    paymentMethod: (o.payment_method || 'Efectivo') as PaymentMethod,
    status: o.status,
    authorizationStatus: o.authorization_status || 'pending',
    processedAt: o.processed_at ? new Date(o.processed_at) : undefined,
    observations: o.observations || '',
  };
}

export const OrderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin } = useAuth();
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [processedOrders, setProcessedOrders] = useState<Order[]>([]);

  // ---------- mostrador ----------
  const fetchOrders = useCallback(async () => {
    try {
      const [pend, proc] = await Promise.all([api.listOrders('pending'), api.listOrders('processed')]);
      setOrders(pend.map(fromRow));
      setProcessedOrders(proc.map(fromRow).sort((a, b) =>
        (b.processedAt?.getTime() ?? 0) - (a.processedAt?.getTime() ?? 0)));
    } catch (error) {
      console.error('Error fetching orders:', error);
    }
  }, []);

  // Solo el admin puede ver pedidos. Se actualiza solo, para que los nuevos aparezcan sin tocar nada.
  useEffect(() => {
    if (!isAdmin) {
      setOrders([]);
      setProcessedOrders([]);
      return;
    }
    fetchOrders();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') fetchOrders();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [isAdmin, fetchOrders]);

  const patchLocal = (orderId: string, cambios: Partial<Order>) =>
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...cambios } : o)));

  const authorizeOrder = async (orderId: string) => {
    await api.updateOrder(orderId, { authorization_status: 'authorized' });
    patchLocal(orderId, { authorizationStatus: 'authorized' });
  };

  const rejectOrder = async (orderId: string) => {
    await api.updateOrder(orderId, { authorization_status: 'rejected' });
    patchLocal(orderId, { authorizationStatus: 'rejected' });
  };

  const markOrderAsProcessed = async (orderId: string) => {
    const row = await api.updateOrder(orderId, { status: 'processed', processed_at: new Date().toISOString() });
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setProcessedOrders((prev) => [fromRow(row), ...prev]);
  };

  // El servidor recalcula precios y total con el catalogo vigente
  const updateOrderItems = async (orderId: string, items: OrderItem[]) => {
    const row = await api.updateOrder(orderId, { items, total: 0 });
    patchLocal(orderId, { items: row.items as OrderItem[], total: row.total });
  };

  // ---------- carrito ----------
  const setQty = useCallback((item: Omit<OrderItem, 'subtotal' | 'cantidad'>, cantidad: number) => {
    setCart((prev) => {
      if (cantidad < 1) return prev.filter((i) => i.codigo !== item.codigo);
      const nuevo = { codigo: item.codigo, descripcion: item.descripcion, precio: item.precio, cantidad,
                      subtotal: cantidad * item.precio };
      return prev.some((i) => i.codigo === item.codigo)
        ? prev.map((i) => (i.codigo === item.codigo ? nuevo : i))
        : [...prev, nuevo];
    });
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const completeOrder = async (customerName: string, paymentMethod: PaymentMethod, observations?: string) => {
    const row = await api.createOrder({
      customer_name: customerName,
      payment_method: paymentMethod || 'Efectivo',
      total: 0,
      items: cart,
      observations: observations || '',
    });
    clearCart();
    return fromRow(row);
  };

  const derived = useMemo(() => {
    const qty = new Map(cart.map((i) => [i.codigo, i.cantidad]));
    return {
      cartCount: cart.reduce((s, i) => s + i.cantidad, 0),
      cartTotal: cart.reduce((s, i) => s + i.subtotal, 0),
      qtyOf: (c: string) => qty.get(c) ?? 0,
    };
  }, [cart]);

  return (
    <OrderContext.Provider
      value={{
        cart, ...derived, setQty, clearCart, completeOrder,
        orders, processedOrders, fetchOrders, markOrderAsProcessed, authorizeOrder, rejectOrder, updateOrderItems,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
};
