import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import CartPage from './pages/Cart';
import CheckoutPage from './pages/Checkout';
import OrderConfirmationPage from './pages/OrderConfirmation';
import OrdersPage from './pages/Orders';
import OrderDetailPage from './pages/OrderDetail';
import AddressesPage from './pages/Addresses';
import { PublicLayout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import MyAccount from './pages/MyAccount';
import AdminLogin from './pages/AdminLogin';
import Shop from './pages/Shop';
import CategoriesIndexPage from './pages/CategoriesPage';
import CategoryPage from './pages/CategoryPage';
import StorefrontProductPage from './pages/ProductDetail';
import SearchPage from './pages/SearchPage';
import WishlistPage from './pages/Wishlist';
import About from './pages/About';
import Contact from './pages/Contact';
import { PrivacyPolicy, Terms, ShippingPolicy, ReturnsPolicy } from './pages/Policies';
import AdminLayout from './components/admin/AdminLayout';
import { ToastProvider } from './components/admin/ui';
import AdminDashboard from './pages/admin/Dashboard';
import ProductsPage from './pages/admin/Products';
import ProductFormPage from './pages/admin/ProductForm';
import ProductDetailPage from './pages/admin/ProductDetail';
import CategoriesPage from './pages/admin/Categories';
import ColoursPage from './pages/admin/Colours';
import InventoryPage from './pages/admin/Inventory';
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

function AdminSection() {
  return (
    <ProtectedRoute admin>
      <NoIndex />
      <ToastProvider>
        <AdminLayout />
      </ToastProvider>
    </ProtectedRoute>
  );
}

function NotFound() {
  const location = useLocation();
  return <Navigate to="/" replace state={{ missed: location.pathname }} />;
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
      <BrowserRouter>
        <Routes>
          {/* Public storefront */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/product/:slug" element={<StorefrontProductPage />} />
            <Route path="/categories" element={<CategoriesIndexPage />} />
            <Route path="/category/:slug" element={<CategoryPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
            <Route path="/order-confirmation/:orderNumber" element={<ProtectedRoute><OrderConfirmationPage /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
            <Route path="/orders/:id" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
            <Route path="/addresses" element={<ProtectedRoute><AddressesPage /></ProtectedRoute>} />
            <Route path="/wishlist" element={<WishlistPage />} />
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

          </Route>

          {/* Private admin — unlinked, noindex, password + email OTP */}
          <Route path="/control-panel-secure" element={<AdminLogin />} />
          <Route path="/control-panel-secure" element={<AdminSection />}>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/new" element={<ProductFormPage />} />
            <Route path="products/:id" element={<ProductDetailPage />} />
            <Route path="products/:id/edit" element={<ProductFormPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="colours" element={<ColoursPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route index element={<Navigate to="dashboard" replace />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
