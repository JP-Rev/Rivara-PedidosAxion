import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export type PaymentMethod = 'Efectivo' | 'Mercado Pago' | 'Cuenta DNI' | 'Tarj. de Debito' | 'Tarj. de Crédito' | 'Otros';

interface OrderItem {
  codigo: string;
  descripcion: string;
  precio: number;
  cantidad: number;
  subtotal: number;
}

interface Order {
  items: OrderItem[];
  total: number;
  timestamp: Date;
  id: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  status: 'pending' | 'processed';
  authorizationStatus: 'pending' | 'authorized' | 'rejected';
  processedAt?: Date;
  observations?: string;
}

interface OrderContextType {
  currentOrder: Order;
  addToOrder: (item: Omit<OrderItem, 'subtotal' | 'cantidad'>) => void;
  removeFromOrder: (codigo: string) => void;
  updateQuantity: (codigo: string, cantidad: number) => void;
  clearOrder: () => void;
  completeOrder: (customerName: string, paymentMethod: PaymentMethod, observations?: string) => Promise<Order>;
  orders: Order[];
  processedOrders: Order[];
  setCustomerName: (name: string) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setObservations: (observations: string) => void;
  markOrderAsProcessed: (orderId: string) => void;
  authorizeOrder: (orderId: string) => void;
  rejectOrder: (orderId: string) => void;
  updateOrder: (orderId: string, updatedOrder: Partial<Order>) => Promise<void>;
  fetchOrders: () => Promise<void>;
}

const OrderContext = createContext<OrderContextType>({
  currentOrder: { 
    items: [], 
    total: 0, 
    timestamp: new Date(), 
    id: '', 
    customerName: '', 
    paymentMethod: 'Efectivo',
    status: 'pending',
    authorizationStatus: 'pending',
    observations: ''
  },
  addToOrder: () => {},
  removeFromOrder: () => {},
  updateQuantity: () => {},
  clearOrder: () => {},
  completeOrder: () => Promise.resolve({
    items: [], 
    total: 0, 
    timestamp: new Date(), 
    id: '', 
    customerName: '', 
    paymentMethod: 'Efectivo',
    status: 'pending',
    authorizationStatus: 'pending',
    observations: ''
  }),
  orders: [],
  processedOrders: [],
  setCustomerName: () => {},
  setPaymentMethod: () => {},
  setObservations: () => {},
  markOrderAsProcessed: () => {},
  authorizeOrder: () => {},
  rejectOrder: () => {},
  updateOrder: () => Promise.resolve(),
  fetchOrders: () => Promise.resolve()
});

export const useOrder = () => useContext(OrderContext);

