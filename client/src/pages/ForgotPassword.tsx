import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import { api } from '../api/client';
import type { ApiError } from '../api/client';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

type Step = 'request' | 'reset';

export default function ForgotPassword() {
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRequest(e: FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await api.post<{ devCode?: string; message?: string }>('/api/auth/forgot-password/request', { email });
      setDevCode(res.devCode ?? null);
      setNotice(res.message ?? 'If an account exists, a reset code has been sent.');
      setStep('reset');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      await api.post('/api/auth/forgot-password/reset', { email, otp, password });
      setNotice('Password updated successfully. You can now sign in.');
      setStep('request');
      setEmail(''); setOtp(''); setPassword(''); setConfirm('');
    } catch (err) {
      setError((err as ApiError).message);
    } finally { setLoading(false); }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-16">
      <div className="text-center">
        <h1 className="font-display text-4xl text-navy-800">Reset password</h1>
        <p className="mt-2 text-sm text-charcoal-700/60">
          {step === 'request' ? 'We will email you a verification code' : `Enter the code sent to ${email}`}
        </p>
      </div>

      {error && <div className="mt-4 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="mt-4 rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
      {devCode && <div className="mt-4 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Dev mode — your code is <strong>{devCode}</strong></div>}

      {step === 'request' ? (
        <form onSubmit={handleRequest} className="mt-8 space-y-5">
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            icon={<Mail size={16} />} placeholder="you@example.com" autoComplete="email" />
          <Button type="submit" loading={loading} className="w-full">Send Reset Code</Button>
        </form>
      ) : (
        <form onSubmit={handleReset} className="mt-8 space-y-5">
          <Input label="6-digit code" type="text" inputMode="numeric" maxLength={6} required value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="••••••" autoComplete="one-time-code" />
          <Input label="New password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
            icon={<Lock size={16} />} placeholder="Min. 8 characters, letters & numbers" autoComplete="new-password" />
          <Input label="Confirm new password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)}
            icon={<Lock size={16} />} placeholder="Repeat password" autoComplete="new-password" />
          <Button type="submit" loading={loading} className="w-full">Update Password</Button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-charcoal-700/60">
        Remembered it? <Link to="/login" className="font-medium text-gold-600 link-underline">Back to sign in</Link>
      </p>
    </div>
  );
}
