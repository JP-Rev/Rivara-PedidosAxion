import React, { useState } from 'react';
import { useEffect } from 'react';
import { useOrder } from '../context/OrderContext';
import { useProducts } from '../context/ProductContext';
import { formatPrice } from '../utils/formatters';
import { formatDate } from '../utils/formatters';
import { Clock, ChevronDown, ChevronUp, Check, RefreshCw, XCircle, ShieldCheck, ShieldX, Edit2, Save, X, Printer, Plus, Minus, Calendar, Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

const CounterPage: React.FC = () => {
  const { orders: allOrders, markOrderAsProcessed, authorizeOrder, rejectOrder, updateOrder, fetchOrders } = useOrder();
  const { refreshProducts, products, loading: productsLoading } = useProducts();
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [editingOrder, setEditingOrder] = useState<string | null>(null);
  const [editedItems, setEditedItems] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showAllDates, setShowAllDates] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showProductSearch, setShowProductSearch] = useState<string | null>(null);

  // Auto-refresh orders every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchOrders();
    }, 5000);

    return () => clearInterval(interval);
  }, [fetchOrders]);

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

  const generateTicketPDF = (order: any) => {
    // Calcular altura dinámica basada en el contenido
    const baseHeight = 80; // Altura base para header y footer
    const itemHeight = 8; // Altura aproximada por item (considerando wrapping)
    const maxItemsPerLine = 1; // Cada item ocupa al menos una línea
    
    // Calcular líneas adicionales por wrapping de texto largo
    const totalItemLines = order.items.reduce((total: number, item: any) => {
      const fullText = `${item.cantidad}x ${item.descripcion}`;
      const maxLength = 24;
      const lines = Math.ceil(fullText.length / maxLength);
      return total + Math.max(1, lines);
    }, 0);
    
    const calculatedHeight = baseHeight + (totalItemLines * itemHeight);
    const finalHeight = Math.max(150, calculatedHeight); // Mínimo 150mm
    
    const doc = new jsPDF({
      unit: 'mm',
      format: [80, finalHeight]
    });

    // Configure font
    doc.setFont('courier', 'normal');
    doc.setFontSize(10);

    // Header
    const centerX = doc.internal.pageSize.width / 2;
    doc.text('AXION', centerX, 10, { align: 'center' });
    doc.text('*********************************', centerX, 15, { align: 'center' });
    doc.text(`MESA: ${truncateText(order.customerName, 20)}`, centerX, 20, { align: 'center' });
    doc.text(`FECHA: ${formatDate(order.timestamp)}`, centerX, 25, { align: 'center' });
    doc.text('*********************************', centerX, 30, { align: 'center' });

    // Items
    let yPos = 40;
    doc.text('PEDIDO', centerX, yPos, { align: 'center' });
    yPos += 5;

    order.items.forEach((item: any) => {
      const fullText = `${item.cantidad}x ${item.descripcion}`;
      const maxWidth = 58; // Reducir significativamente el ancho para tickets de 80mm

      // Usar splitTextToSize con ancho muy reducido para evitar superposición
      const wrappedLines = doc.splitTextToSize(fullText, maxWidth);

      wrappedLines.forEach((line: string, index: number) => {
        const y = yPos + index * 5;
        
        // Verificar si necesitamos más espacio en la página
        if (y > doc.internal.pageSize.height - 30) {
          // Si nos quedamos sin espacio, extender la página
          const newHeight = doc.internal.pageSize.height + 50;
          doc.internal.pageSize.height = newHeight;
        }
        
        doc.text(line, 2, y); // Mover texto aún más a la izquierda

        // Solo mostrar el precio en la primera línea del item
        if (index === 0) {
          doc.text(formatPrice(item.precio * item.cantidad), 78, y, { align: 'right' }); // Posición fija para el precio
        }
      });

      yPos += wrappedLines.length * 5;
    });

    // Add observations if they exist
    if (order.observations && order.observations.trim()) {
      yPos += 5;
      doc.text('*********************************', centerX, yPos, { align: 'center' });
      yPos += 5;
      doc.text('OBSERVACIONES:', centerX, yPos, { align: 'center' });
      yPos += 5;
      
      const obsLines = doc.splitTextToSize(order.observations, 70);
      obsLines.forEach((line: string) => {
        doc.text(line, centerX, yPos, { align: 'center' });
        yPos += 5;
      });
    }

    // Total
    yPos += 5;
    
    // Asegurar espacio para el footer
    const footerSpace = 25;
    if (yPos + footerSpace > doc.internal.pageSize.height) {
      doc.internal.pageSize.height = yPos + footerSpace;
    }
    
    doc.text('*********************************', centerX, yPos, { align: 'center' });
    yPos += 5;
    doc.text(`TOTAL: ${formatPrice(order.total)}`, 75, yPos, { align: 'right' });
    yPos += 5;
    doc.text('*********************************', centerX, yPos, { align: 'center' });
    yPos += 5;
    doc.text('¡Gracias por su compra!', centerX, yPos, { align: 'center' });
    yPos += 5;
    doc.text('*********************************', centerX, yPos, { align: 'center' });

    window.open(doc.output('bloburl'), '_blank');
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

  const addProductToOrder = (orderId: string, product: any) => {
    const existingItemIndex = editedItems.findIndex((item: any) => item.codigo === product.codigo);
    
    if (existingItemIndex >= 0) {
      // If product already exists, increase quantity
      updateItemQuantity(existingItemIndex, editedItems[existingItemIndex].cantidad + 1);
    } else {
      // Add new product
      setEditedItems([...editedItems, {
        codigo: product.codigo,
        descripcion: product.descripcion.replace(' 0.00', ''),
        precio: product.precio,
        cantidad: 1,
        subtotal: product.precio
      }]);
    }
    setSearchTerm('');
    setShowProductSearch(null);
  };

  const filteredProducts = products.filter(product =>
    searchTerm.length > 0 && (
      product.descripcion.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.codigo.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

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

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pendiente' },
      authorized: { bg: 'bg-green-100', text: 'text-green-800', label: 'Autorizado' },
      rejected: { bg: 'bg-red-100', text: 'text-red-800', label: 'Rechazado' }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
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
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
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
      
      {/* Tabla de órdenes */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Cliente
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Hora
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pago
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {orders.map((order) => (
                <React.Fragment key={order.id}>
                  <tr className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-2 h-2 rounded-full bg-primary mr-3"></div>
                        <div className="text-sm font-medium text-gray-900">
                          {order.customerName}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Intl.DateTimeFormat('es-AR', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false
                      }).format(order.timestamp)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {order.paymentMethod || 'Efectivo'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {getStatusBadge(order.authorizationStatus)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-semibold text-primary">
                      {formatPrice(order.total)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {order.items.length} productos
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(selectedOrder === order.id ? null : order.id)}
                          className="text-primary hover:text-primary-dark transition-colors"
                        >
                          {selectedOrder === order.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                        
                        {order.authorizationStatus === 'pending' && (
                          <>
                            <button
                              onClick={() => authorizeOrder(order.id)}
                              className="text-green-600 hover:text-green-700 transition-colors"
                              title="Autorizar"
                            >
                              <ShieldCheck size={18} />
                            </button>
                            <button
                              onClick={() => rejectOrder(order.id)}
                              className="text-red-600 hover:text-red-700 transition-colors"
                              title="Rechazar"
                            >
                              <ShieldX size={18} />
                            </button>
                            <button
                              onClick={() => startEditing(order)}
                              className="text-blue-600 hover:text-blue-700 transition-colors"
                              title="Editar"
                            >
                              <Edit2 size={18} />
                            </button>
                          </>
                        )}
                        
                        {order.authorizationStatus === 'authorized' && (
                          <>
                            <button
                              onClick={() => rejectOrder(order.id)}
                              className="text-red-600 hover:text-red-700 transition-colors"
                              title="Rechazar"
                            >
                              <ShieldX size={18} />
                            </button>
                            <button
                              onClick={() => markOrderAsProcessed(order.id)}
                              className="text-primary hover:text-primary-dark transition-colors"
                              title="Procesar"
                            >
                              <Check size={18} />
                            </button>
                            <button
                              onClick={() => generateTicketPDF(order)}
                              className="text-gray-600 hover:text-gray-700 transition-colors"
                              title="Imprimir"
                            >
                              <Printer size={18} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  
                  {/* Fila expandible con detalles */}
                  {selectedOrder === order.id && (
                    <tr>
                      <td colSpan={7} className="px-4 py-4 bg-gray-50">
                        <div className="bg-white rounded-lg overflow-hidden">
                          <div className="px-4 py-3 bg-gray-100 border-b">
                            <h4 className="font-medium text-gray-800">Detalles del pedido</h4>
                          </div>
                          
                          {editingOrder === order.id ? (
                            <div className="p-4">
                              <div className="overflow-x-auto">
                                <table className="w-full">
                                  <thead className="bg-gray-50">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Código</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Descripción</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Precio Unit.</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-200">
                                    {editedItems.map((item: any, index: number) => (
                                      <tr key={item.codigo} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 text-sm text-gray-500">{item.codigo}</td>
                                        <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.descripcion}</td>
                                        <td className="px-4 py-3 text-sm text-primary font-medium">{formatPrice(item.precio)}</td>
                                        <td className="px-4 py-3">
                                          <div className="flex items-center bg-gray-100 rounded-lg w-fit">
                                            <button
                                              onClick={() => updateItemQuantity(index, item.cantidad - 1)}
                                              className="p-2 hover:bg-gray-200 rounded-l-lg transition-colors"
                                            >
                                              <Minus size={16} className="text-red-500" />
                                            </button>
                                            <span className="w-12 text-center font-medium">{item.cantidad}</span>
                                            <button
                                              onClick={() => updateItemQuantity(index, item.cantidad + 1)}
                                              className="p-2 hover:bg-gray-200 rounded-r-lg transition-colors"
                                            >
                                              <Plus size={16} className="text-green-500" />
                                            </button>
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 text-sm font-semibold text-primary">
                                          {formatPrice(item.precio * item.cantidad)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              
                              <div className="flex gap-3 pt-4 border-t mt-4">
                                <button
                                  onClick={() => saveChanges(order.id)}
                                  className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors"
                                >
                                  <Save size={16} />
                                  <span>Guardar</span>
                                </button>
                                <button
                                  onClick={cancelEditing}
                                  className="flex items-center gap-2 px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
                                >
                                  <X size={16} />
                                  <span>Cancelar</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full">
                                <thead className="bg-gray-50">
                                  <tr>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Código</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Descripción</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Precio Unit.</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Cantidad</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Acciones</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                  {order.items.map(item => (
                                    <tr key={item.codigo} className="hover:bg-gray-50">
                                      <td className="px-4 py-3 text-sm text-gray-500">{item.codigo}</td>
                                      <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.descripcion}</td>
                                      <td className="px-4 py-3 text-sm text-primary font-medium">{formatPrice(item.precio)}</td>
                                      <td className="px-4 py-3">
                                        <span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium">
                                          {item.cantidad}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-sm font-semibold text-primary">
                                        {formatPrice(item.precio * item.cantidad)}
                                      </td>
                                      <td className="px-4 py-3">
                                        <button
                                          onClick={() => setEditedItems(editedItems.filter((_: any, i: number) => i !== index))}
                                          className="text-red-600 hover:text-red-700 transition-colors"
                                          title="Eliminar producto"
                                        >
                                          <X size={16} />
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                          
                          {/* Add product section - solo mostrar en modo edición */}
                          {editingOrder === order.id && (
                            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                              <div className="flex items-center gap-2 mb-2">
                                <Plus size={16} className="text-green-500" />
                                <span className="font-medium text-gray-700">Agregar producto</span>
                              </div>
                              
                              <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                  type="text"
                                  placeholder="Buscar producto por descripción o código..."
                                  value={searchTerm}
                                  onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                  }}
                                  onFocus={() => {
                                    setShowProductSearch(order.id);
                                  }}
                                  onBlur={() => {
                                    // Delay para permitir click en productos
                                    setTimeout(() => {
                                      if (document.activeElement?.tagName !== 'DIV') {
                                        setShowProductSearch(null);
                                      }
                                    }, 200);
                                  }}
                                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                                />
                                
                                {showProductSearch === order.id && !productsLoading && (
                                  <div className="absolute left-0 right-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 max-h-48 overflow-y-auto z-50">
                                    {filteredProducts.length > 0 ? (
                                      filteredProducts.slice(0, 10).map(product => (
                                        <div
                                          key={product.codigo}
                                          onMouseDown={(e) => e.preventDefault()} // Prevenir que se pierda el foco
                                          onClick={() => addProductToOrder(order.id, product)}
                                          className="p-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 cursor-pointer"
                                        >
                                          <div className="font-medium text-gray-800 text-sm">{product.descripcion.replace(' 0.00', '')}</div>
                                          <div className="text-xs text-gray-500">{product.codigo} - {formatPrice(product.precio)}</div>
                                        </div>
                                      ))
                                    ) : (
                                      searchTerm.length > 0 && (
                                      <div className="p-3 text-center text-gray-500 text-sm">
                                        No se encontraron productos
                                      </div>
                                      )
                                    )}
                                    {productsLoading && (
                                      <div className="p-3 text-center text-gray-500 text-sm">
                                        Cargando productos...
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CounterPage;