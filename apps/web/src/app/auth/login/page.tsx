'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { SessionUser, useAuth } from '@/lib/auth-context';
import { AlertBanner, Button, Card, Input } from '@/components/ui';

const DEMO_ACCOUNTS = [
  { label: 'Patient (Amara Njoroge)', email: 'amara.patient@homecare.test', route: '/patient' },
  { label: 'Verified Doctor (Dr. Wanjiku)', email: 'dr.wanjiku@homecare.test', route: '/provider' },
  { label: 'Verified Nurse (Grace Omondi)', email: 'nurse.omondi@homecare.test', route: '/provider' },
  { label: 'Operations Admin (Verify & Assign)', email: 'ops.admin@homecare.test', route: '/admin' },
  { label: 'Finance Admin (M-Pesa Ledger)', email: 'finance.admin@homecare.test', route: '/admin' },
  { label: 'Clinical Supervisor (Clinical Oversight)', email: 'clinical.supervisor@homecare.test', route: '/admin' },
];

export default function LoginPage() {
  const { setSession } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const performLogin = async (loginEmail: string, loginPass: string, preferredRoute?: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: SessionUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      setSession(res.accessToken, res.user);
      if (preferredRoute) {
        router.push(preferredRoute);
      } else if (['DOCTOR', 'NURSE', 'PHYSIOTHERAPIST', 'LAB_PARTNER'].includes(res.user.role)) {
        router.push('/provider');
      } else if (['OPERATIONS_ADMIN', 'FINANCE_ADMIN', 'CLINICAL_SUPERVISOR', 'SUPER_ADMIN', 'PROVIDER_COORDINATOR'].includes(res.user.role)) {
        router.push('/admin');
      } else {
        router.push('/patient');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2">
      <Card className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#123B65]">Sign In to HomeCare</h1>
          <p className="mt-1 text-sm text-slate-600">Access your Patient, Healthcare Professional, or Admin workspace.</p>
        </div>

        {error && <AlertBanner tone="danger">{error}</AlertBanner>}

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            performLogin(email, password);
          }}
        >
          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
          <Input
            label="Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <Button type="submit" className="w-full" disabled={loading}>
            <Lock className="h-4 w-4" /> {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="text-center text-sm text-slate-600">
          New to HomeCare?{' '}
          <Link href="/auth/register" className="font-semibold text-[#246BCE] hover:underline">
            Register an Account
          </Link>
        </p>
      </Card>

      <Card className="space-y-4 bg-[#F5F8FC]">
        <div className="flex items-center gap-2 text-[#123B65]">
          <Sparkles className="h-5 w-5 text-[#19A7A0]" />
          <h2 className="text-lg font-semibold">Pitch Demo: Quick Synthetic Login</h2>
        </div>
        <p className="text-xs text-slate-600">
          Use these pre-seeded synthetic Kenyan accounts (password: <code>HomeCareDemo!2026</code>) to demonstrate all
          portals immediately.
        </p>
        <div className="grid gap-2.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={loading}
              onClick={() => performLogin(acc.email, 'HomeCareDemo!2026', acc.route)}
              className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-left text-sm transition hover:border-[#246BCE] hover:bg-blue-50/40"
            >
              <div>
                <p className="font-semibold text-[#123B65]">{acc.label}</p>
                <p className="text-xs text-slate-500">{acc.email}</p>
              </div>
              <span className="text-xs font-semibold text-[#246BCE]">Sign In →</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
