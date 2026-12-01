import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import type { Role } from '../lib/api';

interface ProtectedRouteProps {
  children: React.ReactNode;
  role: Role; // rol que puede ver la pantalla
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, role }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logueado pero con otro rol: a su pantalla de inicio
  if (user.role !== role) {
    return <Navigate to={homeFor(user)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
