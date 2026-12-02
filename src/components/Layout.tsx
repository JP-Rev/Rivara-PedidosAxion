import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive, ClipboardList, Home, LogOut, Package, Search, ShoppingBag, Tag, Users, UtensilsCrossed, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOrder } from '../context/OrderContext';
import { localIso } from '../utils/formatters';
import CartSheet from './CartSheet';
import logoBlanco from '../assets/axion-logo-blanco.png';

// ---------- estado global del carrito (abrir/cerrar desde cualquier pantalla) ----------
const CartUI = createContext<{ open: () => void }>({ open: () => {} });
export const useCartUI = () => useContext(CartUI);

interface Tab { to: string; label: string; icon: React.ReactNode; badge?: number }

const SUBTITULOS: Record<string, string> = {
  '/': 'Hacé tu pedido',
  '/pedido': 'Todos los productos',
  '/prices': 'Lista de precios',
  '/counter': 'Órdenes',
  '/processed': 'Órdenes procesadas',
  '/productos': 'Productos',
  '/usuarios': 'Usuarios',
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
    <div onClick={() => setVisible(false)}
         className="fixed inset-0 z-[100] bg-[linear-gradient(180deg,#46002D_0%,#C90082_100%)] flex flex-col items-center justify-center">
      <img src={logoBlanco} alt="Axion energy" className="w-[220px] h-auto" />
      <div className="mt-6 text-[15px] font-bold text-white/90 tracking-[0.08em] uppercase">Hacé tu pedido</div>
    </div>
  );
};

// Buscador del encabezado (estilo Frávega: borde de color y boton con lupa a la derecha).
// En Pedido y Precios filtra en vivo (?q=); desde el Inicio lleva a Pedido con lo buscado.
const SearchBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const enVivo = pathname === '/pedido' || pathname === '/prices';
  const [local, setLocal] = useState('');
  const valor = enVivo ? params.get('q') ?? '' : local;

  const cambiar = (v: string) => {
    if (!enVivo) return setLocal(v);
    const p = new URLSearchParams(params);
    if (v) p.set('q', v); else p.delete('q');
    setParams(p, { replace: true });
  };

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    if (enVivo) return;
    const q = local.trim();
    setLocal('');
    navigate(q ? `/pedido?q=${encodeURIComponent(q)}` : '/pedido');
  };

  return (
    <form role="search" onSubmit={buscar} className={`relative ${className}`}>
      <input
        type="search"
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
        placeholder={pathname === '/prices' ? 'Buscá en la lista de precios' : 'Buscá en Axion Pedidos'}
        aria-label="Buscar productos"
        className="w-full h-12 pl-4 pr-[58px] rounded-xl border-[1.5px] border-white bg-white text-base text-ink placeholder:text-muted-3 shadow-[0_2px_10px_rgba(70,0,45,0.2)] [&::-webkit-search-cancel-button]:hidden"
      />
      {valor && (
        <button type="button" onClick={() => cambiar('')} aria-label="Limpiar búsqueda"
                className="absolute right-[50px] top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-muted">
          <X size={18} />
        </button>
      )}
      <button type="submit" aria-label="Buscar"
              className="absolute right-1 top-1 bottom-1 w-[42px] rounded-[9px] bg-spot hover:bg-spot-mid text-white flex items-center justify-center">
        <Search size={19} strokeWidth={2.25} />
      </button>
    </form>
  );
};

