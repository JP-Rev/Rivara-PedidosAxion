import React, { useState } from 'react';
import CategorySelector from '../components/CategorySelector';
import ProductList from '../components/ProductList';
import CartButton from '../components/CartButton';
import CartModal from '../components/CartModal';
import { useProducts } from '../context/ProductContext';

const OrderPage: React.FC = () => {
  const { categories, loading } = useProducts();
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  
  React.useEffect(() => {
    if (categories.length > 0 && !selectedCategory) {
      setSelectedCategory(categories[0]);
    }

    const timer = setTimeout(() => {
      setIsSplashVisible(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, [categories, selectedCategory]);
  
  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded-md w-48 mb-4"></div>
        <div className="space-y-6">
          <div>
            <div className="h-8 bg-gray-200 rounded-md w-full mb-4"></div>
            <div className="space-y-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-12 bg-gray-200 rounded-md"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="relative pb-20">
      <CategorySelector
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {/* Leyenda informativa */}
      <div className="mb-4 text-center text-gray-600 text-base">
        Selecciona los productos para agregarlos al carrito.
      </div>

      {selectedCategory && (
        <div className="mt-6">
          <h3 className="text-lg font-medium text-gray-800 mb-4">
            Productos en {selectedCategory}
          </h3>
          <ProductList categoryFilter={selectedCategory} />
        </div>
      )}

      <CartButton onClick={() => setIsCartOpen(true)} isVisible={!isSplashVisible} />
      <CartModal isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
};

export default OrderPage;