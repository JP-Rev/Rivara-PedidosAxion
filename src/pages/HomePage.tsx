import React, { useMemo } from 'react';
import { ChevronRight, Star } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductContext';
import RubroPills from '../components/RubroPills';
import { CartBar, GridSkeleton, ProductCard } from '../components/ProductCards';
import { EmptyState } from '../components/ui';
import { plural } from '../utils/formatters';
import type { Producto } from '../lib/api';

const saludo = () => {
  const h = new Date().getHours();
  return h < 13 ? '¡Buen día' : h < 20 ? '¡Buenas tardes' : '¡Buenas noches';
};

const SectionTitle: React.FC<{ title: string; to?: string; link?: string; claro?: boolean; extra?: React.ReactNode }> = ({
  title, to, link, claro, extra,
}) => (
  <div className="flex items-center justify-between gap-3 px-5 mt-2 mb-3.5">
    <h2 className={`m-0 text-xl font-extrabold ${claro ? 'text-white' : 'text-ink-2'}`}>{title}</h2>
    {extra}
    {to && (
      <Link to={to} className={`flex items-center gap-0.5 text-sm font-bold ${claro ? 'text-white hover:text-white/80' : 'text-ink hover:text-primary'}`}>
        {link} <ChevronRight size={16} />
      </Link>
    )}
  </div>
);

const Grilla: React.FC<{ productos: Producto[] }> = ({ productos }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-3.5 gap-y-4">
    {productos.map((p) => <ProductCard key={p.codigo} p={p} />)}
  </div>
);

// Inicio del cliente: saludo y categorias siempre visibles; abajo los destacados o el rubro elegido.
// El rubro va en la URL (?rubro=) para que el boton "atras" del celular vuelva a Destacados.
const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { pedibles, rubros, loading, error } = useProducts();
  const [params, setParams] = useSearchParams();
  const rubro = params.get('rubro');
  const rubroActual = rubros.find((r) => r.id === rubro);

  const destacados = useMemo(() => {
    const d = pedibles.filter((p) => p.destacado);
    // Si el mostrador todavia no eligio destacados, se muestran los que tienen foto
    return d.length ? d : pedibles.filter((p) => p.imagen).slice(0, 6);
  }, [pedibles]);

  // Productos del rubro elegido, agrupados por familia (como en el sistema)
  const familias = useMemo(() => {
    if (!rubro) return [];
    const m = new Map<string, Producto[]>();
    for (const p of pedibles.filter((x) => x.rubro === rubro)) {
      const k = p.familia || 'Otros';
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(p);
    }
    return [...m.entries()];
  }, [rubro, pedibles]);
  const cantidad = familias.reduce((s, [, ps]) => s + ps.length, 0);

  const elegir = (id: string | null) => {
    // Elegir un rubro agrega una entrada al historial (atras = volver); Destacados la reemplaza
    if (id) setParams({ rubro: id }, { replace: !!rubro });
    else setParams({}, { replace: false });
  };

  const nombre = user?.name.split(' ')[0] ?? '';

  return (
    <div>
      {/* Banda magenta que continua el encabezado (como el amarillo de Mercado Libre) */}
      <div className="bg-[linear-gradient(180deg,#C90082_0%,#C90082_62%,#ffffff_100%)] pb-2">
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
                activo={rubro}
                onSelect={elegir}
                todosLabel="Destacados"
                todosIcono={<Star size={14} fill="currentColor" />}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Zona de productos en blanco (el color queda arriba, como en Mercado Libre) */}
      <div className="max-w-[1120px] mx-auto mt-2">
        {rubro ? (
          <>
            <SectionTitle
              title={rubroActual?.nombre ?? 'Categoría'}
              extra={<span className="ml-auto text-sm text-muted whitespace-nowrap">{plural(cantidad, 'producto', 'productos')}</span>}
            />
            <div className="px-5">
              {loading ? <GridSkeleton /> : cantidad === 0 ? (
                <EmptyState title="No hay productos en esta categoría" text="Elegí otra categoría o volvé a Destacados.">
                  <button onClick={() => elegir(null)} className="mt-4 h-11 px-5 rounded-xl bg-spot text-white font-bold">
                    Ver destacados
                  </button>
                </EmptyState>
              ) : (
                familias.map(([fam, ps]) => (
                  <section key={fam} className="mb-7">
                    {familias.length > 1 && (
                      <h3 className="m-0 mb-3 text-[13px] font-extrabold uppercase tracking-[0.06em] text-spot">{fam}</h3>
                    )}
                    <Grilla productos={ps} />
                  </section>
                ))
              )}
            </div>
          </>
        ) : (
          <>
            <SectionTitle title="Destacados" to="/pedido" link="Ver todo" />
            <div className="px-5">
              {loading ? (
                <GridSkeleton />
              ) : destacados.length ? (
                <Grilla productos={destacados} />
              ) : (
                <EmptyState title="Todavía no hay destacados" text="Elegí una categoría de arriba para ver sus productos." />
              )}
            </div>
          </>
        )}
      </div>
      <CartBar />
    </div>
  );
};

export default HomePage;
