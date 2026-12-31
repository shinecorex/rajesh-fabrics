import { useAuth } from '../context/AuthContext';
import { Button } from '../components/Button';
import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone, LogOut } from 'lucide-react';
import { useState } from 'react';

export default function MyAccount() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="font-display text-4xl text-navy-800">My Account</h1>
      <p className="mt-2 text-sm text-charcoal-700/60">Manage your profile and orders</p>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        <div className="rounded-sm border border-ivory-200 bg-white p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-600">Profile</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Name</dt><dd className="font-medium text-navy-800">{user.name}</dd></div>
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Email</dt><dd className="font-medium text-navy-800">{user.email}</dd></div>
            {user.phone && <div className="flex justify-between"><dt className="text-charcoal-700/60">Phone</dt><dd className="font-medium text-navy-800">{user.phone}</dd></div>}
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Member since</dt><dd className="font-medium text-navy-800">{new Date(user.createdAt).toLocaleDateString('en-IN')}</dd></div>
          </dl>
        </div>

        <div className="rounded-sm border border-ivory-200 bg-white p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-600">Quick Links</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-3 text-charcoal-900/80"><Mail size={16} className="text-gold-600" /> Order & account emails</li>
            <li className="flex items-center gap-3 text-charcoal-900/80"><Phone size={16} className="text-gold-600" /> +91 40 0000 0000</li>
            <li className="flex items-center gap-3 text-charcoal-900/80"><MapPin size={16} className="text-gold-600" /> Hyderabad, Telangana, India</li>
          </ul>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <Link to="/orders" className="rounded-sm border border-navy-800 px-6 py-3 text-sm uppercase tracking-widest text-navy-800 hover:bg-navy-800 hover:text-ivory-50">
          My Orders
        </Link>
        <Link to="/addresses" className="rounded-sm border border-navy-800 px-6 py-3 text-sm uppercase tracking-widest text-navy-800 hover:bg-navy-800 hover:text-ivory-50">
          Addresses
        </Link>
        <Button variant="ghost" loading={loggingOut}
          onClick={async () => { setLoggingOut(true); await logout(); window.location.href = '/'; }}
          className="text-red-700">
          <LogOut size={16} /> Sign Out
        </Button>
      </div>
    </div>
  );
}
