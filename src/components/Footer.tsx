import React from 'react';
import { Link } from 'react-router-dom';

const Footer: React.FC = () => {
  return (
    <footer className="bg-gray-100 mt-auto">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-center items-center">
          <Link
            to="/prices"
            className="text-gray-600 hover:text-primary transition-colors"
          >
            Lista de Precios
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;