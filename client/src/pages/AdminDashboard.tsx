import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import type { ApiError } from '../api/client';
import { useState } from 'react';
import { Package, Users, ShoppingCart, IndianRupee } from 'lucide-react';

/** Phase 1 admin shell — modules arrive in later phases. */
export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [admin, setAdmin] = useState<{ email: string; role: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // Verify we hold an admin session (role + adminSession enforced server-side).
    api.get<{ user: { email: string; role: string } }>('/api/admin/auth/me')
      .then((d) => setAdmin(d.user))
      .catch((e: ApiError) => setError(e.message));
  }, []);

  return (
    <div className="min-h-screen bg-charcoal-900 text-ivory-50">
      <header className="flex items-center justify-between border-b border-ivory-50/10 px-6 py-4">
        <div>
          <h1 className="font-display text-xl">Rajesh Fabrics — Control Panel</h1>
          <p className="text-xs text-ivory-50/50">{admin ? `${admin.email} · ${admin.role}` : user?.email}</p>
        </div>
        <button onClick={async () => { await logout(); window.location.href = '/control-panel-secure'; }}
          className="rounded-sm border border-ivory-50/20 px-4 py-2 text-xs uppercase tracking-widest hover:bg-ivory-50/10">
          Sign Out
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {error && <div className="mb-6 rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Package, label: 'Products', value: '—' },
            { icon: ShoppingCart, label: 'Orders', value: '—' },
            { icon: Users, label: 'Customers', value: '—' },
            { icon: IndianRupee, label: 'Revenue', value: '—' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-6">
              <Icon className="text-gold-400" size={22} />
              <p className="mt-3 text-2xl font-light">{value}</p>
              <p className="text-xs uppercase tracking-widest text-ivory-50/50">{label}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-sm border border-ivory-50/10 bg-navy-900/50 p-8 text-center">
          <p className="font-display text-lg text-ivory-50/80">Dashboard modules</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ivory-50/50">
            Product, order, inventory, coupon and reporting modules are being built in the next phases.
            Analytics will appear here once catalog data is available.
          </p>
        </div>
      </main>
    </div>
  );
}
