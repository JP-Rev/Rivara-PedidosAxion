import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Footer: React.FC = () => {
  const { user, isAdmin } = useAuth();

  return (
    <footer className="bg-gray-100 mt-auto">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-center items-center text-sm text-gray-500">
          {user && !isAdmin ? (
            <Link to="/prices" className="text-gray-600 hover:text-primary transition-colors">
              Lista de Precios
            </Link>
          ) : (
            <span>Axion Pedidos</span>
          )}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
