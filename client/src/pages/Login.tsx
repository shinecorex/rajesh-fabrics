import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { api } from '../api/client';
import type { ApiError, User } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

export default function Login() {
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const { refresh } = useAuth();
  const navigate = useNavigate();

  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await api.post<{ user: User }>('/api/auth/login', { email, password });
      await refresh();
      navigate('/account');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await api.post<{ devCode?: string }>('/api/auth/login-otp/request', { email });
      setOtpSent(true);
      setDevCode(res.devCode ?? null);
      setNotice('If an account exists for this email, a verification code has been sent.');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await api.post<{ user: User }>('/api/auth/login-otp/verify', { email, otp });
      await refresh();
      navigate('/account');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="text-center">
        <h1 className="font-display text-4xl text-navy-800">Welcome back</h1>
        <p className="mt-2 text-sm text-charcoal-700/60">Sign in to your Rajesh Fabrics account</p>
      </div>

      <div className="mt-8 flex rounded-sm border border-ivory-200 bg-white p-1">
        {(['password', 'otp'] as const).map((m) => (
          <button key={m} onClick={() => { setMode(m); setError(''); setOtpSent(false); setNotice(''); }}
            className={`flex-1 py-2 text-xs font-medium uppercase tracking-widest transition-colors ${mode === m ? 'bg-navy-800 text-ivory-50' : 'text-charcoal-700/60 hover:text-navy-800'}`}>
            {m === 'password' ? 'Password' : 'Email Code'}
          </button>
        ))}
      </div>

      {error && <div className="mt-4 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="mt-4 rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
      {devCode && <div className="mt-4 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Dev mode — your code is <strong>{devCode}</strong></div>}

      {mode === 'password' ? (
        <form onSubmit={handlePasswordLogin} className="mt-8 space-y-5">
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            icon={<Mail size={16} />} placeholder="you@example.com" autoComplete="email" />
          <div>
            <Input label="Password" type={showPw ? 'text' : 'password'} required value={password}
              onChange={(e) => setPassword(e.target.value)} icon={<Lock size={16} />} placeholder="••••••••"
              autoComplete="current-password" className="pr-10" />
            <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-[38px] text-charcoal-700/50 hover:text-navy-800" aria-label="Toggle password">
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <div className="text-right">
            <Link to="/forgot-password" className="text-xs uppercase tracking-wider text-gold-600 link-underline">Forgot password?</Link>
          </div>
          <Button type="submit" loading={loading} className="w-full">Sign In</Button>
        </form>
      ) : !otpSent ? (
        <form onSubmit={handleRequestOtp} className="mt-8 space-y-5">
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            icon={<Mail size={16} />} placeholder="you@example.com" autoComplete="email" />
          <Button type="submit" loading={loading} className="w-full">Send Login Code</Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="mt-8 space-y-5">
          <Input label="6-digit code" type="text" inputMode="numeric" maxLength={6} required value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="••••••" autoComplete="one-time-code" />
          <Button type="submit" loading={loading} className="w-full">Verify & Sign In</Button>
          <button type="button" onClick={() => setOtpSent(false)} className="w-full text-center text-xs uppercase tracking-wider text-charcoal-700/60 hover:text-navy-800">
            Use a different email
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-charcoal-700/60">
        New to Rajesh Fabrics?{' '}
        <Link to="/register" className="font-medium text-gold-600 link-underline">Create an account</Link>
      </p>
    </div>
  );
}
