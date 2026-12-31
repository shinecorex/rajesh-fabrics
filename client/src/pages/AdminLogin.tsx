import type { FormEvent } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock } from 'lucide-react';
import { api } from '../api/client';
import type { ApiError } from '../api/client';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

/**
 * Private admin sign-in. Password is verified first, then a second-factor
 * email OTP issues an admin-session token. This page is intentionally
 * unlinked from public navigation and served under /control-panel-secure.
 */
export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleCredentials(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await api.post<{ devCode?: string }>('/api/admin/auth/login', { email, password });
      setDevCode(res.devCode ?? null);
      setStep('otp');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  async function handleOtp(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await api.post('/api/admin/auth/verify-otp', { email, otp });
      navigate('/control-panel-secure/dashboard');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <ShieldCheck className="mx-auto text-gold-400" size={36} />
          <h1 className="mt-4 font-display text-3xl text-ivory-50">Control Panel</h1>
          <p className="mt-1 text-xs uppercase tracking-[0.3em] text-ivory-50/40">Authorized personnel only</p>
        </div>

        <div className="rounded-sm border border-ivory-50/10 bg-navy-900/60 p-8 backdrop-blur">
          {error && <div className="mb-4 rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}
          {devCode && <div className="mb-4 rounded-sm border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">Dev mode — your code is <strong>{devCode}</strong></div>}

          {step === 'credentials' ? (
            <form onSubmit={handleCredentials} className="space-y-5">
              <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                icon={<Mail size={16} />} placeholder="admin@example.com" autoComplete="username" className="border-ivory-50/20 bg-navy-950/60 text-ivory-50 placeholder:text-ivory-50/30" />
              <Input label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                icon={<Lock size={16} />} placeholder="••••••••" autoComplete="current-password" className="border-ivory-50/20 bg-navy-950/60 text-ivory-50 placeholder:text-ivory-50/30" />
              <Button type="submit" loading={loading} variant="gold" className="w-full">Continue</Button>
            </form>
          ) : (
            <form onSubmit={handleOtp} className="space-y-5">
              <p className="text-sm text-ivory-50/60">A verification code was sent to <strong className="text-ivory-50">{email}</strong>.</p>
              <Input label="6-digit code" type="text" inputMode="numeric" maxLength={6} required value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="••••••" autoComplete="one-time-code" className="border-ivory-50/20 bg-navy-950/60 text-ivory-50" />
              <Button type="submit" loading={loading} variant="gold" className="w-full">Verify & Enter</Button>
              <button type="button" onClick={() => { setStep('credentials'); setOtp(''); }} className="w-full text-center text-xs uppercase tracking-wider text-ivory-50/50 hover:text-ivory-50">
                Back
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
