'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { SessionUser, useAuth } from '@/lib/auth-context';
import { AlertBanner, Button, Card, Input, Select } from '@/components/ui';

export default function RegisterPage() {
  const { setSession } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'PATIENT' | 'PROVIDER'>('PATIENT');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneE164, setPhoneE164] = useState('+2547');
  const [password, setPassword] = useState('');
  const [patientRole, setPatientRole] = useState<'PATIENT' | 'CAREGIVER'>('PATIENT');

  // Provider fields
  const [cadre, setCadre] = useState<'DOCTOR' | 'NURSE' | 'PHYSIOTHERAPIST' | 'LAB_PARTNER'>('NURSE');
  const [regulatoryBody, setRegulatoryBody] = useState('NCK');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [specialization, setSpecialization] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'PATIENT') {
        const res = await apiFetch<{ accessToken: string; user: SessionUser }>('/auth/register/patient', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, phoneE164, password, role: patientRole }),
        });
        setSession(res.accessToken, res.user);
        router.push('/patient');
      } else {
        const res = await apiFetch<{ accessToken: string; user: SessionUser }>('/auth/register/provider', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            phoneE164,
            password,
            cadre,
            regulatoryBody,
            registrationNumber,
            licenseNumber,
            specialization,
            yearsExperience: 3,
          }),
        });
        setSession(res.accessToken, res.user);
        router.push('/provider');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <Card className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#123B65]">Create Your HomeCare Account</h1>
          <p className="mt-1 text-sm text-slate-600">
            Prototype environment — register using synthetic test details only.
          </p>
        </div>

        <div className="flex gap-2 rounded-lg bg-[#F5F8FC] p-1">
          <button
            type="button"
            onClick={() => setTab('PATIENT')}
            className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
              tab === 'PATIENT' ? 'bg-white text-[#123B65] shadow-sm' : 'text-slate-600'
            }`}
          >
            Patient / Caregiver
          </button>
          <button
            type="button"
            onClick={() => setTab('PROVIDER')}
            className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
              tab === 'PROVIDER' ? 'bg-white text-[#123B65] shadow-sm' : 'text-slate-600'
            }`}
          >
            Healthcare Professional
          </button>
        </div>

        {error && <AlertBanner tone="danger">{error}</AlertBanner>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Asha Wanjiru" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="asha@homecare.test" />
            <Input label="Kenyan Phone (+254...)" required value={phoneE164} onChange={(e) => setPhoneE164(e.target.value)} />
          </div>

          {tab === 'PATIENT' ? (
            <Select label="Account Type" value={patientRole} onChange={(e) => setPatientRole(e.target.value as 'PATIENT' | 'CAREGIVER')}>
              <option value="PATIENT">Patient (Booking for self / family)</option>
              <option value="CAREGIVER">Family Caregiver</option>
            </Select>
          ) : (
            <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-[#F5F8FC] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#123B65]">
                Professional Credentials (Unverified until Admin/Supervisor Approval)
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Cadre" value={cadre} onChange={(e) => setCadre(e.target.value as typeof cadre)}>
                  <option value="DOCTOR">Medical Doctor</option>
                  <option value="NURSE">Registered Nurse</option>
                  <option value="PHYSIOTHERAPIST">Physiotherapist</option>
                  <option value="LAB_PARTNER">Lab Partner</option>
                </Select>
                <Select label="Regulatory Body" value={regulatoryBody} onChange={(e) => setRegulatoryBody(e.target.value)}>
                  <option value="KMPDC">KMPDC (Doctors)</option>
                  <option value="NCK">NCK (Nurses)</option>
                  <option value="PCK">PCK (Physiotherapists)</option>
                  <option value="KMLTTB">KMLTTB (Lab)</option>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Registration Number" required value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="e.g. NCK-12345" />
                <Input label="Annual License Number" required value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} placeholder="e.g. LIC-2026-88" />
              </div>
              <Input label="Primary Specialization" required value={specialization} onChange={(e) => setSpecialization(e.target.value)} placeholder="e.g. Home Nursing & Wound Care" />
            </div>
          )}

          <Input label="Password (min 8 characters)" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating Account...' : tab === 'PATIENT' ? 'Register & Open Patient Portal' : 'Submit Provider Application'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
