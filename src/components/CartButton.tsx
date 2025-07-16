import React from 'react';
import { ShoppingCart } from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { formatPrice } from '../utils/formatters';

interface CartButtonProps {
  onClick: () => void;
  isVisible: boolean;
}

const CartButton: React.FC<CartButtonProps> = ({ onClick, isVisible }) => {
  const { currentOrder } = useOrder();
  const itemCount = currentOrder.items.reduce((sum, item) => sum + item.cantidad, 0);

  if (!isVisible) return null;

  return (
    <button
      onClick={onClick}
      className="fixed bottom-16 right-4 bg-primary text-white rounded-full p-4 shadow-lg hover:bg-primary-dark transition-colors flex items-center space-x-2 z-50"
    >
      <div className="relative">
        <ShoppingCart size={24} />
        {itemCount > 0 && (
          <span className="absolute -top-2 -right-2 bg-accent text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
            {itemCount}
          </span>
        )}
      </div>
      <span className="font-medium">{formatPrice(currentOrder.total)}</span>
    </button>
  );
};

export default CartButton;