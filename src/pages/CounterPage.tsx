import React, { useState } from 'react';
import { useOrder } from '../context/OrderContext';
import { useProducts } from '../context/ProductContext';
import { formatPrice } from '../utils/formatters';
import { formatDate } from '../utils/formatters';
import { Clock, ChevronDown, ChevronUp, Check, RefreshCw, XCircle, ShieldCheck, ShieldX, Edit2, Save, X, Printer, Plus, Minus, Calendar } from 'lucide-react';

const CounterPage: React.FC = () => {
  const { orders: allOrders, markOrderAsProcessed, authorizeOrder, rejectOrder, updateOrder } = useOrder();
  const { refreshProducts } = useProducts();
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [editingOrder, setEditingOrder] = useState<string | null>(null);
  const [editedItems, setEditedItems] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showAllDates, setShowAllDates] = useState(false);

  // Filtrar órdenes para ocultar las rechazadas y por fecha
  const orders = allOrders.filter(order => {
    if (order.authorizationStatus === 'rejected') return false;
    
    if (showAllDates) return true;
    
    const orderDate = new Date(order.timestamp).toISOString().split('T')[0];
    return orderDate === selectedDate;
  });

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 1) + '>';
  };

  const generateThermalTicket = (order: any) => {
    // Función para centrar texto en 32 caracteres (ancho típico de impresora térmica)
    const centerText = (text: string, width: number = 32) => {
      const padding = Math.max(0, Math.floor((width - text.length) / 2));
      return ' '.repeat(padding) + text;
    };

    // Función para justificar texto (izquierda y derecha)
    const justifyText = (left: string, right: string, width: number = 32) => {
      const totalPadding = width - left.length - right.length;
      const padding = Math.max(1, totalPadding);
      return left + ' '.repeat(padding) + right;
    };

    // Función para truncar texto si es muy largo
    const truncateText = (text: string, maxLength: number) => {
      return text.length > maxLength ? text.substring(0, maxLength - 1) + '>' : text;
    };

    // Generar el contenido del ticket
    let ticketContent = '';
    
    // Header
    ticketContent += centerText('AXION') + '\n';
    ticketContent += '================================\n';
    ticketContent += centerText(`MESA: ${truncateText(order.customerName, 20)}`) + '\n';
    ticketContent += centerText(`FECHA: ${formatDate(order.timestamp)}`) + '\n';
    ticketContent += '================================\n';
    ticketContent += '\n';
    
    // Items
    ticketContent += centerText('PEDIDO') + '\n';
    ticketContent += '--------------------------------\n';
    
    order.items.forEach((item: any) => {
      const itemLine = `${item.cantidad}x ${truncateText(item.descripcion, 20)}`;
      const priceText = formatPrice(item.precio * item.cantidad);
      
      // Si la línea es muy larga, dividirla
      if (itemLine.length + priceText.length > 30) {
        ticketContent += itemLine + '\n';
        ticketContent += justifyText('', priceText) + '\n';
      } else {
        ticketContent += justifyText(itemLine, priceText) + '\n';
      }
    });
    
    // Total
    ticketContent += '--------------------------------\n';
    ticketContent += justifyText('TOTAL:', formatPrice(order.total)) + '\n';
    ticketContent += '================================\n';
    ticketContent += '\n';
    ticketContent += centerText('¡Gracias por su compra!') + '\n';
    ticketContent += '================================\n';
    ticketContent += '\n';
    ticketContent += '\n';
    ticketContent += '\n'; // Líneas extra para corte de papel

    // Crear ventana de impresión
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Ticket - ${order.customerName}</title>
            <style>
              @media print {
                @page {
                  size: 80mm auto;
                  margin: 0;
                }
                body {
                  margin: 0;
                  padding: 5mm;
                }
              }
              body {
                font-family: 'Courier New', monospace;
                font-size: 12px;
                line-height: 1.2;
                white-space: pre-wrap;
                margin: 0;
                padding: 10px;
                background: white;
              }
            </style>
          </head>
          <body>${ticketContent}</body>
        </html>
      `);
      printWindow.document.close();
      
      // Esperar a que cargue y luego imprimir
      printWindow.onload = () => {
        printWindow.print();
        printWindow.close();
      };
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshProducts();
    setIsRefreshing(false);
  };

  const startEditing = (order: any) => {
    setEditingOrder(order.id);
    setEditedItems(order.items.map((item: any) => ({ ...item })));
  };

  const cancelEditing = () => {
    setEditingOrder(null);
    setEditedItems(null);
  };

  const saveChanges = async (orderId: string) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const total = editedItems.reduce((sum: number, item: any) => sum + (item.precio * item.cantidad), 0);
    
    await updateOrder(orderId, {
      ...order,
      items: editedItems,
      total
    });

    setEditingOrder(null);
    setEditedItems(null);
  };

  const updateItemQuantity = (index: number, newQuantity: number) => {
    if (newQuantity < 0) return;
    
    setEditedItems(editedItems.map((item: any, i: number) => 
      i === index ? { ...item, cantidad: newQuantity, subtotal: newQuantity * item.precio } : item
    ));
  };

  const getTodayOrdersCount = () => {
    const today = new Date().toISOString().split('T')[0];
    return allOrders.filter(order => {
      if (order.authorizationStatus === 'rejected') return false;
      const orderDate = new Date(order.timestamp).toISOString().split('T')[0];
      return orderDate === today;
    }).length;
  };

  const getSelectedDateOrdersCount = () => {
    return allOrders.filter(order => {
      if (order.authorizationStatus === 'rejected') return false;
      const orderDate = new Date(order.timestamp).toISOString().split('T')[0];
      return orderDate === selectedDate;
    }).length;
  };

  if (orders.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Mostrador</h1>
          <div className="flex items-center gap-4">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw size={20} className={`${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Actualizar Productos</span>
            </button>
          </div>
        </div>
        
        {/* Filtros de fecha */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6 max-w-lg mx-auto">
          <div className="flex items-center gap-4 mb-4">
            <Calendar size={20} className="text-gray-500" />
            <span className="font-medium text-gray-700">Filtrar por fecha:</span>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="radio"
                id="showAll"
                name="dateFilter"
                checked={showAllDates}
                onChange={() => setShowAllDates(true)}
                className="text-primary focus:ring-primary"
              />
              <label htmlFor="showAll" className="text-gray-700">
                Mostrar todas las fechas
              </label>
            </div>
            
            <div className="flex items-center gap-2">
              <input
                type="radio"
                id="specificDate"
                name="dateFilter"
                checked={!showAllDates}
                onChange={() => setShowAllDates(false)}
                className="text-primary focus:ring-primary"
              />
              <label htmlFor="specificDate" className="text-gray-700">
                Fecha específica:
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setShowAllDates(false);
                }}
                className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-sm p-8 max-w-lg mx-auto">
          <Clock size={48} className="mx-auto text-gray-300 mb-4" />
          <h2 className="text-xl font-medium text-gray-700 mb-2">
            {showAllDates ? 'No hay órdenes pendientes' : `No hay órdenes para ${selectedDate}`}
          </h2>
          <p className="text-gray-500">
            {showAllDates 
              ? 'Las órdenes completadas aparecerán aquí para su procesamiento'
              : 'Selecciona otra fecha o muestra todas las fechas'
            }
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Órdenes Pendientes</h1>
          <p className="text-gray-600 text-sm mt-1">
            {showAllDates 
              ? `Mostrando ${orders.length} órdenes de todas las fechas`
              : `Mostrando ${getSelectedDateOrdersCount()} órdenes del ${selectedDate}`
            }
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw size={20} className={`${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Actualizar Productos</span>
          </button>
        </div>
      </div>
      
      {/* Filtros de fecha */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6 max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-4">
          <Calendar size={20} className="text-gray-500" />
          <span className="font-medium text-gray-700">Filtrar por fecha:</span>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <input
              type="radio"
              id="showAll"
              name="dateFilter"
              checked={showAllDates}
              onChange={() => setShowAllDates(true)}
              className="text-primary focus:ring-primary"
            />
            <label htmlFor="showAll" className="text-gray-700">
              Todas las fechas
            </label>
          </div>
          
          <div className="flex items-center gap-2">
            <input
              type="radio"
              id="specificDate"
              name="dateFilter"
              checked={!showAllDates}
              onChange={() => setShowAllDates(false)}
              className="text-primary focus:ring-primary"
            />
            <label htmlFor="specificDate" className="text-gray-700">
              Fecha específica:
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setShowAllDates(false);
              }}
              className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          
          <div className="text-sm text-gray-500">
            Hoy: {getTodayOrdersCount()} órdenes
          </div>
        </div>
      </div>
      
      <div className="space-y-4 max-w-2xl mx-auto">
        {orders.map((order) => (
          <div key={order.id} className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-200 transform hover:-translate-y-1">
            <div className="p-4 border-b border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-gradient-to-r from-primary to-accent"></div>
                  <span className="text-xl font-bold text-gray-800">{order.customerName}</span>
                </div>
                <span className="text-xl font-bold text-primary bg-primary/10 px-3 py-1 rounded-full">{formatPrice(order.total)}</span>
              </div>
              
              <div className="flex flex-wrap gap-3 text-sm mb-4">
                <span className="px-4 py-2 bg-gradient-to-r from-gray-100 to-gray-50 rounded-full text-gray-700 font-medium border border-gray-200">
                  {new Intl.DateTimeFormat('es-AR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                  }).format(order.timestamp)}
                </span>
                <span className="px-4 py-2 bg-gradient-to-r from-primary/10 to-primary/5 rounded-full text-primary font-medium border border-primary/20">
                  {order.paymentMethod || 'Efectivo'}
                </span>
                <span className={`px-3 py-1 rounded-full ${
                  order.authorizationStatus === 'pending' ? 'bg-gradient-to-r from-yellow-100 to-yellow-50 text-yellow-800 border border-yellow-200 font-semibold' :
                  order.authorizationStatus === 'authorized' ? 'bg-gradient-to-r from-green-100 to-green-50 text-green-800 border border-green-200 font-semibold' :
                  'bg-gradient-to-r from-red-100 to-red-50 text-red-800 border border-red-200 font-semibold'
                }`}>
                  {order.authorizationStatus === 'pending' ? 'Pendiente' :
                   order.authorizationStatus === 'authorized' ? 'Autorizado' : 'Rechazado'}
                </span>
              </div>

              <button
                onClick={() => setSelectedOrder(selectedOrder === order.id ? null : order.id)}
                className="w-full text-left flex items-center justify-between text-gray-600 hover:text-primary transition-colors duration-200 font-medium"
              >
                <span>Ver detalles</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">{order.items.length} productos</span>
                  {selectedOrder === order.id ? <ChevronUp size={20} className="text-primary" /> : <ChevronDown size={20} />}
                </div>
              </button>
            </div>
            
            {selectedOrder === order.id && (
              <div className="p-6 bg-gradient-to-br from-gray-50 to-gray-100/50">
                <div className="space-y-4">
                  {editingOrder === order.id ? (
                    editedItems.map((item: any, index: number) => (
                      <div key={item.codigo} className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
                        <div className="flex-1">
                          <div className="font-semibold text-gray-800">{item.descripcion}</div>
                          <div className="text-sm text-primary font-medium">{formatPrice(item.precio)}</div>
                        </div>
                        <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-1">
                          <button
                            onClick={() => updateItemQuantity(index, item.cantidad - 1)}
                            className="p-2 rounded-lg hover:bg-white hover:shadow-sm transition-all"
                          >
                            <Minus size={16} className="text-red-500" />
                          </button>
                          <span className="w-8 text-center font-bold text-gray-800">{item.cantidad}</span>
                          <button
                            onClick={() => updateItemQuantity(index, item.cantidad + 1)}
                            className="p-2 rounded-lg hover:bg-white hover:shadow-sm transition-all"
                          >
                            <Plus size={16} className="text-green-500" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    order.items.map(item => (
                      <div key={item.codigo} className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
                        <div className="flex-1">
                          <div className="font-semibold text-gray-800">{item.descripcion}</div>
                          <div className="text-sm text-primary font-medium">{formatPrice(item.precio)}</div>
                        </div>
                        <div className="bg-gradient-to-r from-primary/20 to-primary/10 text-primary px-4 py-2 rounded-full text-sm font-bold border border-primary/20">
                          {item.cantidad}x
                        </div>
                      </div>
                    ))
                  )}
                </div>
                
                <div className="mt-6 space-y-3">
                  {editingOrder === order.id ? (
                    <div className="flex gap-3">
                      <button
                        onClick={() => saveChanges(order.id)}
                        className="flex-1 py-3 px-6 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                      >
                        <Save size={18} />
                        <span>Guardar</span>
                      </button>
                      <button
                        onClick={cancelEditing}
                        className="flex-1 py-3 px-6 bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-600 hover:to-gray-700 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                      >
                        <X size={18} />
                        <span>Cancelar</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {order.authorizationStatus === 'pending' && (
                        <>
                          <button
                            onClick={() => startEditing(order)}
                            className="w-full py-3 px-6 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                          >
                            <Edit2 size={18} />
                            <span>Editar</span>
                          </button>
                          <div className="flex gap-3">
                            <button 
                              onClick={() => authorizeOrder(order.id)}
                              className="flex-1 py-3 px-6 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                            >
                              <ShieldCheck size={18} />
                              <span>Autorizar</span>
                            </button>
                            <button 
                              onClick={() => rejectOrder(order.id)}
                              className="flex-1 py-3 px-6 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                            >
                              <ShieldX size={18} />
                              <span>Rechazar</span>
                            </button>
                          </div>
                        </>
                      )}
                      
                      {order.authorizationStatus === 'authorized' && (
                        <div className="flex gap-3">
                          <button 
                            onClick={() => markOrderAsProcessed(order.id)}
                            className="flex-1 py-3 px-6 bg-gradient-to-r from-primary to-primary-dark hover:from-primary-dark hover:to-primary text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                          >
                            <Check size={18} />
                            <span>Procesar</span>
                          </button>
                          <button
                            onClick={() => generateThermalTicket(order)}
                            className="flex-1 py-3 px-6 bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-600 hover:to-gray-700 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                          >
                            <Printer size={18} />
                            <span>Imprimir</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default CounterPage;