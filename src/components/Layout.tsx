import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Archive, ClipboardList, Home, LogOut, Menu, Package, ShoppingBag, Tag, Users, UtensilsCrossed, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOrder } from '../context/OrderContext';
import { localIso } from '../utils/formatters';
import CartSheet from './CartSheet';
import mark from '../assets/axion-mark.png';
import logo from '../assets/axion-logo.png';

// ---------- estado global del carrito (abrir/cerrar desde cualquier pantalla) ----------
const CartUI = createContext<{ open: () => void }>({ open: () => {} });
export const useCartUI = () => useContext(CartUI);

interface MenuItem { to: string; label: string; icon: React.ReactNode; badge?: number }

const TITULOS: Record<string, [string, string]> = {
  '/': ['Axion energy', 'Hacé tu pedido'],
  '/pedido': ['Axion energy', 'Todos los productos'],
  '/prices': ['Axion energy', 'Lista de precios'],
  '/counter': ['Panel del personal', 'Órdenes'],
  '/processed': ['Panel del personal', 'Órdenes procesadas'],
  '/productos': ['Panel del personal', 'Productos'],
  '/usuarios': ['Panel del personal', 'Usuarios'],
};

const Splash: React.FC = () => {
  const [visible, setVisible] = useState(() => {
    try { return !sessionStorage.getItem('pa_splash'); } catch { return false; }
  });
  useEffect(() => {
    if (!visible) return;
    try { sessionStorage.setItem('pa_splash', '1'); } catch { /* modo privado */ }
    const t = window.setTimeout(() => setVisible(false), 1800);
    return () => window.clearTimeout(t);
  }, [visible]);
  if (!visible) return null;
  return (
    <div onClick={() => setVisible(false)} className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center">
      <img src={logo} alt="Axion energy" className="w-[170px] h-auto" />
      <div className="mt-[22px] text-[15px] font-bold text-primary tracking-[0.08em] uppercase">Hacé tu pedido</div>
    </div>
  );
};

const Drawer: React.FC<{ open: boolean; onClose: () => void; items: MenuItem[] }> = ({ open, onClose, items }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const salir = async () => {
    onClose();
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={`fixed inset-0 z-[55] ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-ink/40 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} />
      <nav
        aria-label="Menú principal"
        className={`absolute left-0 top-0 bottom-0 w-[300px] max-w-[85vw] bg-white flex flex-col shadow-nav transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <img src={logo} alt="Axion energy" className="w-[76px] h-auto" />
          <button onClick={onClose} aria-label="Cerrar menú" className="w-11 h-11 rounded-full bg-field flex items-center justify-center">
            <X size={20} />
          </button>
        </div>
        {user && (
          <div className="mx-5 mb-3 p-4 rounded-2xl bg-cream">
            <div className="text-[15px] font-extrabold truncate">{user.name}</div>
            <div className="text-[13px] text-muted truncate">{user.email}</div>
            {user.role === 'admin' && (
              <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary text-white">Mostrador</span>
            )}
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-3">
          {items.map((it) => {
            const activo = pathname === it.to;
            return (
              <Link
                key={it.to}
                to={it.to}
                onClick={onClose}
                className={`flex items-center gap-3.5 h-14 px-3 rounded-2xl text-[15px] font-bold ${
                  activo ? 'bg-tint text-primary' : 'text-ink hover:bg-field hover:text-ink'
                }`}
              >
                <span className="w-6 flex justify-center">{it.icon}</span>
                <span className="flex-1">{it.label}</span>
                {!!it.badge && (
                  <span className="min-w-6 h-6 px-1.5 rounded-full bg-accent text-white text-xs font-extrabold flex items-center justify-center">
                    {it.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
        <div className="p-3 pb-[calc(12px+env(safe-area-inset-bottom))] border-t border-line-soft">
          <button onClick={salir} className="w-full flex items-center gap-3.5 h-14 px-3 rounded-2xl text-[15px] font-bold text-danger hover:bg-danger-bg">
            <span className="w-6 flex justify-center"><LogOut size={20} /></span>
            Cerrar sesión
          </button>
        </div>
      </nav>
    </div>
  );
};

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin } = useAuth();
  const { cartCount, orders } = useOrder();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  // Cerrar menu y carrito al cambiar de pantalla
  useEffect(() => { setMenuOpen(false); setCartOpen(false); }, [pathname]);

  const hoy = localIso(new Date());
  const pendientesHoy = orders.filter(
    (o) => o.authorizationStatus !== 'rejected' && localIso(o.timestamp) === hoy,
  ).length;

  const items: MenuItem[] = isAdmin
    ? [
        { to: '/counter', label: 'Órdenes', icon: <ClipboardList size={20} />, badge: pendientesHoy },
        { to: '/processed', label: 'Procesadas', icon: <Archive size={20} /> },
        { to: '/productos', label: 'Productos', icon: <Package size={20} /> },
        { to: '/usuarios', label: 'Usuarios', icon: <Users size={20} /> },
      ]
    : [
        { to: '/', label: 'Inicio', icon: <Home size={20} /> },
        { to: '/pedido', label: 'Hacer pedido', icon: <UtensilsCrossed size={20} />, badge: cartCount },
        { to: '/prices', label: 'Lista de precios', icon: <Tag size={20} /> },
      ];

  // Pantallas de ingreso/registro: sin menu
  if (!user) {
    return (
      <div className="min-h-dvh bg-white flex flex-col">
        <Splash />
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  const [kicker, sub] = TITULOS[pathname] ?? ['Axion energy', ''];

  return (
    <CartUI.Provider value={{ open: () => setCartOpen(true) }}>
      <div className="min-h-dvh bg-white flex flex-col">
        <Splash />
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md">
          <div className="max-w-[1120px] mx-auto h-[76px] flex items-center gap-3.5 px-5">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menú"
              aria-expanded={menuOpen}
              className="relative w-[46px] h-[46px] rounded-full bg-field flex items-center justify-center text-ink flex-none hover:bg-tint hover:text-primary"
            >
              <Menu size={20} strokeWidth={2.25} />
              {isAdmin && pendientesHoy > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-accent border-2 border-white" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-accent">{kicker}</div>
              <div className="text-[15px] font-bold text-ink truncate mt-0.5">{sub}</div>
            </div>
            {isAdmin ? (
              <img src={mark} alt="Axion" className="w-[46px] h-[46px] rounded-full flex-none" />
            ) : (
              <button
                onClick={() => setCartOpen(true)}
                aria-label={`Ver pedido (${cartCount} ítems)`}
                className="relative w-[46px] h-[46px] rounded-full bg-wine text-white flex items-center justify-center flex-none hover:bg-primary"
              >
                <ShoppingBag size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-[3px] -right-[3px] min-w-6 h-6 px-1.5 rounded-full bg-accent text-white text-xs font-extrabold flex items-center justify-center border-2 border-white">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full pb-[140px]">{children}</main>

        <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} items={items} />
        {!isAdmin && <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />}
      </div>
    </CartUI.Provider>
  );
};

export default Layout;