// Barra inferior flotante (diseño v3): una pestaña por pantalla del rol
const BottomNav: React.FC<{ tabs: Tab[] }> = ({ tabs }) => {
  const { pathname } = useLocation();
  return (
    // Fija al borde inferior, a todo el ancho y con fondo solido: el contenido no se ve por detras
    <nav aria-label="Navegación principal"
         className="fixed inset-x-0 bottom-0 z-40 bg-white border-t border-line shadow-[0_-4px_14px_rgba(31,26,29,0.06)] pb-[env(safe-area-inset-bottom)]">
      <div
        className="mx-auto h-[62px] grid items-center px-1.5"
        style={{ maxWidth: tabs.length * 150, gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((t) => {
          const on = pathname === t.to;
          return (
            <Link key={t.to} to={t.to} aria-current={on ? 'page' : undefined}
                  className={`h-14 flex flex-col items-center justify-center gap-[3px] text-[11px] font-bold ${
                    on ? 'text-spot hover:text-spot' : 'text-muted-2 hover:text-spot'}`}>
              <span className={`relative w-12 h-[30px] rounded-full flex items-center justify-center ${on ? 'bg-tint' : ''}`}>
                {t.icon}
                {!!t.badge && (
                  <span className="absolute -top-1 right-0.5 min-w-[18px] h-[18px] px-[5px] rounded-full bg-accent text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
                    {t.badge}
                  </span>
                )}
              </span>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, logout } = useAuth();
  const { cartCount, orders } = useOrder();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);

  // Cerrar el carrito al cambiar de pantalla
  useEffect(() => { setCartOpen(false); }, [pathname]);

  // Alto del encabezado (--hh en index.css): en <html> para que tambien lo vean los avisos
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('layout-admin', !!user && isAdmin);
    html.classList.toggle('layout-cliente', !!user && !isAdmin);
  }, [user, isAdmin]);

  const hoy = localIso(new Date());
  const pendientesHoy = orders.filter(
    (o) => o.authorizationStatus !== 'rejected' && localIso(o.timestamp) === hoy,
  ).length;

  const tabs: Tab[] = isAdmin
    ? [
        { to: '/counter', label: 'Órdenes', icon: <ClipboardList size={21} />, badge: pendientesHoy },
        { to: '/processed', label: 'Procesadas', icon: <Archive size={21} /> },
        { to: '/productos', label: 'Productos', icon: <Package size={21} /> },
        { to: '/usuarios', label: 'Usuarios', icon: <Users size={21} /> },
      ]
    : [
        { to: '/', label: 'Inicio', icon: <Home size={21} /> },
        { to: '/pedido', label: 'Pedido', icon: <UtensilsCrossed size={21} /> },
        { to: '/prices', label: 'Precios', icon: <Tag size={21} /> },
      ];

  const salir = async () => {
    if (!window.confirm('¿Cerrar sesión?')) return;
    await logout();
    navigate('/login', { replace: true });
  };

  // Pantallas de ingreso/registro: sin barras
  if (!user) {
    return (
      <div className="min-h-dvh bg-white flex flex-col">
        <Splash />
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  const inicio = isAdmin ? '/counter' : '/';

  return (
    <CartUI.Provider value={{ open: () => setCartOpen(true) }}>
      <div className="min-h-dvh bg-white flex flex-col">
        <Splash />
        {/* Degradé del sitio de Axion (#46002D -> #C90082), como el amarillo de Mercado Libre */}
        <header className="sticky top-0 z-40 bg-[linear-gradient(180deg,#46002D_0%,#9A0064_70%,#C90082_100%)] text-white shadow-[0_6px_18px_rgba(70,0,45,0.25)]">
          <div className="max-w-[1120px] mx-auto h-[76px] flex items-center gap-3.5 px-5">
            {/* Logo siempre visible arriba a la izquierda */}
            <Link to={inicio} aria-label="Ir al inicio" className="flex-none">
              <img src={logoBlanco} alt="Axion energy" className="h-[38px] sm:h-[42px] w-auto" />
            </Link>
            {!isAdmin && <div className="flex-1 sm:hidden" />}
            <div className={`min-w-0 flex-1 border-l border-white/25 pl-3.5 ${isAdmin ? '' : 'hidden sm:block sm:flex-none sm:w-[170px]'}`}>
              <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-accent-soft">
                {isAdmin ? 'Panel del personal' : `Hola, ${user.name.split(' ')[0]}`}
              </div>
              <div className="text-[15px] font-bold text-white truncate mt-0.5">{SUBTITULOS[pathname] ?? ''}</div>
            </div>
            {!isAdmin && <SearchBar className="hidden sm:block flex-1 max-w-[640px] mx-auto" />}
            {!isAdmin && (
              <button
                onClick={() => setCartOpen(true)}
                aria-label={`Ver pedido (${cartCount} ítems)`}
                className="relative w-[46px] h-[46px] rounded-full bg-white text-spot flex items-center justify-center flex-none hover:bg-tint"
              >
                <ShoppingBag size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-[3px] -right-[3px] min-w-6 h-6 px-1.5 rounded-full bg-spot-dark text-white text-xs font-extrabold flex items-center justify-center border-2 border-white">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={salir}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="w-[46px] h-[46px] rounded-full bg-white/15 text-white flex items-center justify-center flex-none hover:bg-white/25"
            >
              <LogOut size={20} />
            </button>
          </div>
          {/* En el celular el buscador va abajo del logo, a todo el ancho */}
          {!isAdmin && (
            <div className="sm:hidden px-5 pb-3">
              <SearchBar />
            </div>
          )}
        </header>

        <main className="flex-1 w-full pb-[150px]">{children}</main>

        <BottomNav tabs={tabs} />
        {!isAdmin && <CartSheet open={cartOpen} onClose={() => setCartOpen(false)} />}
      </div>
    </CartUI.Provider>
  );
};

export default Layout;
