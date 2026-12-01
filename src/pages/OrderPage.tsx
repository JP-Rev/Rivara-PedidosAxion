import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../context/ProductContext';
import { normalizar, plural } from '../utils/formatters';
import RubroPills from '../components/RubroPills';
import { CartBar, GridSkeleton, ProductCard } from '../components/ProductCards';
import { EmptyState, SearchBox } from '../components/ui';
import type { Producto } from '../lib/api';

// Todos los productos pedibles, por rubro y agrupados por familia (como en el sistema)
const OrderPage: React.FC = () => {
  const { pedibles, rubros, loading, error } = useProducts();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const rubro = params.get('rubro');
  const rubroActual = rubros.find((r) => r.id === rubro);

  const lista = useMemo(() => {
    const n = normalizar(q.trim());
    if (n) return pedibles.filter((p) => normalizar(p.descripcion).includes(n));
    return rubro ? pedibles.filter((p) => p.rubro === rubro) : pedibles;
  }, [q, rubro, pedibles]);

  // Agrupar por familia (o por rubro si se ven "Todos")
  const grupos = useMemo(() => {
    const m = new Map<string, Producto[]>();
    for (const p of lista) {
      const clave = q.trim() ? 'Resultados'
        : rubro ? (p.familia || 'Otros')
        : (rubros.find((r) => r.id === p.rubro)?.nombre ?? p.rubro);
      if (!m.has(clave)) m.set(clave, []);
      m.get(clave)!.push(p);
    }
    return [...m.entries()];
  }, [lista, q, rubro, rubros]);

  const elegir = (id: string | null) => {
    setQ('');
    setParams(id ? { rubro: id } : {}, { replace: true });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="max-w-[1120px] mx-auto">
      <div className="sticky top-[76px] z-30 bg-white/95 pt-1">
        <div className="px-5">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar productos" />
        </div>
        <RubroPills rubros={rubros} productos={pedibles} activo={q.trim() ? '__ninguno__' : rubro} onSelect={elegir} />
      </div>

      <div className="px-5 pt-2">
        <div className="flex items-baseline justify-between gap-3 mb-3.5">
          <h1 className="m-0 text-xl font-bold text-ink-2">
            {q.trim() ? 'Resultados' : rubroActual?.nombre ?? 'Todos los productos'}
          </h1>
          <span className="text-sm text-muted whitespace-nowrap">{plural(lista.length, 'producto', 'productos')}</span>
        </div>

        {error && <div className="mb-4 p-3.5 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">{error}</div>}

        {loading ? (
          <GridSkeleton />
        ) : lista.length === 0 ? (
          <EmptyState
            title={pedibles.length ? 'Sin resultados' : 'Todavía no hay productos'}
            text={pedibles.length ? 'Probá con otra palabra.' : 'Volvé a intentar en un rato.'}
          />
        ) : (
          grupos.map(([titulo, ps]) => (
            <section key={titulo} className="mb-7">
              {grupos.length > 1 && (
                <h2 className="m-0 mb-3 text-[13px] font-extrabold uppercase tracking-[0.06em] text-accent">{titulo}</h2>
              )}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-3.5 gap-y-4">
                {ps.map((p) => <ProductCard key={p.codigo} p={p} />)}
              </div>
            </section>
          ))
        )}
      </div>
      <CartBar />
    </div>
  );
};

export default OrderPage;
