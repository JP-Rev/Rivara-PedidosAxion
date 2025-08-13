import React from 'react';
import { formatPrice } from '../utils/formatters';

interface OrderTicketProps {
  order: {
    id: string;
    customerName: string;
    items: Array<{
      cantidad: number;
      descripcion: string;
      precio: number;
    }>;
    total: number;
    timestamp: Date;
  };
}

const OrderTicket: React.FC<OrderTicketProps> = ({ order }) => {
  return (
    <div className="font-mono text-sm p-8" style={{ maxWidth: '300px' }}>
      <div className="text-center border-b border-dashed border-black pb-2">
        <div className="text-lg font-bold">AXION</div>
        <div>*********************************</div>
        <div>MESA: {order.customerName}</div>
        <div>FECHA: {new Intl.DateTimeFormat('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(order.timestamp)}</div>
        <div>*********************************</div>
      </div>

      <div className="mt-4">
        <div className="border-b border-dashed border-black pb-2">
          <div className="text-center font-bold mb-2">PEDIDO</div>
          {order.items.map((item, index) => (
            <div key={index} className="flex justify-between">
              <div className="flex-1">
                <div className="flex">
                  <span className="mr-2">{item.cantidad}x</span>
                  <span>{item.descripcion}</span>
                </div>
              </div>
              <div className="text-right">{formatPrice(item.precio * item.cantidad)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 text-right border-t border-dashed border-black pt-2">
        <div className="font-bold">
          TOTAL: {formatPrice(order.total)}
        </div>
      </div>

      <div className="mt-4 text-center">
        <div>*********************************</div>
        <div>¡Gracias por su compra!</div>
        <div>*********************************</div>
      </div>
    </div>
  );
};

export default OrderTicket;