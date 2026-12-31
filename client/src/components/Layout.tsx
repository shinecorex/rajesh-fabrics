import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Heart, ShoppingBag, Menu, X, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../api/client';
import { Logo } from './Logo';

const navLinks = [
  { to: '/shop', label: 'Shop' },
  { to: '/categories', label: 'Categories' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function Header() {
  const { user, loading } = useAuth();
  const { count: cartCount } = useCart();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
    setSearchOpen(false);
    setQuery('');
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ivory-200/70 bg-ivory-50/90 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6">
        <button className="p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
        <div className="hidden lg:block"><Logo /></div>
        <div className="lg:hidden"><Logo /></div>

        <nav className="hidden items-center gap-8 lg:flex">
          {navLinks.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `link-underline text-sm uppercase tracking-widest ${isActive ? 'text-gold-600' : 'text-charcoal-900/80 hover:text-navy-800'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <button onClick={() => setSearchOpen(!searchOpen)} className="rounded-full p-2 hover:bg-navy-800/5" aria-label="Search"><Search size={20} /></button>
          <Link to="/wishlist" className="rounded-full p-2 hover:bg-navy-800/5" aria-label="Wishlist"><Heart size={20} /></Link>
          <Link to="/cart" className="relative rounded-full p-2 hover:bg-navy-800/5" aria-label="Cart">
            <ShoppingBag size={20} />
            {cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-white">{cartCount > 99 ? '99+' : cartCount}</span>}
          </Link>
          {!loading && (
            user ? (
              <Link to="/account" className="ml-1 flex items-center gap-2 rounded-full border border-navy-800/20 px-3 py-1.5 text-sm hover:bg-navy-800 hover:text-ivory-50">
                <User size={16} /> <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <Link to="/login" className="ml-1 rounded-full bg-navy-800 px-4 py-2 text-sm text-ivory-50 hover:bg-navy-700">Sign In</Link>
            )
          )}
        </div>
      </div>

      {searchOpen && (
        <form onSubmit={submitSearch} className="border-t border-ivory-200 bg-ivory-50 px-6 py-3">
          <input
            autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fabrics, materials, SKUs…"
            className="w-full rounded-sm border border-ivory-200 bg-white px-4 py-3 text-sm outline-none focus:border-gold-500"
          />
        </form>
      )}

      {open && (
        <motion.nav
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="border-t border-ivory-200 bg-ivory-50 px-6 py-4 lg:hidden"
        >
          {navLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className="block py-3 text-sm uppercase tracking-widest text-charcoal-900">
              {l.label}
            </NavLink>
          ))}
          {!user && <Link to="/login" className="block py-3 text-sm uppercase tracking-widest text-gold-600">Sign In</Link>}
        </motion.nav>
      )}
    </header>
  );
}

export function Footer() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  useEffect(() => {
    api.get<{ settings: Record<string, string> }>('/api/settings/public')
      .then((d) => setSettings(d.settings)).catch(() => {});
  }, []);
  const phone = settings['shop.phone'];
  const email = settings['shop.email'];
  const whatsapp = settings['shop.whatsapp'];
  const address = settings['shop.address'];

  return (
    <footer className="bg-navy-950 text-ivory-50">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <Logo dark />
          <p className="mt-4 text-sm leading-relaxed text-ivory-50/60">
            Premium fabrics for the discerning wardrobe. Curated textiles, delivered across Hyderabad and India.
          </p>
        </div>
        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Shop</h4>
          <ul className="space-y-2 text-sm text-ivory-50/70">
            <li><Link to="/shop" className="hover:text-ivory-50">All Fabrics</Link></li>
            <li><Link to="/categories" className="hover:text-ivory-50">Categories</Link></li>
            <li><Link to="/cart" className="hover:text-ivory-50">Cart</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Account</h4>
          <ul className="space-y-2 text-sm text-ivory-50/70">
            <li><Link to="/login" className="hover:text-ivory-50">Sign In</Link></li>
            <li><Link to="/register" className="hover:text-ivory-50">Register</Link></li>
            <li><Link to="/account" className="hover:text-ivory-50">My Account</Link></li>
            <li><Link to="/orders" className="hover:text-ivory-50">My Orders</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Visit Us</h4>
          <ul className="space-y-2 text-sm text-ivory-50/70">
            {address && <li className="whitespace-pre-line">{address}</li>}
            {phone && <li><a href={`tel:${phone}`} className="hover:text-ivory-50">{phone}</a></li>}
            {email && <li><a href={`mailto:${email}`} className="hover:text-ivory-50">{email}</a></li>}
            {whatsapp && (
              <li>
                <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="text-emerald-300 hover:text-emerald-200">
                  WhatsApp us
                </a>
              </li>
            )}
            {!phone && !email && !address && <li className="text-ivory-50/40">Hyderabad, Telangana, India</li>}
          </ul>
        </div>
        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Policies</h4>
          <ul className="space-y-2 text-sm text-ivory-50/70">
            <li><Link to="/privacy" className="hover:text-ivory-50">Privacy Policy</Link></li>
            <li><Link to="/terms" className="hover:text-ivory-50">Terms & Conditions</Link></li>
            <li><Link to="/shipping" className="hover:text-ivory-50">Shipping Policy</Link></li>
            <li><Link to="/returns" className="hover:text-ivory-50">Returns & Refunds</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ivory-50/10 py-5 text-center text-xs text-ivory-50/40">
        © {new Date().getFullYear()} Rajesh Fabrics · Hyderabad, India
      </div>
    </footer>
  );
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}
