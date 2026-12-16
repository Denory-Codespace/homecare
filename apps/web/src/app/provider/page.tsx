'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Check, ClipboardList, Navigation, ShieldAlert, ShieldCheck, Stethoscope, X } from 'lucide-react';
import { apiFetch, formatDateTime } from '@/lib/api';

const VisitTrackingMap = dynamic(() => import('@/components/VisitTrackingMap'), { ssr: false });
import { useAuth } from '@/lib/auth-context';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  Select,
  StatCard,
} from '@/components/ui';

export default function ProviderPortalPage() {
  const { user, token, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<'appointments' | 'clinical' | 'availability' | 'verification'>('appointments');
  const [profile, setProfile] = useState<any | null>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  // Clinical workspace state
  const [activeBooking, setActiveBooking] = useState<any | null>(null);
  const [patientRecord, setPatientRecord] = useState<any | null>(null);
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [chiefComplaint, setChiefComplaint] = useState('Home clinical evaluation');
  const [bpSys, setBpSys] = useState('125');
  const [bpDia, setBpDia] = useState('80');
  const [hr, setHr] = useState('74');
  const [temp, setTemp] = useState('36.8');
  const [spo2, setSpo2] = useState('98');
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [rxSummary, setRxSummary] = useState('');
  const [rxInstructions, setRxInstructions] = useState('');
  const [followUpServiceId, setFollowUpServiceId] = useState('');
  const [followUpReason, setFollowUpReason] = useState('');

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [p, b, s] = await Promise.all([
        apiFetch<any>('/provider/me', { token }),
        apiFetch<any[]>('/bookings', { token }),
        apiFetch<any[]>('/services'),
      ]);
      setProfile(p);
      setBookings(b);
      setServices(s);
      if (s[0]) setFollowUpServiceId(s[0].id);
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) loadData();
    else if (!authLoading) setLoading(false);
  }, [token, authLoading, loadData]);

  if (authLoading || loading) return <LoadingState message="Loading Healthcare Professional Workspace..." />;

  if (!user || !token || !['DOCTOR', 'NURSE', 'PHYSIOTHERAPIST', 'LAB_PARTNER'].includes(user.role)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold text-[#123B65]">Healthcare Professional Portal</h1>
          <p className="text-sm text-slate-600">Sign in as a Doctor, Nurse, or Physiotherapist to access this workspace.</p>
          <Link href="/auth/login"><Button>Sign In</Button></Link>
        </Card>
      </div>
    );
  }

  const respondBooking = async (bookingId: string, decision: 'ACCEPT' | 'REJECT') => {
    setBusyAction(true);
    try {
      await apiFetch(`/bookings/${bookingId}/respond`, {
        method: 'POST',
        token,
        body: JSON.stringify({ decision }),
      });
      setFeedback({ tone: 'success', text: `Booking ${decision === 'ACCEPT' ? 'accepted' : 'declined'}.` });
      await loadData();
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const progressBooking = async (bookingId: string, toStatus: string) => {
    setBusyAction(true);
    try {
      await apiFetch(`/bookings/${bookingId}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ toStatus }),
      });
      await loadData();
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    } finally {
      setBusyAction(false);
    }
  };

  const openClinicalWorkspace = async (booking: any) => {
    setActiveBooking(booking);
    setTab('clinical');
    try {
      const rec = await apiFetch<any>(`/clinical/patients/${booking.patient.id}/record`, { token });
      setPatientRecord(rec);
      setConsultationId(booking.consultation?.id || null);
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  const startConsult = async () => {
    if (!activeBooking) return;
    const res = await apiFetch<any>(`/clinical/bookings/${activeBooking.id}/consultation/start`, {
      method: 'POST',
      token,
      body: JSON.stringify({ chiefComplaint }),
    });
    setConsultationId(res.id);
    setFeedback({ tone: 'success', text: 'Consultation session started.' });
    loadData();
  };

  const saveClinicalDocumentation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking || !consultationId) return;
    try {
      await apiFetch(`/clinical/patients/${activeBooking.patient.id}/vitals`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          consultationId,
          systolicBp: Number(bpSys),
          diastolicBp: Number(bpDia),
          heartRateBpm: Number(hr),
          temperatureC: Number(temp),
          spo2Pct: Number(spo2),
        }),
      });
      await apiFetch(`/clinical/consultations/${consultationId}/notes`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          noteType: user.role === 'DOCTOR' ? 'SOAP' : 'NURSING',
          subjective,
          objective,
          assessment,
          plan,
        }),
      });
      if (user.role === 'DOCTOR' && rxSummary.trim()) {
        await apiFetch(`/clinical/consultations/${consultationId}/prescriptions`, {
          method: 'POST',
          token,
          body: JSON.stringify({ medicationSummary: rxSummary, instructions: rxInstructions || 'Take as directed' }),
        });
      }
      if (followUpReason.trim() && followUpServiceId) {
        await apiFetch(`/clinical/consultations/${consultationId}/follow-ups`, {
          method: 'POST',
          token,
          body: JSON.stringify({
            recommendedServiceId: followUpServiceId,
            recommendedDate: new Date(Date.now() + 14 * 24 * 3600_000).toISOString(),
            reason: followUpReason,
          }),
        });
      }
      await apiFetch(`/clinical/consultations/${consultationId}/finalize`, { method: 'POST', token });
      setFeedback({ tone: 'success', text: 'Vitals, consultation note, and visit finalized & locked!' });
      const rec = await apiFetch<any>(`/clinical/patients/${activeBooking.patient.id}/record`, { token });
      setPatientRecord(rec);
      loadData();
    } catch (err) {
      setFeedback({ tone: 'danger', text: (err as Error).message });
    }
  };

  const isVerified = profile?.verificationStatus === 'VERIFIED';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#123B65]">{user.fullName}</h1>
          <p className="text-sm text-slate-600">Healthcare Professional & Clinical Consultation Workspace</p>
        </div>
        <Badge tone={isVerified ? 'green' : 'amber'}>Verification: {profile?.verificationStatus}</Badge>
      </div>

      {!isVerified && (
        <AlertBanner tone="warning" title="Credential Verification Required">
          Your professional account is currently <strong>{profile?.verificationStatus}</strong>. Unverified providers
          cannot appear in search results or accept patient visits until approved by Operations & Clinical Supervisors.
        </AlertBanner>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Pending Requests" value={bookings.filter((b) => b.status === 'PENDING_ACCEPTANCE' || b.status === 'ASSIGNED').length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Confirmed / Active" value={bookings.filter((b) => ['CONFIRMED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS'].includes(b.status)).length} icon={<Stethoscope className="h-5 w-5" />} />
        <StatCard label="Completed Visits" value={bookings.filter((b) => b.status === 'COMPLETED').length} icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
        <Button size="sm" variant={tab === 'appointments' ? 'primary' : 'outline'} onClick={() => setTab('appointments')}>
          Appointments ({bookings.length})
        </Button>
        <Button size="sm" variant={tab === 'clinical' ? 'primary' : 'outline'} onClick={() => setTab('clinical')}>
          Consultation Workspace
        </Button>
        <Button size="sm" variant={tab === 'availability' ? 'primary' : 'outline'} onClick={() => setTab('availability')}>
          Availability & Coverage
        </Button>
        <Button size="sm" variant={tab === 'verification' ? 'primary' : 'outline'} onClick={() => setTab('verification')}>
          Credentials & Scope
        </Button>
      </div>

      {feedback && <AlertBanner tone={feedback.tone}>{feedback.text}</AlertBanner>}

      {tab === 'appointments' && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <EmptyState title="No assigned visits yet" description="New patient requests will appear here." />
          ) : (
            bookings.map((b) => (
              <Card key={b.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#123B65]">{b.bookingReference}</span>
                      <Badge tone={b.status === 'COMPLETED' ? 'green' : 'blue'}>{b.status}</Badge>
                    </div>
                    <p className="font-medium">{b.service.name} • Patient: {b.patient.fullName}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(b.scheduledStartAt)} • {b.address.streetAddress}, {b.address.estateArea} ({b.address.subCounty})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(b.status === 'PENDING_ACCEPTANCE' || b.status === 'ASSIGNED') && (
                      <>
                        <Button size="sm" variant="secondary" loading={busyAction} onClick={() => respondBooking(b.id, 'ACCEPT')}>
                          <Check className="h-4 w-4" /> Accept
                        </Button>
                        <Button size="sm" variant="danger" loading={busyAction} onClick={() => respondBooking(b.id, 'REJECT')}>
                          <X className="h-4 w-4" /> Decline
                        </Button>
                      </>
                    )}
                    {b.status === 'CONFIRMED' && (
                      <Button size="sm" loading={busyAction} onClick={() => progressBooking(b.id, 'EN_ROUTE')}>Start Travel (En Route)</Button>
                    )}
                    {b.status === 'EN_ROUTE' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busyAction}
                          onClick={() => {
                            setBusyAction(true);
                            const sendLoc = async (lat: number, lng: number) => {
                              try {
                                await apiFetch('/provider/location', {
                                  method: 'PUT',
                                  token,
                                  body: JSON.stringify({ latitude: lat, longitude: lng }),
                                });
                                setFeedback({ tone: 'success', text: 'Live location updated for patient tracking.' });
                                await loadData();
                              } finally {
                                setBusyAction(false);
                              }
                            };
                            if (navigator.geolocation) {
                              navigator.geolocation.getCurrentPosition(
                                (pos) => sendLoc(pos.coords.latitude, pos.coords.longitude),
                                () => sendLoc((b.address.latitude + (profile?.baseLatitude ?? -1.2921)) / 2, (b.address.longitude + (profile?.baseLongitude ?? 36.8219)) / 2),
                              );
                            } else {
                              sendLoc((b.address.latitude + (profile?.baseLatitude ?? -1.2921)) / 2, (b.address.longitude + (profile?.baseLongitude ?? 36.8219)) / 2);
                            }
                          }}
                        >
                          <Navigation className="h-4 w-4" /> Share Live GPS
                        </Button>
                        <Button size="sm" loading={busyAction} onClick={() => progressBooking(b.id, 'ARRIVED')}>Mark Arrived</Button>
                      </>
                    )}
                    {['ARRIVED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED'].includes(b.status) && (
                      <Button size="sm" variant="outline" onClick={() => openClinicalWorkspace(b)}>
                        Clinical Workspace
                      </Button>
                    )}
                  </div>
                </div>

                {b.address && ['CONFIRMED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS'].includes(b.status) && (
                  <div className="border-t border-[#E2E8F0] pt-3">
                    <p className="mb-2 text-xs font-semibold text-[#123B65]">
                      Patient Home Pin • {b.address.streetAddress} {b.address.landmark ? `(Landmark: ${b.address.landmark})` : ''}
                    </p>
                    <VisitTrackingMap
                      patientLat={b.address.latitude}
                      patientLng={b.address.longitude}
                      patientLabel={`${b.patient.fullName} - ${b.address.streetAddress}`}
                      providerLat={profile?.currentLat ?? profile?.baseLatitude}
                      providerLng={profile?.currentLng ?? profile?.baseLongitude}
                      providerLabel={user.fullName}
                    />
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'clinical' && (
        !activeBooking ? (
          <EmptyState title="Select a Confirmed or In-Progress Visit" description="Open any confirmed appointment from the Appointments tab to document vitals and consultation notes." />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4">
              <h2 className="font-semibold text-[#123B65]">Patient Chart: {activeBooking.patient.fullName}</h2>
              <p className="text-xs text-slate-500">Booking: {activeBooking.bookingReference} • {activeBooking.service.name}</p>
              {patientRecord && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-lg bg-red-50 p-3 text-red-900">
                    <strong>Allergies:</strong> {patientRecord.allergies.map((a: any) => `${a.allergen} (${a.severity})`).join(', ') || 'None'}
                  </div>
                  <div className="rounded-lg bg-[#F5F8FC] p-3">
                    <strong>Existing Conditions:</strong> {patientRecord.conditions.map((c: any) => c.conditionName).join(', ') || 'None'}
                  </div>
                  <div className="space-y-1">
                    <strong>Recent Vitals:</strong>
                    {patientRecord.vitalSigns.slice(0, 3).map((v: any) => (
                      <p key={v.id} className="text-slate-600">
                        {formatDateTime(v.recordedAt)}: BP {v.systolicBp}/{v.diastolicBp}, HR {v.heartRateBpm}, SpO2 {v.spo2Pct}%
                      </p>
                    ))}
                  </div>
                </div>
              )}
              {!consultationId && (
                <div className="space-y-3 border-t border-[#E2E8F0] pt-3">
                  <Input label="Chief Complaint" value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} />
                  <Button onClick={startConsult}>Start Consultation Session</Button>
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <h2 className="font-semibold text-[#123B65]">Consultation Documentation & Finalization</h2>
              {!consultationId ? (
                <AlertBanner tone="info">Click &ldquo;Start Consultation Session&rdquo; to unlock vitals and SOAP documentation.</AlertBanner>
              ) : (
                <form onSubmit={saveClinicalDocumentation} className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <Input label="Systolic BP" value={bpSys} onChange={(e) => setBpSys(e.target.value)} />
                    <Input label="Diastolic BP" value={bpDia} onChange={(e) => setBpDia(e.target.value)} />
                    <Input label="HR (bpm)" value={hr} onChange={(e) => setHr(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input label="Temp (°C)" value={temp} onChange={(e) => setTemp(e.target.value)} />
                    <Input label="SpO2 (%)" value={spo2} onChange={(e) => setSpo2(e.target.value)} />
                  </div>
                  <Input label="Subjective" required value={subjective} onChange={(e) => setSubjective(e.target.value)} placeholder="Patient symptoms & history" />
                  <Input label="Objective" required value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="Exam findings" />
                  <Input label="Assessment" required value={assessment} onChange={(e) => setAssessment(e.target.value)} placeholder="Clinical impression" />
                  <Input label="Care Plan" required value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="Home management & education" />
                  {user.role === 'DOCTOR' && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input label="Prescription (Optional)" value={rxSummary} onChange={(e) => setRxSummary(e.target.value)} placeholder="e.g. Amlodipine 5mg OD x30d" />
                      <Input label="Rx Instructions" value={rxInstructions} onChange={(e) => setRxInstructions(e.target.value)} placeholder="Take once daily in morning" />
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Select label="Follow-Up Service" value={followUpServiceId} onChange={(e) => setFollowUpServiceId(e.target.value)}>
                      {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                    <Input label="Follow-Up Reason (Optional)" value={followUpReason} onChange={(e) => setFollowUpReason(e.target.value)} placeholder="14-day BP check" />
                  </div>
                  <Button type="submit" className="w-full" variant="secondary">
                    <ShieldAlert className="h-4 w-4" /> Save, Lock Notes & Complete Visit
                  </Button>
                </form>
              )}
            </Card>
          </div>
        )
      )}

      {tab === 'availability' && (
        <Card className="space-y-4">
          <h2 className="font-semibold text-[#123B65]">Weekly Availability & Nairobi Service Areas</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {profile?.availabilities?.map((a: any) => (
              <div key={a.id} className="rounded-lg border border-[#E2E8F0] p-3 text-sm">
                Day {a.dayOfWeek}: {a.startTime} – {a.endTime}
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              await apiFetch('/provider/availability', {
                method: 'PUT',
                token,
                body: JSON.stringify({
                  slots: [1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, startTime: '08:00', endTime: '18:00' })),
                }),
              });
              setFeedback({ tone: 'success', text: 'Mon–Sat 08:00–18:00 availability refreshed.' });
              loadData();
            }}
          >
            Reset Standard Mon–Sat (08:00–18:00) Schedule
          </Button>
        </Card>
      )}

      {tab === 'verification' && (
        <Card className="space-y-4">
          <h2 className="font-semibold text-[#123B65]">Submitted Qualifications & Approved Service Scope</h2>
          {profile?.qualifications?.map((q: any) => (
            <div key={q.id} className="rounded-lg border border-[#E2E8F0] p-3 text-sm">
              <strong>{q.regulatoryBody} - {q.registrationNumber}</strong> ({q.specialization}) • Status: <Badge tone="teal">{q.status}</Badge>
            </div>
          ))}
          <div>
            <p className="mb-2 text-sm font-semibold text-[#123B65]">Approved Services:</p>
            <div className="flex flex-wrap gap-2">
              {profile?.serviceEligibility?.map((e: any) => (
                <Badge key={e.id} tone="blue">{e.service.name}</Badge>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
