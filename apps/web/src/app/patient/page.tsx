'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Activity,
  Bell,
  Calendar,
  CreditCard,
  FileText,
  MapPin,
  Plus,
  ShieldAlert,
  Smartphone,
  Star,
  UserPlus,
} from 'lucide-react';
import { KENYA_EMERGENCY_GUIDANCE, RED_FLAG_SYMPTOMS } from '@homecare/shared-types';
import { apiFetch, formatDateTime, formatKes } from '@/lib/api';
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

const NairobiMapPicker = dynamic(() => import('@/components/NairobiMapPicker'), { ssr: false });
const VisitTrackingMap = dynamic(() => import('@/components/VisitTrackingMap'), { ssr: false });

type PatientTab = 'overview' | 'book' | 'appointments' | 'records' | 'family' | 'payments' | 'notifications';

export default function PatientPortalPage() {
  const { user, token, isLoading: authLoading } = useAuth();
  const [tab, setTab] = useState<PatientTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null);

  const [patients, setPatients] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [medicalRecord, setMedicalRecord] = useState<any | null>(null);

  // Booking wizard state
  const [selectedFlags, setSelectedFlags] = useState<string[]>([]);
  const [disclaimerAck, setDisclaimerAck] = useState(false);
  const [screeningResult, setScreeningResult] = useState<{ passed: boolean; blocked: boolean; message?: string }>({
    passed: false,
    blocked: false,
  });
  const [bookServiceId, setBookServiceId] = useState('');
  const [bookPatientId, setBookPatientId] = useState('');
  const [bookAddressId, setBookAddressId] = useState('');
  const [bookProviderId, setBookProviderId] = useState('');
  const [bookDate, setBookDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600_000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });
  const [bookReason, setBookReason] = useState('');

  // Simulated M-Pesa modal state
  const [mpesaBooking, setMpesaBooking] = useState<any | null>(null);
  const [mpesaPhone, setMpesaPhone] = useState('+254711000201');
  const [activePayment, setActivePayment] = useState<any | null>(null);

  // Dependant & Address forms
  const [depName, setDepName] = useState('');
  const [depRel, setDepRel] = useState('Mother');
  const [addrLabel, setAddrLabel] = useState('New Nairobi Residence');
  const [addrSubCounty, setAddrSubCounty] = useState('Westlands');
  const [addrEstate, setAddrEstate] = useState('Kileleshwa');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrLat, setAddrLat] = useState(-1.2833);
  const [addrLng, setAddrLng] = useState(36.7833);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [patRes, addrRes, svcRes, bookRes, payRes, notifRes] = await Promise.all([
        apiFetch<{ owned: any[]; caregiverFor: any[] }>('/patients/profile', { token }),
        apiFetch<any[]>('/patients/addresses/list', { token }),
        apiFetch<any[]>('/services'),
        apiFetch<any[]>('/bookings', { token }),
        apiFetch<any[]>('/payments', { token }),
        apiFetch<any[]>('/notifications', { token }),
      ]);
      const allPatients = [...patRes.owned, ...patRes.caregiverFor];
      setPatients(allPatients);
      setAddresses(addrRes);
      setServices(svcRes);
      setBookings(bookRes);
      setPayments(payRes);
      setNotifications(notifRes);

      if (allPatients[0]) {
        setBookPatientId((prev) => prev || allPatients[0].id);
        const rec = await apiFetch<any>(`/clinical/patients/${allPatients[0].id}/record`, { token }).catch(() => null);
        setMedicalRecord(rec);
      }
      if (addrRes[0]) setBookAddressId((prev) => prev || addrRes[0].id);
      if (svcRes[0]) setBookServiceId((prev) => prev || svcRes[0].id);
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) loadAll();
    else if (!authLoading) setLoading(false);
  }, [token, authLoading, loadAll]);

  useEffect(() => {
    if (!bookServiceId) return;
    const addr = addresses.find((a) => a.id === bookAddressId);
    const latQ = addr ? `&lat=${addr.latitude}&lng=${addr.longitude}` : '';
    apiFetch<any[]>(`/providers/discover?serviceId=${bookServiceId}${latQ}`)
      .then((list) => {
        setProviders(list);
        setBookProviderId(list[0]?.id || '');
      })
      .catch(() => setProviders([]));
  }, [bookServiceId, bookAddressId, addresses]);

  if (authLoading || loading) return <LoadingState message="Loading Patient Portal..." />;

  if (!user || !token) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold text-[#123B65]">Patient & Caregiver Portal</h1>
          <p className="text-sm text-slate-600">Sign in with your patient account or use the quick demo login.</p>
          <Link href="/auth/login">
            <Button>Go to Sign In</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const runScreening = async () => {
    setFeedback(null);
    try {
      const res = await apiFetch<{ blocked: boolean; message?: string }>('/emergency/screen', {
        method: 'POST',
        token,
        body: JSON.stringify({ selectedFlags, acknowledgedNonEmergencyDisclaimer: disclaimerAck }),
      });
      if (res.blocked) {
        setScreeningResult({ passed: false, blocked: true, message: res.message });
      } else {
        setScreeningResult({ passed: true, blocked: false });
      }
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/bookings', {
        method: 'POST',
        token,
        body: JSON.stringify({
          patientId: bookPatientId,
          serviceId: bookServiceId,
          addressId: bookAddressId,
          professionalId: bookProviderId || undefined,
          scheduledStartAt: new Date(bookDate).toISOString(),
          reasonForVisit: bookReason,
          redFlagScreeningPassed: true,
        }),
      });
      setFeedback({ tone: 'success', text: 'Home visit booking submitted! Provider has been notified.' });
      setBookReason('');
      setScreeningResult({ passed: false, blocked: false });
      setTab('appointments');
      loadAll();
    } catch (err) {
      setFeedback({ tone: 'danger', text: (err as Error).message });
    }
  };

  const initiateSimulatedMpesa = async () => {
    if (!mpesaBooking) return;
    try {
      const p = await apiFetch<any>('/payments/mpesa/stk-push', {
        method: 'POST',
        token,
        body: JSON.stringify({
          bookingId: mpesaBooking.id,
          phoneE164: mpesaPhone,
          idempotencyKey: `sim-${mpesaBooking.id}-${Date.now()}`,
        }),
      });
      setActivePayment(p);
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  const finalizeSimulatedMpesa = async (outcome: 'confirm' | 'fail') => {
    if (!activePayment) return;
    try {
      await apiFetch(`/payments/${activePayment.id}/simulate-${outcome}`, { method: 'POST', token });
      setFeedback({
        tone: outcome === 'confirm' ? 'success' : 'warning',
        text:
          outcome === 'confirm'
            ? 'Simulated M-Pesa payment confirmed (DEMO ONLY). Your appointment is now CONFIRMED.'
            : 'Simulated M-Pesa payment marked as FAILED.',
      });
      setMpesaBooking(null);
      setActivePayment(null);
      loadAll();
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  const addDependant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/patients/dependants', {
        method: 'POST',
        token,
        body: JSON.stringify({ fullName: depName, relationshipToPrimary: depRel }),
      });
      setDepName('');
      setFeedback({ tone: 'success', text: 'Dependant added with longitudinal medical chart.' });
      loadAll();
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/patients/addresses', {
        method: 'POST',
        token,
        body: JSON.stringify({
          label: addrLabel,
          subCounty: addrSubCounty,
          estateArea: addrEstate,
          streetAddress: addrStreet,
          latitude: addrLat,
          longitude: addrLng,
          isDefault: addresses.length === 0,
        }),
      });
      setAddrStreet('');
      setFeedback({ tone: 'success', text: 'Nairobi home address saved.' });
      loadAll();
    } catch (e) {
      setFeedback({ tone: 'danger', text: (e as Error).message });
    }
  };

  const unreadCount = notifications.filter((n) => n.deliveryStatus !== 'READ').length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#123B65]">Welcome, {user.fullName}</h1>
          <p className="text-xs text-slate-500">Patient & Family Care</p>
        </div>
        <Button onClick={() => setTab('book')}>
          <Plus className="h-4 w-4" /> Request Home Visit
        </Button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
        {(
          [
            ['overview', 'Overview'],
            ['book', 'Book a Visit'],
            ['appointments', `Appointments (${bookings.length})`],
            ['records', 'Medical Records'],
            ['family', 'Family & Addresses'],
            ['payments', 'Payments'],
            ['notifications', `Alerts (${unreadCount})`],
          ] as [PatientTab, string][]
        ).map(([key, label]) => (
          <Button key={key} size="sm" variant={tab === key ? 'primary' : 'outline'} onClick={() => setTab(key)}>
            {label}
          </Button>
        ))}
      </div>

      {feedback && <AlertBanner tone={feedback.tone}>{feedback.text}</AlertBanner>}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active Bookings" value={bookings.filter((b) => !['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(b.status)).length} icon={<Calendar className="h-5 w-5" />} />
            <StatCard label="Family Profiles" value={patients.length} icon={<UserPlus className="h-5 w-5" />} />
            <StatCard label="Saved Addresses" value={addresses.length} icon={<MapPin className="h-5 w-5" />} />
            <StatCard label="Unread Alerts" value={unreadCount} icon={<Bell className="h-5 w-5" />} />
          </div>

          <AlertBanner tone="warning" title="Non-Emergency Care Only">
            For life-threatening emergencies in Kenya, call <strong>999 / 112 / 1199</strong>.
          </AlertBanner>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <h2 className="font-semibold text-[#123B65]">Recent Appointments</h2>
              {bookings.length === 0 ? (
                <EmptyState title="No bookings yet" description="Request a doctor, nurse, or physiotherapist home visit." />
              ) : (
                bookings.slice(0, 4).map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-lg border border-[#E2E8F0] p-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#123B65]">{b.service.name}</p>
                      <p className="text-xs text-slate-500">{b.bookingReference} • {formatDateTime(b.scheduledStartAt)}</p>
                    </div>
                    <Badge tone={b.status === 'CONFIRMED' || b.status === 'COMPLETED' ? 'green' : 'blue'}>{b.status}</Badge>
                  </div>
                ))
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="font-semibold text-[#123B65]">Latest Vital Signs</h2>
              {medicalRecord?.vitalSigns?.[0] ? (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-[#F5F8FC] p-3">
                    <span className="text-xs text-slate-500">Blood Pressure</span>
                    <p className="font-bold text-[#123B65]">{medicalRecord.vitalSigns[0].systolicBp}/{medicalRecord.vitalSigns[0].diastolicBp} mmHg</p>
                  </div>
                  <div className="rounded-lg bg-[#F5F8FC] p-3">
                    <span className="text-xs text-slate-500">Heart Rate / SpO2</span>
                    <p className="font-bold text-[#123B65]">{medicalRecord.vitalSigns[0].heartRateBpm} bpm • {medicalRecord.vitalSigns[0].spo2Pct}%</p>
                  </div>
                </div>
              ) : (
                <EmptyState title="No vitals recorded yet" description="Vital signs logged during home visits appear here." />
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'book' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <div className="flex items-center gap-2 text-[#123B65]">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <h2 className="text-lg font-semibold">Step 1: Emergency Red-Flag Safety Check</h2>
            </div>
            <p className="text-xs text-slate-600">
              Select any symptoms currently affecting the patient. If none apply, check the disclaimer and click Verify Safety.
            </p>
            <div className="space-y-2">
              {RED_FLAG_SYMPTOMS.map((rf) => (
                <label key={rf.code} className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] p-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedFlags.includes(rf.code)}
                    onChange={(e) => {
                      setScreeningResult({ passed: false, blocked: false });
                      setSelectedFlags((prev) =>
                        e.target.checked ? [...prev, rf.code] : prev.filter((x) => x !== rf.code),
                      );
                    }}
                    className="mt-0.5"
                  />
                  <span>{rf.label}</span>
                </label>
              ))}
            </div>
            <label className="flex items-start gap-2.5 text-xs font-medium text-[#123B65]">
              <input
                type="checkbox"
                checked={disclaimerAck}
                onChange={(e) => setDisclaimerAck(e.target.checked)}
                className="mt-0.5"
              />
              <span>I confirm this is a non-emergency request and understand HomeCare is not an ambulance dispatch service.</span>
            </label>
            <Button type="button" variant="secondary" disabled={!disclaimerAck} onClick={runScreening}>
              Verify Safety Screening
            </Button>

            {screeningResult.blocked && (
              <AlertBanner tone="danger" title="Booking Blocked - Seek Emergency Care Immediately">
                <p>{screeningResult.message}</p>
                <p className="mt-2 font-bold">Kenya Emergency Numbers: 999 / 112 / 1199</p>
              </AlertBanner>
            )}
            {screeningResult.passed && (
              <AlertBanner tone="success">Safety check passed. Complete Step 2 to submit your visit request.</AlertBanner>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-lg font-semibold text-[#123B65]">Step 2: Visit Details & Provider</h2>
            <form onSubmit={submitBooking} className="space-y-4">
              <Select label="Patient Requiring Care" value={bookPatientId} onChange={(e) => setBookPatientId(e.target.value)} required>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName} {p.isDependant ? `(${p.relationshipToPrimary})` : '(Self)'}</option>
                ))}
              </Select>

              <Select label="Healthcare Service" value={bookServiceId} onChange={(e) => setBookServiceId(e.target.value)} required>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} - {formatKes(s.basePriceKes)}</option>
                ))}
              </Select>

              <Select label="Saved Nairobi Address" value={bookAddressId} onChange={(e) => setBookAddressId(e.target.value)} required>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>{a.label} ({a.estateArea}, {a.subCounty})</option>
                ))}
              </Select>

              <Select label="Verified Eligible Professional" value={bookProviderId} onChange={(e) => setBookProviderId(e.target.value)}>
                <option value="">Request Coordinator Assignment</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} ({p.cadre}) - ~{p.distanceKm} km ({p.estimatedTravelMins}m ETA)
                  </option>
                ))}
              </Select>

              <Input
                label="Preferred Appointment Date & Time"
                type="datetime-local"
                required
                value={bookDate}
                onChange={(e) => setBookDate(e.target.value)}
              />

              <Input
                label="Reason for Visit"
                required
                value={bookReason}
                onChange={(e) => setBookReason(e.target.value)}
                placeholder="e.g. Routine blood pressure & medication review"
              />

              <Button type="submit" className="w-full" disabled={!screeningResult.passed || addresses.length === 0}>
                Submit Home Visit Request
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-4">
          {mpesaBooking && (
            <Card className="border-2 border-[#19A7A0] bg-teal-50/40 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#123B65]">
                  <Smartphone className="h-5 w-5 text-[#19A7A0]" />
                  <h3 className="font-bold">Simulated M-Pesa STK Push Checkout (DEMO ONLY)</h3>
                </div>
                <Badge tone="amber">SIMULATED GATEWAY</Badge>
              </div>
              <p className="text-sm text-slate-700">
                Booking <strong>{mpesaBooking.bookingReference}</strong> • Amount: <strong>{formatKes(mpesaBooking.quotedPriceKes)}</strong>.
                No real Safaricom charge will occur.
              </p>
              {!activePayment ? (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-64">
                    <Input label="M-Pesa Phone (+254...)" value={mpesaPhone} onChange={(e) => setMpesaPhone(e.target.value)} />
                  </div>
                  <Button onClick={initiateSimulatedMpesa}>Send Simulated STK Push</Button>
                  <Button variant="outline" onClick={() => setMpesaBooking(null)}>Cancel</Button>
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-white p-4">
                  <p className="text-sm font-medium text-[#123B65]">
                    Simulated STK prompt sent to {activePayment.phoneMasked} (Checkout ID: <code>{activePayment.checkoutRequestId}</code>).
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Button variant="secondary" onClick={() => finalizeSimulatedMpesa('confirm')}>
                      Simulate Successful M-Pesa PIN Entry
                    </Button>
                    <Button variant="danger" onClick={() => finalizeSimulatedMpesa('fail')}>
                      Simulate Payment Failure
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {bookings.length === 0 ? (
            <EmptyState title="No appointments yet" description="Book your first home visit." />
          ) : (
            bookings.map((b) => (
              <Card key={b.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#123B65]">{b.bookingReference}</span>
                      <Badge tone={b.status === 'CONFIRMED' || b.status === 'COMPLETED' ? 'green' : b.status === 'PAYMENT_PENDING' ? 'amber' : 'blue'}>
                        {b.status}
                      </Badge>
                      <span className="text-sm font-semibold text-[#19A7A0]">{formatKes(b.quotedPriceKes)}</span>
                    </div>
                    <p className="font-medium text-[#172B4D]">{b.service.name} • {b.patient.fullName}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(b.scheduledStartAt)} • Clinician: {b.professional?.user?.fullName || 'Pending Assignment'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {b.status === 'PAYMENT_PENDING' && (
                      <Button size="sm" variant="secondary" onClick={() => { setMpesaBooking(b); setActivePayment(null); }}>
                        <CreditCard className="h-4 w-4" /> Pay via M-Pesa
                      </Button>
                    )}
                    {b.status === 'COMPLETED' && !b.review && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyAction}
                        onClick={async () => {
                          setBusyAction(true);
                          try {
                            await apiFetch(`/bookings/${b.id}/review`, {
                              method: 'POST',
                              token,
                              body: JSON.stringify({ rating: 5, comment: 'Professional and punctual home visit.' }),
                            });
                            setFeedback({ tone: 'success', text: '5-star rating saved.' });
                            await loadAll();
                          } finally {
                            setBusyAction(false);
                          }
                        }}
                      >
                        <Star className="h-4 w-4" /> Rate 5★
                      </Button>
                    )}
                    {['REQUESTED', 'PENDING_ACCEPTANCE', 'PAYMENT_PENDING'].includes(b.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyAction}
                        onClick={async () => {
                          setBusyAction(true);
                          try {
                            await apiFetch(`/bookings/${b.id}/status`, {
                              method: 'PATCH',
                              token,
                              body: JSON.stringify({ toStatus: 'CANCELLED', reason: 'Cancelled by patient' }),
                            });
                            await loadAll();
                          } finally {
                            setBusyAction(false);
                          }
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                {b.address && ['CONFIRMED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS'].includes(b.status) && b.professional && (
                  <div className="border-t border-[#E2E8F0] pt-3">
                    <p className="mb-2 text-xs font-semibold text-[#123B65]">Live Visit Map</p>
                    <VisitTrackingMap
                      patientLat={b.address.latitude}
                      patientLng={b.address.longitude}
                      patientLabel={b.address.label}
                      providerLat={b.professional.currentLat ?? b.professional.baseLatitude}
                      providerLng={b.professional.currentLng ?? b.professional.baseLongitude}
                      providerLabel={b.professional.user?.fullName}
                    />
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'records' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#123B65]">Medical Records</h2>
            <Select
              value={bookPatientId}
              onChange={async (e) => {
                setBookPatientId(e.target.value);
                const rec = await apiFetch<any>(`/clinical/patients/${e.target.value}/record`, { token }).catch(() => null);
                setMedicalRecord(rec);
              }}
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName}</option>
              ))}
            </Select>
          </div>

          {!medicalRecord ? (
            <EmptyState title="No medical record loaded" description="Select a patient profile." />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <h3 className="flex items-center gap-2 font-semibold text-[#123B65]"><Activity className="h-4 w-4 text-[#19A7A0]" /> Allergies, Conditions & Vitals</h3>
                <p className="text-xs text-slate-500">Allergies: {medicalRecord.allergies.map((a: any) => `${a.allergen} (${a.severity})`).join(', ') || 'None recorded'}</p>
                <p className="text-xs text-slate-500">Conditions: {medicalRecord.conditions.map((c: any) => c.conditionName).join(', ') || 'None recorded'}</p>
                <div className="space-y-2 pt-2">
                  {medicalRecord.vitalSigns.map((v: any) => (
                    <div key={v.id} className="rounded-lg bg-[#F5F8FC] p-2.5 text-xs">
                      <strong>{formatDateTime(v.recordedAt)}:</strong> BP {v.systolicBp}/{v.diastolicBp} • HR {v.heartRateBpm} • Temp {v.temperatureC ?? '-'}°C • SpO2 {v.spo2Pct ?? '-'}% • Glucose {v.bloodGlucoseMmol ?? '-'} mmol/L
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-3">
                <h3 className="flex items-center gap-2 font-semibold text-[#123B65]"><FileText className="h-4 w-4 text-[#246BCE]" /> Consultation Summaries & Prescriptions</h3>
                {medicalRecord.consultations.length === 0 ? (
                  <EmptyState title="No consultations yet" description="Completed home visit summaries and prescriptions appear here." />
                ) : (
                  medicalRecord.consultations.map((c: any) => (
                    <div key={c.id} className="space-y-2 rounded-lg border border-[#E2E8F0] p-3 text-sm">
                      <div className="flex justify-between">
                        <strong>{c.chiefComplaint}</strong>
                        <Badge tone="teal">{c.status}</Badge>
                      </div>
                      <p className="text-xs text-slate-500">Clinician: {c.professional?.user?.fullName}</p>
                      {c.notes.map((n: any) => (
                        <div key={n.id} className="rounded bg-[#F5F8FC] p-2 text-xs">
                          <p><strong>{n.noteType} v{n.versionNumber}:</strong> {n.assessment}</p>
                          <p className="text-slate-600">Plan: {n.plan}</p>
                        </div>
                      ))}
                      {c.prescriptions.map((rx: any) => (
                        <div key={rx.id} className="rounded border border-teal-200 bg-teal-50/40 p-2 text-xs">
                          <strong>Rx {rx.prescriptionNumber}:</strong> {rx.medicationSummary} - {rx.instructions}
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      {tab === 'family' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="font-semibold text-[#123B65]">Register Family Member / Dependant</h2>
            <form onSubmit={addDependant} className="space-y-3">
              <Input label="Dependant Full Name" required value={depName} onChange={(e) => setDepName(e.target.value)} placeholder="e.g. Samuel Njoroge" />
              <Select label="Relationship" value={depRel} onChange={(e) => setDepRel(e.target.value)}>
                <option value="Mother">Mother</option>
                <option value="Father">Father</option>
                <option value="Child">Child</option>
                <option value="Spouse">Spouse</option>
              </Select>
              <Button type="submit">Add Dependant</Button>
            </form>
            <div className="space-y-2 pt-2">
              {patients.map((p) => (
                <div key={p.id} className="flex justify-between rounded-lg border border-[#E2E8F0] p-2.5 text-sm">
                  <span>{p.fullName}</span>
                  <Badge tone="neutral">{p.isDependant ? p.relationshipToPrimary : 'Primary'}</Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-semibold text-[#123B65]">Add Nairobi Home Address (OpenStreetMap)</h2>
            <NairobiMapPicker
              latitude={addrLat}
              longitude={addrLng}
              onChange={(lat, lng) => {
                setAddrLat(lat);
                setAddrLng(lng);
              }}
            />
            <form onSubmit={addAddress} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Label" required value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} />
                <Input label="Sub-County" required value={addrSubCounty} onChange={(e) => setAddrSubCounty(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Estate / Area" required value={addrEstate} onChange={(e) => setAddrEstate(e.target.value)} />
                <Input label="Street & Gate / Apt" required value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} placeholder="Plot 12, Ring Rd" />
              </div>
              <Button type="submit">Save Home Address</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'payments' && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[#123B65]">Payment History</h2>
            <Badge tone="amber">SIMULATED M-PESA MODE</Badge>
          </div>
          {payments.length === 0 ? (
            <EmptyState title="No payment records yet" description="Payments appear here once an accepted booking enters simulated M-Pesa checkout." />
          ) : (
            payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3 text-sm">
                <div>
                  <p className="font-semibold text-[#123B65]">{p.booking?.bookingReference} • {p.booking?.service?.name}</p>
                  <p className="text-xs text-slate-500">
                    Receipt: {p.mpesaReceiptNumber || 'Pending'} • {p.provider} {p.isSimulated ? '(Simulated - Not Real Money)' : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#123B65]">{formatKes(p.amountKes)}</p>
                  <Badge tone={p.status === 'SUCCESSFUL' ? 'green' : p.status === 'FAILED' ? 'red' : 'amber'}>{p.status}</Badge>
                </div>
              </div>
            ))
          )}
        </Card>
      )}

      {tab === 'notifications' && (
        <Card className="space-y-3">
          <h2 className="font-semibold text-[#123B65]">In-App & Simulated SMS/Email Log</h2>
          {notifications.map((n) => (
            <div key={n.id} className="flex items-start justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3 text-sm">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="blue">{n.channel}</Badge>
                  <strong className="text-[#123B65]">{n.title}</strong>
                </div>
                <p className="mt-1 text-slate-600">{n.bodySanitized}</p>
                <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>
              {n.deliveryStatus !== 'READ' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH', token });
                    loadAll();
                  }}
                >
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
