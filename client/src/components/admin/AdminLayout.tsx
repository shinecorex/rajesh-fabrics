import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, FolderTree, Palette, Boxes,
  LogOut, ShieldCheck, Menu, X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

const nav = [
  { to: '/control-panel-secure/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/control-panel-secure/products', label: 'Products', icon: Package },
  { to: '/control-panel-secure/categories', label: 'Categories', icon: FolderTree },
  { to: '/control-panel-secure/colours', label: 'Colours', icon: Palette },
  { to: '/control-panel-secure/inventory', label: 'Inventory', icon: Boxes },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const links = (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {nav.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm transition-colors ${
              isActive ? 'bg-gold-500/15 text-gold-300' : 'text-ivory-50/60 hover:bg-ivory-50/5 hover:text-ivory-50'
            }`}>
          <Icon size={18} /> {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-charcoal-900 text-ivory-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-ivory-50/10 bg-navy-950 lg:flex">
        <div className="flex items-center gap-2 border-b border-ivory-50/10 px-5 py-5">
          <ShieldCheck className="text-gold-400" size={20} />
          <div>
            <p className="font-display text-sm font-semibold">Control Panel</p>
            <p className="text-[10px] uppercase tracking-[0.25em] text-ivory-50/40">Rajesh Fabrics</p>
          </div>
        </div>
        {links}
        <div className="border-t border-ivory-50/10 p-4">
          <p className="truncate text-xs text-ivory-50/50">{user?.email}</p>
          <p className="text-[10px] uppercase tracking-widest text-gold-500/80">{user?.role}</p>
          <button onClick={async () => { await logout(); navigate('/control-panel-secure'); }}
            className="mt-3 flex w-full items-center gap-2 rounded-sm px-3 py-2 text-xs uppercase tracking-wider text-ivory-50/60 hover:bg-red-500/10 hover:text-red-300">
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-ivory-50/10 bg-navy-950 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <ShieldCheck className="text-gold-400" size={18} />
          <span className="font-display text-sm">Control Panel</span>
        </div>
        <button onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 bg-navy-950 pt-14 lg:hidden">
          {links}
          <div className="border-t border-ivory-50/10 p-4">
            <p className="truncate text-xs text-ivory-50/50">{user?.email} · {user?.role}</p>
            <button onClick={async () => { await logout(); navigate('/control-panel-secure'); }}
              className="mt-3 flex items-center gap-2 text-xs uppercase tracking-wider text-red-300">
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 px-4 py-8 pt-20 sm:px-6 lg:ml-60 lg:px-8 lg:pt-8">
        <Outlet />
      </main>
    </div>
  );
}
