import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../context/ProductContext';
import { formatPrice, normalizar, plural, titulo } from '../utils/formatters';
import { EmptyState, PageTitle } from '../components/ui';

// Lista de precios del cliente. Sin codigos: el cliente busca por descripcion.
const PriceListPage: React.FC = () => {
  const { productos, loading, updatedAt } = useProducts();
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';          // lo escribe el buscador del encabezado

  const filas = useMemo(() => {
    const n = normalizar(q.trim());
    return n ? productos.filter((p) => normalizar(p.descripcion).includes(n)) : productos;
  }, [q, productos]);

  const visibles = filas.slice(0, 300); // la lista completa tiene ~800 filas; se acota al buscar

  return (
    <div className="max-w-[760px] mx-auto px-4 pt-1">
      <PageTitle
        title="Lista de precios"
        sub={`${plural(productos.length, 'producto', 'productos')}${updatedAt ? ` · actualizada el ${new Date(updatedAt).toLocaleDateString('es-AR')}` : ''}`}
      />
      <div className="h-4" />
      {loading ? (
        <div className="space-y-2 animate-pulse">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-14 rounded-xl bg-field" />)}</div>
      ) : filas.length === 0 ? (
        <EmptyState title="Sin resultados" text="Probá con otra palabra." />
      ) : (
        <div className="bg-white rounded-[20px] px-4 py-1 shadow-soft">
          {visibles.map((p) => (
            <div key={p.codigo} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center py-3.5 border-b border-line-soft last:border-0">
              <div className="min-w-0">
                <div className="text-[15px] font-bold leading-snug">{titulo(p.descripcion)}</div>
                <div className="text-xs text-muted mt-0.5 font-semibold">{p.familia}</div>
              </div>
              <span className="text-base font-extrabold text-primary whitespace-nowrap">{formatPrice(p.precio)}</span>
            </div>
          ))}
          {filas.length > visibles.length && (
            <div className="py-4 text-center text-sm text-muted">
              Mostrando {visibles.length} de {filas.length}. Buscá para encontrar el resto.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PriceListPage;
