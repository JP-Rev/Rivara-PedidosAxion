import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, Producto, Rubro } from '../lib/api';
import { useAuth } from './AuthContext';

interface ProductContextType {
  productos: Producto[];         // todo lo visible (lista de precios)
  pedibles: Producto[];          // lo que se puede pedir
  rubros: Rubro[];               // rubros habilitados para pedir, en orden
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
  refreshProducts: () => Promise<void>;
  porCodigo: (codigo: string) => Producto | undefined;
}

const ProductContext = createContext<ProductContextType>({
  productos: [], pedibles: [], rubros: [], updatedAt: null, loading: false, error: null,
  refreshProducts: async () => {}, porCodigo: () => undefined,
});

export const useProducts = () => useContext(ProductContext);

// El catalogo sale de la API (lo carga el admin subiendo el PDF del sistema)
export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [rubros, setRubros] = useState<Rubro[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProducts = useCallback(async () => {
    try {
      setError(null);
      const c = await api.catalogo();
      setProductos(c.productos);
      setRubros(c.rubros.filter((r) => r.pedido));
      setUpdatedAt(c.updated_at);
    } catch (e: any) {
      setError(e.message || 'No se pudieron cargar los productos.');
    } finally {
      setLoading(false);
    }
  }, []);

  // El catalogo es publico: se carga siempre, haya cuenta o no. Se vuelve a pedir cuando
  // cambia la sesion (entrar o salir) para no quedarse con datos de hace rato.
  useEffect(() => {
    setLoading(true);
    refreshProducts();
  }, [user, refreshProducts]);

  const value = useMemo(() => {
    const mapa = new Map(productos.map((p) => [p.codigo, p]));
    return {
      productos,
      pedibles: productos.filter((p) => p.pedido),
      rubros,
      updatedAt,
      loading,
      error,
      refreshProducts,
      porCodigo: (c: string) => mapa.get(c),
    };
  }, [productos, rubros, updatedAt, loading, error, refreshProducts]);

  return <ProductContext.Provider value={value}>{children}</ProductContext.Provider>;
};
