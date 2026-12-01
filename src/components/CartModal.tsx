import React, { useEffect, useState } from 'react';
import { X, Plus, Minus, Trash2 } from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../utils/formatters';
import type { PaymentMethod } from '../context/OrderContext';

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CartModal: React.FC<CartModalProps> = ({ isOpen, onClose }) => {
  const {
    currentOrder,
    removeFromOrder,
    updateQuantity,
    completeOrder,
    setCustomerName,
    setPaymentMethod,
    setObservations
  } = useOrder();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [customerName, setCustomerNameLocal] = useState('');
  const [paymentMethod, setPaymentMethodLocal] = useState<PaymentMethod>('Efectivo');
  const [observations, setObservationsLocal] = useState('');
  const [showNameError, setShowNameError] = useState(false);
  const { user } = useAuth();

  // Precarga el nombre del usuario logueado (se puede cambiar)
  useEffect(() => {
    if (isOpen && !customerName && user?.name) setCustomerNameLocal(user.name);
  }, [isOpen, user]);

  const handleCompleteOrder = async () => {
    if (currentOrder.items.length === 0) return;
    if (!customerName.trim()) {
      setShowNameError(true);
      return;
    }
    
    setIsSubmitting(true);
    try {
      await completeOrder(customerName.toUpperCase(), paymentMethod, observations);
      setOrderComplete(true);
      setCustomerNameLocal('');
      setObservationsLocal('');
      setShowNameError(false);
      
      setTimeout(() => {
        setOrderComplete(false);
        onClose();
      }, 3000);
    } catch (error) {
      console.error("Error completing order:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
      <div className="bg-white w-full max-w-lg rounded-lg shadow-xl max-h-[90vh] flex flex-col">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center">
          <h2 className="text-lg font-medium text-gray-800">Tu Pedido</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100 text-gray-500"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {orderComplete ? (
            <div className="flex items-center justify-center h-full">
              <div className="p-6 bg-green-50 border border-green-200 rounded-md text-center shadow-md w-full">
                <p className="text-green-600 text-lg font-medium">
                  ¡Su pedido ha sido procesado exitosamente!
                </p>
              </div>
            </div>
          ) : currentOrder.items.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              Tu carrito está vacío
            </div>
          ) : (
            <div className="space-y-4">
              {currentOrder.items.map(item => (
                <div key={item.codigo} className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex flex-col">
                      <span className="text-sm text-gray-500">{item.codigo}</span>
                      <h3 className="font-medium text-gray-800">{item.descripcion}</h3>
                      <div className="text-primary font-medium">{formatPrice(item.precio)}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center bg-gray-50 rounded-lg border border-gray-200">
                      <button
                        onClick={() => updateQuantity(item.codigo, Math.max(0, item.cantidad - 1))}
                        className="p-2 text-gray-500 hover:text-primary transition-colors"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-8 text-center font-medium">{item.cantidad}</span>
                      <button
                        onClick={() => updateQuantity(item.codigo, item.cantidad + 1)}
                        className="p-2 text-gray-500 hover:text-primary transition-colors"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    
                    <button
                      onClick={() => removeFromOrder(item.codigo)}
                      className="p-1 rounded-full hover:bg-red-100 text-red-500"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {currentOrder.items.length > 0 && !orderComplete && (
          <div className="border-t border-gray-100 p-4">
            <div className="mb-4">
              <label htmlFor="customerName" className="block text-sm font-medium text-gray-700 mb-1">
                Nombre del Cliente
              </label>
              <input
                type="text"
                id="customerName"
                value={customerName}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase();
                  setCustomerNameLocal(value);
                  setCustomerName(value);
                  setShowNameError(false);
                }}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${
                  showNameError ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="INGRESE EL NOMBRE DEL CLIENTE"
                style={{ textTransform: 'uppercase' }}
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

            <div className="mb-4">
              <label htmlFor="observations" className="block text-sm font-medium text-gray-700 mb-1">
                Observaciones (opcional)
              </label>
              <textarea
                id="observations"
                value={observations}
                onChange={(e) => {
                  setObservationsLocal(e.target.value);
                  setObservations(e.target.value);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                rows={3}
                placeholder="Escriba aquí cualquier observación especial para el pedido..."
              />
            </div>

            <div className="flex justify-between items-center mb-4">
              <span className="font-medium">Total</span>
              <span className="text-xl font-semibold text-primary">
                {formatPrice(currentOrder.total)}
              </span>
            </div>

            <button
              onClick={handleCompleteOrder}
              disabled={isSubmitting}
              className={`w-full py-2 px-4 rounded-md font-medium text-white transition-colors ${
                isSubmitting
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-primary hover:bg-primary-dark'
              }`}
            >
              {isSubmitting ? 'Procesando...' : 'Completar Orden'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartModal;