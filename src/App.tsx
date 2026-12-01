import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import OrderPage from './pages/OrderPage';
import CounterPage from './pages/CounterPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProcessedOrdersPage from './pages/ProcessedOrdersPage';
import PriceListPage from './pages/PriceListPage';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import SplashScreen from './components/SplashScreen';
import ProtectedRoute from './components/ProtectedRoute';
import { OrderProvider } from './context/OrderContext';
import { ProductProvider } from './context/ProductContext';
import { AuthProvider } from './context/AuthContext';

function App() {
  return (
    <Router>
      <AuthProvider>
        <ProductProvider>
          <OrderProvider>
            <SplashScreen />
            <div className="min-h-screen bg-gray-50 flex flex-col">
              <Navbar />
              <div className="container mx-auto px-4 py-8 flex-1">
                <Routes>
                  {/* Publicas */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/registro" element={<RegisterPage />} />
                  <Route path="/recuperar" element={<ForgotPasswordPage />} />
                  <Route path="/restablecer" element={<ResetPasswordPage />} />

                  {/* Usuario comun */}
                  <Route path="/" element={<ProtectedRoute role="user"><OrderPage /></ProtectedRoute>} />
                  <Route path="/prices" element={<ProtectedRoute role="user"><PriceListPage /></ProtectedRoute>} />

                  {/* Admin */}
                  <Route path="/counter" element={<ProtectedRoute role="admin"><CounterPage /></ProtectedRoute>} />
                  <Route path="/processed" element={<ProtectedRoute role="admin"><ProcessedOrdersPage /></ProtectedRoute>} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>
              <Footer />
            </div>
          </OrderProvider>
        </ProductProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
