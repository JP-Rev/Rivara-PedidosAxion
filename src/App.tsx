import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import OrderPage from './pages/OrderPage';
import PriceListPage from './pages/PriceListPage';
import CounterPage from './pages/CounterPage';
import ProcessedOrdersPage from './pages/ProcessedOrdersPage';
import ProductsAdminPage from './pages/ProductsAdminPage';
import UsersPage from './pages/UsersPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import Layout from './components/Layout';
import Splash from './components/Splash';
import ProtectedRoute from './components/ProtectedRoute';
import ClientRoute from './components/ClientRoute';
import { AuthProvider } from './context/AuthContext';
import { ProductProvider } from './context/ProductContext';
import { OrderProvider } from './context/OrderContext';
import { ToastProvider } from './context/ToastContext';

// El cliente no necesita cuenta: mira el catalogo y hace su pedido igual. El login queda
// para el personal (que si lo necesita) y para quien quiera que su pedido lleve su nombre.
const cliente = (el: JSX.Element) => <ClientRoute>{el}</ClientRoute>;
const admin = (el: JSX.Element) => <ProtectedRoute role="admin">{el}</ProtectedRoute>;

function App() {
  return (
    <Router>
      <Splash />
      <ToastProvider>
        <AuthProvider>
          <ProductProvider>
            <OrderProvider>
              <Layout>
                <Routes>
                  {/* Publicas */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/registro" element={<RegisterPage />} />
                  <Route path="/recuperar" element={<ForgotPasswordPage />} />
                  <Route path="/restablecer" element={<ResetPasswordPage />} />

                  {/* Cliente: sin cuenta */}
                  <Route path="/" element={cliente(<HomePage />)} />
                  <Route path="/pedido" element={cliente(<OrderPage />)} />
                  <Route path="/prices" element={cliente(<PriceListPage />)} />

                  {/* Mostrador */}
                  <Route path="/counter" element={admin(<CounterPage />)} />
                  <Route path="/processed" element={admin(<ProcessedOrdersPage />)} />
                  <Route path="/productos" element={admin(<ProductsAdminPage />)} />
                  <Route path="/usuarios" element={admin(<UsersPage />)} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            </OrderProvider>
          </ProductProvider>
        </AuthProvider>
      </ToastProvider>
    </Router>
  );
}

export default App;
