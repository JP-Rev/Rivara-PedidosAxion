import React, { useState } from 'react';
import { Trash2, Plus, Minus, ShoppingBag } from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { formatPrice } from '../utils/formatters';
import type { PaymentMethod } from '../context/OrderContext';

const OrderSummary: React.FC = () => {
  const { currentOrder, removeFromOrder, updateQuantity, completeOrder, setCustomerName, setPaymentMethod } = useOrder();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [customerName, setCustomerNameLocal] = useState('');
  const [paymentMethod, setPaymentMethodLocal] = useState<PaymentMethod>('Efectivo');
  const [showNameError, setShowNameError] = useState(false);
  
  const handleCompleteOrder = async () => {
    if (currentOrder.items.length === 0) return;
    if (!customerName.trim()) {
      setShowNameError(true);
      return;
    }
    
    setIsSubmitting(true);
    try {
      await completeOrder(customerName, paymentMethod);
      setOrderComplete(true);
      setCustomerNameLocal('');
      setShowNameError(false);
      
      setTimeout(() => {
        setOrderComplete(false);
      }, 3000);
    } catch (error) {
      console.error("Error completing order:", error);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  if (currentOrder.items.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 text-center">
        <div className="flex justify-center mb-4">
          <ShoppingBag size={48} className="text-gray-300" />
        </div>
        <h3 className="text-gray-500 mb-2">Orden vacía</h3>
        <p className="text-gray-400 text-sm">Agrega productos para comenzar tu orden</p>
      </div>
    );
  }
  
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-4 border-b border-gray-100">
        <h2 className="text-lg font-medium text-gray-800">Resumen de la Orden</h2>
      </div>
      
      <div className="divide-y divide-gray-100">
        {currentOrder.items.map(item => (
          <div key={item.codigo} className="p-4 flex justify-between items-center">
            <div className="flex-1">
              <h3 className="font-medium text-gray-800">{item.descripcion}</h3>
              <div className="text-primary font-medium mt-1">{formatPrice(item.precio)}</div>
            </div>
            
            <div className="flex items-center space-x-3">
              <div className="flex items-center">
                <button
                  onClick={() => updateQuantity(item.codigo, item.cantidad - 1)}
                  className="p-1 rounded-full hover:bg-gray-100"
                >
                  <Minus size={16} className="text-gray-500" />
                </button>
                
                <span className="w-8 text-center">{item.cantidad}</span>
                
                <button
                  onClick={() => updateQuantity(item.codigo, item.cantidad + 1)}
                  className="p-1 rounded-full hover:bg-gray-100"
                >
                  <Plus size={16} className="text-gray-500" />
                </button>
              </div>
              
              <button
                onClick={() => removeFromOrder(item.codigo)}
                className="p-1 rounded-full hover:bg-red-100 text-red-500"
                aria-label="Remove item"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>
      
      <div className="bg-gray-50 p-4">
        <div className="mb-4">
          <label htmlFor="customerName" className="block text-sm font-medium text-gray-700 mb-1">
            Nombre del Cliente
          </label>
          <input
            type="text"
            id="customerName"
            value={customerName}
            onChange={(e) => {
              setCustomerNameLocal(e.target.value);
              setCustomerName(e.target.value);
              setShowNameError(false);
            }}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${
              showNameError ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="Ingrese el nombre del cliente"
          />
          {showNameError && (
            <p className="mt-1 text-sm text-red-500">
              Por favor ingrese el nombre del cliente
            </p>
          )}
        </div>

        <div className="mb-4">
          <label htmlFor="paymentMethod" className="block text-sm font-medium text-gray-700 mb-1">
            Método de Pago
          </label>
          <select
            id="paymentMethod"
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethodLocal(e.target.value as PaymentMethod);
              setPaymentMethod(e.target.value as PaymentMethod);
            }}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          >
            <option value="Efectivo">Efectivo</option>
            <option value="Mercado Pago">Mercado Pago</option>
            <option value="Cuenta DNI">Cuenta DNI</option>
            <option value="Tarj. de Debito">Tarj. de Débito</option>
            <option value="Tarj. de Crédito">Tarj. de Crédito</option>
            <option value="Otros">Otros</option>
          </select>
        </div>

        <div className="flex justify-between items-center mb-4">
          <span className="font-medium">Total</span>
          <span className="text-xl font-semibold text-primary">{formatPrice(currentOrder.total)}</span>
        </div>
        
        <button
          onClick={handleCompleteOrder}
          disabled={isSubmitting || currentOrder.items.length === 0}
          className={`w-full py-2 px-4 rounded-md font-medium text-white transition-colors ${
            isSubmitting
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-primary hover:bg-primary-dark'
          }`}
        >
          {isSubmitting ? 'Procesando...' : 'Completar Orden'}
        </button>
        
        {orderComplete && (
          <div className="mt-4 p-3 bg-green-100 text-green-800 rounded-md text-sm text-center">
            ¡Orden completada con éxito! Ver en Mostrador
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderSummary