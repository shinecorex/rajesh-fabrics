import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import MyAccount from './pages/MyAccount';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ComingSoon from './pages/ComingSoon';
import About from './pages/About';
import Contact from './pages/Contact';
import { PrivacyPolicy, Terms, ShippingPolicy, ReturnsPolicy } from './pages/Policies';
import { useEffect } from 'react';

function NoIndex() {
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => { document.head.removeChild(m); };
  }, []);
  return null;
}

function AdminShell() {
  return (
    <>
      <NoIndex />
      <ProtectedRoute admin>
        <AdminDashboard />
      </ProtectedRoute>
    </>
  );
}

function NotFound() {
  const location = useLocation();
  return <Navigate to="/" replace state={{ missed: location.pathname }} />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public storefront */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<ComingSoon title="Shop" />} />
            <Route path="/shop/:slug" element={<ComingSoon title="Product" />} />
            <Route path="/categories" element={<ComingSoon title="Categories" />} />
            <Route path="/cart" element={<ComingSoon title="Shopping Cart" />} />
            <Route path="/checkout" element={<ComingSoon title="Checkout" />} />
            <Route path="/wishlist" element={<ComingSoon title="Wishlist" />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/shipping" element={<ShippingPolicy />} />
            <Route path="/returns" element={<ReturnsPolicy />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/account" element={<ProtectedRoute><MyAccount /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><ComingSoon title="My Orders" /></ProtectedRoute>} />
            <Route path="/orders/:id" element={<ProtectedRoute><ComingSoon title="Order Details" /></ProtectedRoute>} />
            <Route path="/addresses" element={<ProtectedRoute><ComingSoon title="Addresses" /></ProtectedRoute>} />
          </Route>

          {/* Private admin — unlinked, noindex */}
          <Route path="/control-panel-secure" element={<AdminLogin />} />
          <Route path="/control-panel-secure/dashboard" element={<AdminShell />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