export const OrderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentOrder, setCurrentOrder] = useState<Order>({
    items: [],
    total: 0,
    timestamp: new Date(),
    id: `order-${Date.now()}`,
    customerName: '',
    paymentMethod: 'Efectivo',
    status: 'pending',
    authorizationStatus: 'pending',
    observations: ''
  });
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [processedOrders, setProcessedOrders] = useState<Order[]>([]);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const { data: pendingOrders, error: pendingError } = await supabase
        .from('orders')
        .select('*')
        .eq('status', 'pending');

      if (pendingError) throw pendingError;

      if (pendingOrders) {
        // Add logging to debug the data
        console.log('Pending orders from DB:', pendingOrders);

        setOrders(pendingOrders.map(order => ({
          ...order,
          timestamp: new Date(order.created_at),
          items: order.items,
          // Ensure customerName is mapped from the correct field
          customerName: order.customer_name || 'Sin nombre', // Add fallback
          paymentMethod: order.payment_method || 'Efectivo', // Ensure payment method is mapped correctly
          authorizationStatus: order.authorization_status || 'pending',
          observations: order.observations || ''
        })));
      }

      // Similar changes for processed orders
      const { data: processedOrdersData, error: processedError } = await supabase
        .from('orders')
        .select('*')
        .eq('status', 'processed');

      if (processedError) throw processedError;

      if (processedOrdersData) {
        setProcessedOrders(processedOrdersData.map(order => ({
          ...order,
          timestamp: new Date(order.created_at),
          processedAt: order.processed_at ? new Date(order.processed_at) : new Date(order.updated_at || order.created_at),
          items: order.items,
          customerName: order.customer_name || 'Sin nombre', // Add fallback
          paymentMethod: order.payment_method || 'Efectivo', // Ensure payment method is mapped correctly
          authorizationStatus: order.authorization_status || 'pending'
        })));
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    }
  };

  const calculateTotal = (items: OrderItem[]): number => {
    return items.reduce((sum, item) => sum + item.subtotal, 0);
  };

  const addToOrder = (item: Omit<OrderItem, 'subtotal' | 'cantidad'>) => {
    setCurrentOrder(prevOrder => {
      const existingItemIndex = prevOrder.items.findIndex(i => i.codigo === item.codigo);
      
      let updatedItems;
      
      if (existingItemIndex >= 0) {
        updatedItems = [...prevOrder.items];
        updatedItems[existingItemIndex] = {
          ...updatedItems[existingItemIndex],
          cantidad: updatedItems[existingItemIndex].cantidad + 1,
          subtotal: (updatedItems[existingItemIndex].cantidad + 1) * updatedItems[existingItemIndex].precio
        };
      } else {
        updatedItems = [
          ...prevOrder.items,
          {
            ...item,
            cantidad: 1,
            subtotal: item.precio
          }
        ];
      }
      
      return {
        ...prevOrder,
        items: updatedItems,
        total: calculateTotal(updatedItems)
      };
    });
  };

  const removeFromOrder = (codigo: string) => {
    setCurrentOrder(prevOrder => {
      const updatedItems = prevOrder.items.filter(item => item.codigo !== codigo);
      
      return {
        ...prevOrder,
        items: updatedItems,
        total: calculateTotal(updatedItems)
      };
    });
  };

  const updateQuantity = (codigo: string, cantidad: number) => {
    if (cantidad < 1) return removeFromOrder(codigo);
    
    setCurrentOrder(prevOrder => {
      const updatedItems = prevOrder.items.map(item => {
        if (item.codigo === codigo) {
          return {
            ...item,
            cantidad,
            subtotal: cantidad * item.precio
          };
        }
        return item;
      });
      
      return {
        ...prevOrder,
        items: updatedItems,
        total: calculateTotal(updatedItems)
      };
    });
  };

  const setCustomerName = (name: string) => {
    setCurrentOrder(prev => ({
      ...prev,
      customerName: name
    }));
  };

  const setPaymentMethod = (method: PaymentMethod) => {
    setCurrentOrder(prev => ({
      ...prev,
      paymentMethod: method
    }));
  };

  const setObservations = (observations: string) => {
    setCurrentOrder(prev => ({
      ...prev,
      observations
    }));
  };

  const clearOrder = () => {
    setCurrentOrder({
      items: [],
      total: 0,
      timestamp: new Date(),
      id: `order-${Date.now()}`,
      customerName: '',
      paymentMethod: 'Efectivo',
      status: 'pending',
      authorizationStatus: 'pending',
      observations: ''
    });
  };

  const completeOrder = async (customerName: string, paymentMethod: PaymentMethod, observations?: string): Promise<Order> => {
    // Si no se selecciona método de pago, usar "Efectivo"
    const finalPaymentMethod = paymentMethod || 'Efectivo';
    console.log('Saving order with customer:', customerName);
    const completedOrder = {
      ...currentOrder,
      customerName,
      paymentMethod: finalPaymentMethod,
      observations: observations || '',
      timestamp: new Date(),
      status: 'pending',
      authorizationStatus: 'pending'
    };
    
    try {
      const { data, error } = await supabase
        .from('orders')
        .insert([{
          customer_name: customerName,
          payment_method: finalPaymentMethod, // <--- usa el método final aquí
          total: completedOrder.total,
          items: completedOrder.items,
          status: 'pending',
          authorization_status: 'pending',
          observations: observations || ''
        }])
        .select()
        .single();

      if (error) throw error;

      const newOrder = {
        ...completedOrder,
        id: data.id,
        timestamp: new Date(data.created_at)
      };
      
      setOrders(prevOrders => [...prevOrders, newOrder]);
      clearOrder();
      
      return newOrder;
    } catch (error) {
      console.error('Error creating order:', error);
      throw error;
    }
  };

  const markOrderAsProcessed = async (orderId: string) => {
    const orderToProcess = orders.find(order => order.id === orderId);
    if (orderToProcess && orderToProcess.authorizationStatus === 'authorized') {
      try {
        const { error } = await supabase
          .from('orders')
          .update({ 
            status: 'processed',
            processed_at: new Date().toISOString()
          })
          .eq('id', orderId);

        if (error) throw error;

        const processedOrder = { 
          ...orderToProcess, 
          status: 'processed' as const,
          processedAt: new Date()
        };
        setProcessedOrders(prev => [...prev, processedOrder]);
        setOrders(prevOrders => prevOrders.filter(order => order.id !== orderId));
      } catch (error) {
        console.error('Error marking order as processed:', error);
      }
    }
  };

  const authorizeOrder = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ authorization_status: 'authorized' })
        .eq('id', orderId);

      if (error) throw error;

      setOrders(prevOrders => prevOrders.map(order => 
        order.id === orderId 
          ? { ...order, authorizationStatus: 'authorized' } 
          : order
      ));
    } catch (error) {
      console.error('Error authorizing order:', error);
    }
  };

  const rejectOrder = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ authorization_status: 'rejected' })
        .eq('id', orderId);

      if (error) throw error;

      setOrders(prevOrders => prevOrders.map(order => 
        order.id === orderId 
          ? { ...order, authorizationStatus: 'rejected' } 
          : order
      ));
    } catch (error) {
      console.error('Error deleting rejected order:', error);
    }
  };

  const updateOrder = async (orderId: string, updatedOrder: Partial<Order>) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          items: updatedOrder.items,
          total: updatedOrder.total
        })
        .eq('id', orderId);

      if (error) throw error;

      setOrders(prevOrders => prevOrders.map(order => 
        order.id === orderId
          ? { ...order, ...updatedOrder }
          : order
      ));
    } catch (error) {
      console.error('Error updating order:', error);
    }
  };

  const pendingOrders = orders.filter(order => order.status === 'pending' && order.authorizationStatus !== 'rejected');

  return (
    <OrderContext.Provider
      value={{
        currentOrder,
        addToOrder,
        removeFromOrder,
        updateQuantity,
        clearOrder,
        completeOrder,
        orders,
        processedOrders,
        setCustomerName,
        setPaymentMethod,
        setObservations,
        markOrderAsProcessed,
        authorizeOrder,
        rejectOrder,
        updateOrder,
        fetchOrders
      }}
    >
      {children}
    </OrderContext.Provider>
  );
};