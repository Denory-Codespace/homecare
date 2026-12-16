'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Award, Clock, MapPin, ShieldCheck, Star, X } from 'lucide-react';
import { apiFetch, formatKes } from '@/lib/api';
import { Badge, Button, Card, EmptyState, LoadingState, Select } from '@/components/ui';

const VisitTrackingMap = dynamic(() => import('@/components/VisitTrackingMap'), { ssr: false });

interface DiscoveredProvider {
  id: string;
  fullName: string;
  cadre: string;
  bio: string;
  yearsExperience: number;
  ratingAvg: number;
  ratingCount: number;
  baseLatitude: number;
  baseLongitude: number;
  qualifications: { regulatoryBody: string; registrationNumber: string; specialization: string }[];
  serviceAreas: { county: string; subCounty: string; radiusKm: number }[];
  services: { id: string; name: string; basePriceKes: number }[];
  availabilities: { dayOfWeek: number; startTime: string; endTime: string }[];
  distanceKm: number;
  estimatedTravelMins: number;
}

const CADRE_PHOTO: Record<string, string> = {
  DOCTOR: '/images/hero-homecare.jpg',
  NURSE: '/images/nurse-care.jpg',
  PHYSIOTHERAPIST: '/images/physio-care.jpg',
};

export default function ProvidersDirectoryPage() {
  const [providers, setProviders] = useState<DiscoveredProvider[]>([]);
  const [cadre, setCadre] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<DiscoveredProvider | null>(null);

  useEffect(() => {
    setLoading(true);
    const qs = cadre ? `?cadre=${cadre}` : '';
    apiFetch<DiscoveredProvider[]>(`/providers/discover${qs}`)
      .then(setProviders)
      .catch(() => setProviders([]))
      .finally(() => setLoading(false));
  }, [cadre]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#123B65]">Verified Clinicians</h1>
          <p className="mt-1 text-sm text-slate-600">Select a clinician to view full credentials, services, and coverage map.</p>
        </div>
        <div className="w-56">
          <Select label="Cadre" value={cadre} onChange={(e) => setCadre(e.target.value)}>
            <option value="">All Verified Cadres</option>
            <option value="DOCTOR">Doctor</option>
            <option value="NURSE">Registered Nurse</option>
            <option value="PHYSIOTHERAPIST">Physiotherapist</option>
          </Select>
        </div>
      </div>

      {loading && <LoadingState message="Finding verified clinicians..." />}
      {!loading && providers.length === 0 && (
        <EmptyState title="No clinicians found" description="Try another cadre filter." />
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {providers.map((p) => (
          <Card key={p.id} className="flex flex-col justify-between overflow-hidden p-0">
            <div>
              <div className="relative h-44 bg-slate-200">
                <img
                  src={CADRE_PHOTO[p.cadre] || '/images/hero-homecare.jpg'}
                  alt={p.fullName}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-[#123B65]">
                  {p.cadre}
                </span>
                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-50/95 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" /> {p.ratingAvg || '5.0'} ({p.ratingCount})
                </span>
              </div>
              <div className="space-y-2.5 p-5">
                <h2 className="text-lg font-bold text-[#123B65]">{p.fullName}</h2>
                <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" /> {p.qualifications[0]?.regulatoryBody} • {p.yearsExperience} yrs
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#246BCE]" /> {p.serviceAreas[0]?.subCounty} (~{p.distanceKm} km)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {p.services.slice(0, 3).map((s) => (
                    <Badge key={s.id} tone="blue">{s.name}</Badge>
                  ))}
                  {p.services.length > 3 && <Badge tone="neutral">+{p.services.length - 3} more</Badge>}
                </div>
              </div>
            </div>
            <div className="flex gap-2 border-t border-[#E2E8F0] p-4">
              <Button className="flex-1" size="sm" variant="outline" onClick={() => setSelected(p)}>
                View Profile
              </Button>
              <Link href="/patient" className="flex-1">
                <Button className="w-full" size="sm">Book Visit</Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>

      {/* Rich Clinician Profile Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={CADRE_PHOTO[selected.cadre] || '/images/hero-homecare.jpg'}
                  alt={selected.fullName}
                  className="h-16 w-16 rounded-full object-cover border-2 border-[#19A7A0]"
                />
                <div>
                  <Badge tone="teal">{selected.cadre}</Badge>
                  <h2 className="mt-1 text-xl font-bold text-[#123B65]">{selected.fullName}</h2>
                  <p className="text-xs text-slate-500">
                    {selected.yearsExperience} years experience • Rating {selected.ratingAvg || '5.0'}★ ({selected.ratingCount} reviews)
                  </p>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600">{selected.bio}</p>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-lg bg-[#F5F8FC] p-3">
                <p className="flex items-center gap-1 font-semibold text-[#123B65]"><Award className="h-4 w-4 text-[#19A7A0]" /> Licensing</p>
                {selected.qualifications.map((q, i) => (
                  <p key={i} className="mt-1 text-slate-600">{q.regulatoryBody} Reg #{q.registrationNumber} - {q.specialization}</p>
                ))}
              </div>
              <div className="rounded-lg bg-[#F5F8FC] p-3">
                <p className="flex items-center gap-1 font-semibold text-[#123B65]"><Clock className="h-4 w-4 text-[#246BCE]" /> Availability</p>
                <p className="mt-1 text-slate-600">{selected.availabilities.length} days/week • {selected.availabilities[0]?.startTime} – {selected.availabilities[0]?.endTime}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Approved Services</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {selected.services.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs">
                    <span className="font-medium text-[#123B65]">{s.name}</span>
                    <span className="font-bold text-[#19A7A0]">{formatKes(s.basePriceKes)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Nairobi Coverage Pin</p>
              <VisitTrackingMap
                patientLat={selected.baseLatitude}
                patientLng={selected.baseLongitude}
                patientLabel={`${selected.serviceAreas[0]?.subCounty || 'Nairobi'} Base`}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <Button variant="outline" onClick={() => setSelected(null)}>Close</Button>
              <Link href="/patient"><Button>Book Home Visit</Button></Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
