import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import OrderPage from './pages/OrderPage';
import CounterPage from './pages/CounterPage';
import LoginPage from './pages/LoginPage';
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
                  <Route path="/" element={<OrderPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/prices" element={<PriceListPage />} />
                  <Route
                    path="/counter"
                    element={
                      <ProtectedRoute>
                        <CounterPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/processed"
                    element={
                      <ProtectedRoute>
                        <ProcessedOrdersPage />
                      </ProtectedRoute>
                    }
                  />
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