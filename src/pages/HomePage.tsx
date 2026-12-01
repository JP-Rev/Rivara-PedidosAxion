import React, { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductContext';
import { normalizar } from '../utils/formatters';
import RubroPills from '../components/RubroPills';
import { CartBar, FeaturedCard, GridSkeleton, ProductCard } from '../components/ProductCards';
import { EmptyState, SearchBox } from '../components/ui';

const saludo = () => {
  const h = new Date().getHours();
  return h < 13 ? '¡Buen día' : h < 20 ? '¡Buenas tardes' : '¡Buenas noches';
};

const SectionTitle: React.FC<{ title: string; to?: string; link?: string }> = ({ title, to, link }) => (
  <div className="flex items-center justify-between px-5 mt-2 mb-3.5">
    <h2 className="m-0 text-xl font-bold text-ink-2">{title}</h2>
    {to && (
      <Link to={to} className="flex items-center gap-0.5 text-sm font-bold text-ink hover:text-primary">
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
  const [q, setQ] = useState('');

  const destacados = useMemo(() => {
    const d = pedibles.filter((p) => p.destacado);
    // Si el mostrador todavia no eligio destacados, se muestran los que tienen foto
    return d.length ? d : pedibles.filter((p) => p.imagen).slice(0, 6);
  }, [pedibles]);

  const resultados = useMemo(() => {
    const n = normalizar(q.trim());
    return n ? pedibles.filter((p) => normalizar(p.descripcion).includes(n)).slice(0, 40) : [];
  }, [q, pedibles]);

  const nombre = user?.name.split(' ')[0] ?? '';

  return (
    <div className="max-w-[1120px] mx-auto">
      <div className="px-5 pt-1 text-base leading-snug">
        {saludo()}{nombre && `, ${nombre}`}! <strong className="font-extrabold">¿Qué vas a pedir hoy?</strong>
      </div>
      <div className="px-5 pt-3.5">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar productos" />
      </div>

      {error && <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">{error}</div>}

      {q.trim() ? (
        <div className="px-5 pt-5">
          <h2 className="m-0 mb-3.5 text-xl font-bold text-ink-2">Resultados</h2>
          {resultados.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-3.5 gap-y-4">
              {resultados.map((p) => <ProductCard key={p.codigo} p={p} />)}
            </div>
          ) : (
            <EmptyState title="Sin resultados" text="Probá con otra palabra." />
          )}
        </div>
      ) : (
        <>
          <div className="mt-5">
            <SectionTitle title="Categorías" to="/pedido" link="Ver todo" />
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

          <div className="mt-1">
            <SectionTitle title="Destacados" to="/pedido" link="Ver todo" />
            <div className="px-5">
              {loading ? (
                <GridSkeleton />
              ) : destacados.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {destacados.map((p) => <FeaturedCard key={p.codigo} p={p} />)}
                </div>
              ) : (
                <EmptyState title="Todavía no hay destacados" text="Mirá todos los productos y armá tu pedido.">
                  <Link to="/pedido" className="inline-block mt-4 h-11 leading-[44px] px-5 rounded-xl bg-primary text-white font-bold hover:text-white">
                    Ver productos
                  </Link>
                </EmptyState>
              )}
            </div>
          </div>
        </>
      )}
      <CartBar />
    </div>
  );
};

export default HomePage;
