import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User as UserIcon, Phone } from 'lucide-react';
import { api } from '../api/client';
import type { ApiError } from '../api/client';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

type Step = 'details' | 'verify';

export default function Register() {
  const [step, setStep] = useState<Step>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleDetails(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await api.post<{ devCode?: string }>('/api/auth/register', { name, email, phone: phone || undefined });
      setDevCode(res.devCode ?? null);
      setStep('verify');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      await api.post('/api/auth/verify-register', { email, otp, password });
      navigate('/account');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="text-center">
        <h1 className="font-display text-4xl text-navy-800">Create account</h1>
        <p className="mt-2 text-sm text-charcoal-700/60">
          {step === 'details' ? 'Join Rajesh Fabrics — verify your email to continue' : `Enter the code sent to ${email}`}
        </p>
      </div>

      {error && <div className="mt-4 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {devCode && <div className="mt-4 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Dev mode — your code is <strong>{devCode}</strong></div>}

      {step === 'details' ? (
        <form onSubmit={handleDetails} className="mt-8 space-y-5">
          <Input label="Full name" required value={name} onChange={(e) => setName(e.target.value)}
            icon={<UserIcon size={16} />} placeholder="Your name" autoComplete="name" />
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            icon={<Mail size={16} />} placeholder="you@example.com" autoComplete="email" />
          <Input label="Phone (optional)" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
            icon={<Phone size={16} />} placeholder="+91 ..." autoComplete="tel" />
          <Button type="submit" loading={loading} className="w-full">Send Verification Code</Button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="mt-8 space-y-5">
          <Input label="6-digit code" type="text" inputMode="numeric" maxLength={6} required value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="••••••" autoComplete="one-time-code" />
          <Input label="Create password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
            icon={<Lock size={16} />} placeholder="Min. 8 characters, letters & numbers" autoComplete="new-password"
            hint="Must be at least 8 characters and include letters and numbers." />
          <Input label="Confirm password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)}
            icon={<Lock size={16} />} placeholder="Repeat password" autoComplete="new-password" />
          <Button type="submit" loading={loading} className="w-full">Complete Registration</Button>
          <button type="button" onClick={handleDetails} className="w-full text-center text-xs uppercase tracking-wider text-charcoal-700/60 hover:text-navy-800">
            Resend code
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-charcoal-700/60">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-gold-600 link-underline">Sign in</Link>
      </p>
    </div>
  );
}
