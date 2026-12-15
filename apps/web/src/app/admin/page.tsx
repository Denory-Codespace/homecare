'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Calendar, CheckCircle2, CreditCard, Lock, ShieldCheck, Users } from 'lucide-react';
import { apiFetch, formatDateTime, formatKes } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  StatCard,
} from '@/components/ui';

type AdminTab = 'overview' | 'verifications' | 'bookings' | 'services' | 'finance' | 'audit';

export default function AdminDashboardPage() {
  const { user, token, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const [analytics, setAnalytics] = useState<any | null>(null);
  const [providers, setProviders] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const loadAdmin = useCallback(async () => {
    if (!token || !user) return;
    setLoading(true);
    try {
      const [ana, prov, book, svc, logs] = await Promise.all([
        apiFetch<any>('/admin/analytics', { token }),
        apiFetch<any[]>('/admin/providers', { token }),
        apiFetch<any[]>('/bookings', { token }),
        apiFetch<any[]>('/services'),
        apiFetch<any[]>('/admin/audit-logs', { token }).catch(() => []),
      ]);
      setAnalytics(ana);
      setProviders(prov);
      setBookings(book);
      setServices(svc);
      setAuditLogs(logs);

      if (['FINANCE_ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
        const fin = await apiFetch<any>('/admin/finance/ledger', { token }).catch(() => null);
        setLedger(fin);
      }
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [token, user]);

  useEffect(() => {
    if (token && user) loadAdmin();
    else if (!authLoading) setLoading(false);
  }, [token, user, authLoading, loadAdmin]);

  if (authLoading || loading) return <LoadingState message="Loading Admin Governance Portal..." />;

  const isAdmin =
    user &&
    ['OPERATIONS_ADMIN', 'FINANCE_ADMIN', 'CLINICAL_SUPERVISOR', 'PROVIDER_COORDINATOR', 'SUPER_ADMIN'].includes(user.role);

  if (!user || !token || !isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold text-[#123B65]">Administration & Governance Dashboard</h1>
          <p className="text-sm text-slate-600">Sign in as Operations Admin, Finance Admin, or Clinical Supervisor.</p>
          <Link href="/auth/login"><Button>Sign In</Button></Link>
        </Card>
      </div>
    );
  }

  const approveProvider = async (profId: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await apiFetch(`/admin/verifications/${profId}/decide`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          decision,
          notes: decision === 'APPROVED' ? 'Credentials verified in prototype review' : 'Incomplete documentation',
          approvedServiceIds: services.slice(0, 4).map((s) => s.id),
        }),
      });
      setFeedback({ tone: 'success', text: `Provider ${decision.toLowerCase()} successfully.` });
      loadAdmin();
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#123B65]">HomeCare Administration Console</h1>
          <p className="text-sm text-slate-600">Role: <strong>{user.role}</strong> • Strict clinical PHI isolation enforced</p>
        </div>
        <Badge tone="teal"><Lock className="mr-1 h-3 w-3" /> Least-Privilege Mode</Badge>
      </div>

      <AlertBanner tone="info" title="Privacy Boundary Active">
        Operations and Finance Administrators cannot query patient clinical notes, diagnoses, or prescriptions. All
        sensitive actions are logged in the immutable audit trail.
      </AlertBanner>

      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
        {(
          [
            ['overview', 'Overview & Analytics'],
            ['verifications', `Verifications (${providers.filter((p) => p.verificationStatus !== 'VERIFIED').length} pending)`],
            ['bookings', `Bookings (${bookings.length})`],
            ['services', `Services (${services.length})`],
            ['finance', 'Finance & M-Pesa Ledger'],
            ['audit', 'Audit Logs'],
          ] as [AdminTab, string][]
        ).map(([k, label]) => (
          <Button key={k} size="sm" variant={tab === k ? 'primary' : 'outline'} onClick={() => setTab(k)}>
            {label}
          </Button>
        ))}
      </div>

      {feedback && <AlertBanner tone={feedback.tone}>{feedback.text}</AlertBanner>}

      {tab === 'overview' && analytics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Registered Patients" value={analytics.totalPatients} icon={<Users className="h-5 w-5" />} />
          <StatCard label="Verified Providers" value={analytics.activeProviders} hint={`${analytics.pendingVerifications} pending`} icon={<ShieldCheck className="h-5 w-5" />} />
          <StatCard label="Total Bookings" value={analytics.totalBookings} hint={`${analytics.completedBookings} completed`} icon={<Calendar className="h-5 w-5" />} />
          <StatCard label="Simulated Revenue" value={formatKes(analytics.totalRevenueKes)} hint={`Commission: ${formatKes(analytics.totalCommissionKes)}`} icon={<CreditCard className="h-5 w-5" />} />
        </div>
      )}

      {tab === 'verifications' && (
        <div className="space-y-4">
          {providers.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#123B65]">{p.user.fullName}</span>
                  <Badge tone={p.verificationStatus === 'VERIFIED' ? 'green' : 'amber'}>{p.verificationStatus}</Badge>
                  <Badge tone="blue">{p.cadre}</Badge>
                </div>
                <p className="text-xs text-slate-600">
                  {p.qualifications.map((q: any) => `${q.regulatoryBody}: ${q.registrationNumber} (${q.specialization})`).join(' | ')}
                </p>
              </div>
              {p.verificationStatus !== 'VERIFIED' && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => approveProvider(p.id, 'APPROVED')}>
                    <CheckCircle2 className="h-4 w-4" /> Verify & Activate
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => approveProvider(p.id, 'REJECTED')}>
                    Reject
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Card key={b.id} className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <span className="font-bold text-[#123B65]">{b.bookingReference}</span> • {b.service.name} • Patient: {b.patient.fullName}
                <p className="text-xs text-slate-500">
                  {formatDateTime(b.scheduledStartAt)} • Provider: {b.professional?.user?.fullName || 'Unassigned'}
                </p>
              </div>
              <Badge tone={b.status === 'COMPLETED' ? 'green' : 'blue'}>{b.status}</Badge>
            </Card>
          ))}
        </div>
      )}

      {tab === 'services' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <Card key={s.id} className="space-y-2 text-sm">
              <div className="flex justify-between">
                <Badge tone="teal">{s.category.name}</Badge>
                <strong>{formatKes(s.basePriceKes)}</strong>
              </div>
              <p className="font-semibold text-[#123B65]">{s.name}</p>
              <p className="text-xs text-slate-500">Eligible: {s.eligibleCadres} • {s.estimatedDurationMins} mins</p>
            </Card>
          ))}
        </div>
      )}

      {tab === 'finance' && (
        !ledger ? (
          <EmptyState title="Finance Ledger Restricted" description="Sign in as Finance Admin (finance.admin@homecare.test) or Super Admin to manage transactions and refunds." />
        ) : (
          <div className="space-y-6">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-[#123B65]">Simulated M-Pesa Transactions</h2>
                <Badge tone="amber">DEMO LEDGER — NOT REAL MONEY</Badge>
              </div>
              {ledger.payments.map((p: any) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3 text-sm">
                  <div>
                    <strong>{p.booking?.bookingReference}</strong> • Receipt: {p.mpesaReceiptNumber || 'Pending'}
                    <p className="text-xs text-slate-500">{p.provider} • {p.phoneMasked}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold">{formatKes(p.amountKes)}</span>
                    <Badge tone={p.status === 'SUCCESSFUL' ? 'green' : 'amber'}>{p.status}</Badge>
                    {p.status === 'SUCCESSFUL' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiFetch(`/payments/${p.id}/refund`, {
                            method: 'POST',
                            token,
                            body: JSON.stringify({ reason: 'Admin demo refund' }),
                          });
                          loadAdmin();
                        }}
                      >
                        Refund
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </Card>

            <Card className="space-y-3">
              <h2 className="font-semibold text-[#123B65]">Provider Commissions (15% Platform / 85% Provider)</h2>
              {ledger.commissions.map((c: any) => (
                <div key={c.id} className="flex justify-between rounded-lg border border-[#E2E8F0] p-3 text-sm">
                  <span>{c.booking?.bookingReference} • {c.professional?.user?.fullName}</span>
                  <span>Gross {formatKes(c.grossAmountKes)} → Net {formatKes(c.providerNetKes)} (Fee {formatKes(c.platformCommission)})</span>
                </div>
              ))}
            </Card>
          </div>
        )
      )}

      {tab === 'audit' && (
        <Card className="space-y-2">
          <h2 className="flex items-center gap-2 font-semibold text-[#123B65]"><Activity className="h-4 w-4 text-[#246BCE]" /> Immutable Security & Operational Audit Trail</h2>
          {auditLogs.map((l) => (
            <div key={l.id} className="flex flex-wrap justify-between border-b border-[#E2E8F0] py-2 text-xs">
              <span>
                <strong>{l.action}</strong> ({l.resourceType}) by {l.actorUser?.email || l.actorRole}
              </span>
              <span className="text-slate-500">{l.outcome} • {formatDateTime(l.createdAt)}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
