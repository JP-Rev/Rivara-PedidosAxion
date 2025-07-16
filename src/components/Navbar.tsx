import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingCart, ClipboardList, LogOut, Archive, LogIn } from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { useAuth } from '../context/AuthContext';

const Navbar: React.FC = () => {
  const location = useLocation();
  const { currentOrder } = useOrder();
  const { isAuthenticated, logout } = useAuth();
  const itemCount = currentOrder.items.reduce((sum, item) => sum + item.cantidad, 0);
  
  return (
    <header className="bg-primary text-white shadow-md">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Link to="/" className="text-xl font-bold tracking-tight">
              AXION
            </Link>
          </div>
          
          <nav className="flex items-center space-x-6">
            <Link
              to="/"
              className={`flex items-center space-x-1 ${
                location.pathname === '/' ? 'text-white font-medium' : 'text-white/90'
              }`}
            >
              <ShoppingCart size={20} />
              <span> </span>
              {itemCount > 0 && (
                <span className="bg-accent text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </Link>
            
            {isAuthenticated ? (
              <>
                <Link
                  to="/counter"
                  className={`flex items-center space-x-1 ${
                    location.pathname === '/counter' ? 'text-white font-medium' : 'text-white/90'
                  }`}
                >
                  <ClipboardList size={20} />
                  <span>Cobro</span>
                </Link>

                <Link
                  to="/processed"
                  className={`flex items-center space-x-1 ${
                    location.pathname === '/processed' ? 'text-white font-medium' : 'text-white/90'
                  }`}
                >
                  <Archive size={20} />
                  <span>Procesadas</span>
                </Link>

                <button
                  onClick={logout}
                  className="flex items-center space-x-1 text-white/90"
                >
                  <LogOut size={20} />
                  <span> </span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className={`flex items-center space-x-1 ${
                  location.pathname === '/login' ? 'text-white font-medium' : 'text-white/90'
                }`}
              >
                <LogIn size={20} />
                <span>Ingresar</span>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Navbar;