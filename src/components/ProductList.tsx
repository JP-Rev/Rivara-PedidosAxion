import React, { useState } from 'react';
import { Plus, Minus, Search } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { useOrder } from '../context/OrderContext';
import { formatPrice } from '../utils/formatters';

interface ProductListProps {
  categoryFilter: string;
}

const ProductList: React.FC<ProductListProps> = ({ categoryFilter }) => {
  const { getProductsByCategory, loading } = useProducts();
  const { addToOrder, updateQuantity, currentOrder } = useOrder();
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const products = getProductsByCategory(categoryFilter);

  const filteredProducts = products.filter(product =>
    product.descripcion.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.codigo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="bg-gray-200 h-12 rounded-md animate-pulse"></div>
      </div>
    );
  }

  const getItemCount = (codigo: string) => {
    const item = currentOrder.items.find(item => item.codigo === codigo);
    return item ? item.cantidad : 0;
  };

  return (
    <div>
      <div className="sticky top-[280px] z-10 bg-gray-50 pb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Buscar por descripción o código..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setIsDropdownOpen(true);
            }}
            onFocus={() => setIsDropdownOpen(true)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />

          {(isDropdownOpen || searchTerm) && (
            <div className="absolute left-0 right-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 max-h-[calc(100vh-400px)] overflow-y-auto z-50">
              {filteredProducts.length > 0 ? (
                filteredProducts.map(product => {
                  const itemCount = getItemCount(product.codigo);
                  return (
                    <div
                      key={product.codigo}
                      className="p-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 flex items-center justify-between"
                    >
                      <div className="flex-1 min-w-0 mr-4">
                        {/* Eliminado para que no se liste el código del producto */}
                        <h3 className="font-medium text-gray-800">{product.descripcion.replace(' 0.00', '')}</h3>
                        <span className="text-primary font-medium">{formatPrice(product.precio)}</span>
                      </div>

                      {itemCount > 0 ? (
                        <div className="flex items-center bg-gray-50 rounded-lg border border-gray-200">
                          <button
                            onClick={() => updateQuantity(product.codigo, Math.max(0, itemCount - 1))}
                            className="p-2 text-gray-500 hover:text-primary transition-colors"
                          >
                            <Minus size={16} />
                          </button>
                          <span className="w-8 text-center font-medium">{itemCount}</span>
                          <button
                            onClick={() => updateQuantity(product.codigo, itemCount + 1)}
                            className="p-2 text-gray-500 hover:text-primary transition-colors"
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            addToOrder({
                              codigo: product.codigo,
                              descripcion: product.descripcion.replace(' 0.00', ''),
                              precio: product.precio
                            });
                            setSearchTerm('');
                            setIsDropdownOpen(false);
                          }}
                          className="p-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
                        >
                          <Plus size={20} />
                        </button>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="p-3 text-center text-gray-500">
                  No se encontraron productos
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductList;