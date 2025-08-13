import React, { useEffect, useState } from 'react';
import { ShoppingCart } from 'lucide-react';

const SplashScreen: React.FC = () => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-primary flex items-center justify-center z-50">
      <div className="text-center">
        <div className="animate-bounce mb-4">
          <ShoppingCart size={64} className="text-white" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">AXION</h1>
        <p className="text-white/80">Hace tu Pedido</p>
      </div>
    </div>
  );
};

export default SplashScreen;