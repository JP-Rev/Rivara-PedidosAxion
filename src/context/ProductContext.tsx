import React, { createContext, useState, useEffect, useContext } from 'react';

interface Product {
  rubro: string;
  familia: string;
  codigo: string;
  descripcion: string;
  impuestos: number;
  precio: number;
}

interface ProductContextType {
  products: Product[];
  priceListProducts: Product[];
  categories: string[];
  loading: boolean;
  error: string | null;
  getProductsByCategory: (category: string) => Product[];
  refreshProducts: () => Promise<void>;
}

const ProductContext = createContext<ProductContextType>({
  products: [],
  priceListProducts: [],
  categories: [],
  loading: false,
  error: null,
  getProductsByCategory: () => [],
  refreshProducts: async () => {},
});

export const useProducts = () => useContext(ProductContext);

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [priceListProducts, setPriceListProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const SPREADSHEET_ID = '16pBn4ovEwpdD25_2pEpYj_2tYvJHSKV_xPpIzb1mRfE';
      const API_KEY = 'AIzaSyAAovRMz9NbO7ZYG8jVEvvQkFDgkq5Lcq0';
      
      // Fetch both sheets
      const timestamp = new Date().getTime();
      const productsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/productos!A2:F?key=${API_KEY}&_=${timestamp}`;
      const priceListUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/Lista!A2:F?key=${API_KEY}&_=${timestamp}`;

      const [productsResponse, priceListResponse] = await Promise.all([
        fetch(productsUrl, { cache: 'no-store' }),
        fetch(priceListUrl, { cache: 'no-store' })
      ]);

      if (!productsResponse.ok || !priceListResponse.ok) {
        throw new Error('Failed to fetch data from Google Sheets');
      }

      const [productsData, priceListData] = await Promise.all([
        productsResponse.json(),
        priceListResponse.json()
      ]);
      
      if (!productsData.values) {
        throw new Error('No data found in the products sheet');
      }

      const formattedProducts: Product[] = productsData.values
        .filter((row: any[]) => row.length >= 6)
        .map((row: any[]) => {
          const impuestosValue = Number(row[4]);
          return {
            rubro: row[0] || '',
            familia: row[1] || '',
            codigo: row[2] || '',
            descripcion: row[3] || '',
            impuestos: isNaN(impuestosValue) ? 0 : impuestosValue,
            precio: Number(row[5]) || 0
          };
        });

      const formattedPriceList: Product[] = priceListData.values
        ? priceListData.values
            .filter((row: any[]) => row.length >= 6)
            .map((row: any[]) => ({
              rubro: row[0] || '',
              familia: row[1] || '',
              codigo: row[2] || '',
              descripcion: row[3] || '',
              impuestos: Number(row[4]) || 0,
              precio: Number(row[5]) || 0
            }))
        : [];

      setProducts(formattedProducts);
      setPriceListProducts(formattedPriceList);
      
      const uniqueCategories = Array.from(new Set(formattedProducts.map(product => product.rubro)))
        .filter(category => category)
        .sort();
      
      setCategories(uniqueCategories);
      setError(null);
    } catch (err) {
      setError("Error al cargar los productos. Por favor, intente nuevamente.");
      console.error("Error fetching products:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const getProductsByCategory = (category: string): Product[] => {
    return products.filter(product => product.rubro === category);
  };

  const refreshProducts = async () => {
    await fetchProducts();
  };

  return (
    <ProductContext.Provider
      value={{
        products,
        priceListProducts,
        categories,
        loading,
        error,
        getProductsByCategory,
        refreshProducts
      }}
    >
      {children}
    </ProductContext.Provider>
  );
};