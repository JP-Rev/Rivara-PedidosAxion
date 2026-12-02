import React, { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductContext';
import RubroPills from '../components/RubroPills';
import { CartBar, FeaturedCard, GridSkeleton } from '../components/ProductCards';
import { EmptyState } from '../components/ui';

const saludo = () => {
  const h = new Date().getHours();
  return h < 13 ? '¡Buen día' : h < 20 ? '¡Buenas tardes' : '¡Buenas noches';
};

const SectionTitle: React.FC<{ title: string; to?: string; link?: string; claro?: boolean }> = ({ title, to, link, claro }) => (
  <div className="flex items-center justify-between px-5 mt-2 mb-3.5">
    <h2 className={`m-0 text-xl font-extrabold ${claro ? 'text-white' : 'text-ink-2'}`}>{title}</h2>
    {to && (
      <Link to={to} className={`flex items-center gap-0.5 text-sm font-bold ${claro ? 'text-white hover:text-white/80' : 'text-ink hover:text-primary'}`}>
        {link} <ChevronRight size={16} />
      </Link>
    )}
  </div>
);

// Inicio del cliente: saludo, buscador, rubros y productos destacados por el mostrador
const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { pedibles, rubros, loading, error } = useProducts();
  const navigate = useNavigate();

  const destacados = useMemo(() => {
    const d = pedibles.filter((p) => p.destacado);
    // Si el mostrador todavia no eligio destacados, se muestran los que tienen foto
    return d.length ? d : pedibles.filter((p) => p.imagen).slice(0, 6);
  }, [pedibles]);

  const nombre = user?.name.split(' ')[0] ?? '';

  return (
    <div>
      {/* Banda magenta que continua el encabezado (como el amarillo de Mercado Libre) */}
      <div className="bg-[linear-gradient(180deg,#C90082_0%,#C90082_55%,#ffffff_100%)]">
        <div className="max-w-[1120px] mx-auto pt-4">
          <div className="px-5 text-base leading-snug text-white">
            {saludo()}{nombre && `, ${nombre}`}! <strong className="font-extrabold">¿Qué vas a pedir hoy?</strong>
          </div>
          {error && <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-white text-danger text-sm font-semibold">{error}</div>}
          <div className="mt-4">
            <SectionTitle title="Categorías" to="/pedido" link="Ver todo" claro />
            <div className="-mt-4">
              <RubroPills
                rubros={rubros}
                productos={pedibles}
                activo={'__ninguno__'}
                conTodos={false}
                onSelect={(id) => navigate(id ? `/pedido?rubro=${encodeURIComponent(id)}` : '/pedido')}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1120px] mx-auto px-3 sm:px-5 mt-2">
        {/* Bloque de destacados, como "Ofertazos" de Mercado Libre */}
        <section className="rounded-3xl bg-[linear-gradient(160deg,#C90082_0%,#800053_100%)] pt-1 pb-4 shadow-[0_12px_30px_rgba(128,0,83,0.25)]">
          <SectionTitle title="Destacados" to="/pedido" link="Ver todo" claro />
          <div className="px-3 sm:px-4">
            {loading ? (
              <GridSkeleton />
            ) : destacados.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {destacados.map((p) => <FeaturedCard key={p.codigo} p={p} />)}
              </div>
            ) : (
              <EmptyState title="Todavía no hay destacados" text="Mirá todos los productos y armá tu pedido.">
                <Link to="/pedido" className="inline-block mt-4 h-11 leading-[44px] px-5 rounded-xl bg-spot text-white font-bold hover:text-white">
                  Ver productos
                </Link>
              </EmptyState>
            )}
          </div>
        </section>
      </div>
      <CartBar />
    </div>
  );
};

export default HomePage;
