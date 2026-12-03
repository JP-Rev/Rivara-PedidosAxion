import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Pantallas del cliente (Inicio, Pedido, Precios): abiertas a cualquiera, con cuenta o sin ella.
 *
 * No espera a que termine de resolverse la sesion: el visitante sin cuenta es el caso normal
 * y bloquear la pantalla le agregaria una demora para nada.
 *
 * Al admin lo mandamos a su panel, que es su pantalla de inicio: el personal entra a trabajar,
 * no a hacer pedidos.
 */
const ClientRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  if (user?.role === 'admin') return <Navigate to="/counter" replace />;

  return <>{children}</>;
};

export default ClientRoute;
