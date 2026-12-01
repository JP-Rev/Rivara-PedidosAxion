import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingCart, ClipboardList, LogOut, Archive, LogIn, Tag } from 'lucide-react';
import { useOrder } from '../context/OrderContext';
import { homeFor, useAuth } from '../context/AuthContext';

const NavLink: React.FC<{ to: string; icon: React.ReactNode; label: string; badge?: number }> = ({
  to, icon, label, badge,
}) => {
  const { pathname } = useLocation();
  const active = pathname === to;
  return (
    <Link
      to={to}
      className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors ${
        active ? 'bg-white/15 text-white font-medium' : 'text-white/85 hover:text-white'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
      {!!badge && (
        <span className="bg-accent text-white text-xs font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">
          {badge}
        </span>
      )}
    </Link>
  );
};

const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const { currentOrder } = useOrder();
  const { user, isAdmin, logout } = useAuth();
  const itemCount = currentOrder.items.reduce((sum, item) => sum + item.cantidad, 0);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="bg-primary text-white shadow-md">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-between items-center gap-4">
          <Link to={homeFor(user)} className="text-xl font-bold tracking-tight">
            AXION
          </Link>

          <nav className="flex items-center gap-2 sm:gap-4">
            {user && !isAdmin && (
              <>
                <NavLink to="/" icon={<ShoppingCart size={20} />} label="Pedido" badge={itemCount} />
                <NavLink to="/prices" icon={<Tag size={20} />} label="Precios" />
              </>
            )}

            {isAdmin && (
              <>
                <NavLink to="/counter" icon={<ClipboardList size={20} />} label="Órdenes" />
                <NavLink to="/processed" icon={<Archive size={20} />} label="Procesadas" />
              </>
            )}

            {user ? (
              <div className="flex items-center gap-2 pl-2 sm:pl-4 border-l border-white/20">
                <span className="hidden md:inline text-sm text-white/80 max-w-[10rem] truncate" title={user.email}>
                  {user.name}
                </span>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-white/85 hover:text-white"
                  title="Cerrar sesión"
                >
                  <LogOut size={20} />
                </button>
              </div>
            ) : (
              <NavLink to="/login" icon={<LogIn size={20} />} label="Ingresar" />
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
