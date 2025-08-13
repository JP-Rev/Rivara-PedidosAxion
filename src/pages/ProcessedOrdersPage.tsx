import React from 'react';
import { useOrder } from '../context/OrderContext';
import { formatPrice, formatDate } from '../utils/formatters';
import { Archive, ChevronDown, ChevronUp } from 'lucide-react';

const ProcessedOrdersPage: React.FC = () => {
  const { processedOrders } = useOrder();
  const [selectedOrder, setSelectedOrder] = React.useState<string | null>(null);

  if (processedOrders.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Órdenes Procesadas</h1>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-8 max-w-lg mx-auto">
          <Archive size={48} className="mx-auto text-gray-300 mb-4" />
          <h2 className="text-xl font-medium text-gray-700 mb-2">No hay órdenes procesadas</h2>
          <p className="text-gray-500">Las órdenes procesadas aparecerán aquí</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Órdenes Procesadas</h1>
      </div>

      <div className="space-y-4 max-w-2xl mx-auto">
        {processedOrders.map((order) => (
          <div key={order.id} className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <span className="text-lg font-semibold text-gray-800">{order.customerName}</span>
                <span className="text-lg font-bold text-primary">{formatPrice(order.total)}</span>
              </div>
              
              <div className="flex flex-wrap gap-2 text-sm mb-3">
                <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">
                  Pedido: {new Intl.DateTimeFormat('es-AR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                  }).format(order.timestamp)}
                </span>
                {order.processedAt && (
                  <span className="px-3 py-1 bg-green-100 rounded-full text-green-600">
                    Procesado: {new Intl.DateTimeFormat('es-AR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false
                    }).format(order.processedAt)}
                  </span>
                )}
                <span className="px-3 py-1 bg-primary/10 rounded-full text-primary">
                  {order.paymentMethod}
                </span>
                <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full">
                  Procesada
                </span>
              </div>

              <button
                onClick={() => setSelectedOrder(selectedOrder === order.id ? null : order.id)}
                className="w-full text-left flex items-center justify-between text-gray-600 hover:text-gray-800"
              >
                <span>Ver detalles</span>
                {selectedOrder === order.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
            </div>

            {selectedOrder === order.id && (
              <div className="p-4 bg-gray-50">
                <div className="space-y-3">
                  {order.items.map(item => (
                    <div key={item.codigo} className="flex items-center justify-between bg-white p-3 rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium">{item.descripcion}</div>
                        <div className="text-sm text-gray-500">{formatPrice(item.precio)}</div>
                      </div>
                      <div className="bg-primary/10 text-primary px-2 py-1 rounded-full text-sm">
                        {item.cantidad}x
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default ProcessedOrdersPage;