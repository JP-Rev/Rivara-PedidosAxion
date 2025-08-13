import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { formatPrice } from '../utils/formatters';

const PriceListPage: React.FC = () => {
  const { priceListProducts, loading } = useProducts();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProducts = priceListProducts.filter(product =>
    product.descripcion.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.codigo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-10 bg-gray-200 rounded-lg w-full max-w-md"></div>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-16 bg-gray-200 rounded-lg"></div>
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Lista de Precios</h1>
      
      <div className="sticky top-0 bg-gray-50 pt-4 pb-2 z-10">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Buscar por descripción o código..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm">
        <div className="grid grid-cols-1 divide-y divide-gray-100">
          {filteredProducts.map((product) => (
            <div key={product.codigo} className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-medium text-gray-800">{product.descripcion}</h3>
                  <span className="text-sm text-gray-500">Código: {product.codigo}</span>
                </div>
                <span className="text-lg font-semibold text-primary">
                  {formatPrice(product.precio)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PriceListPage;