'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, ShieldCheck, Star } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Badge, Button, Card, EmptyState, LoadingState, Select } from '@/components/ui';

interface DiscoveredProvider {
  id: string;
  fullName: string;
  cadre: string;
  bio: string;
  yearsExperience: number;
  ratingAvg: number;
  ratingCount: number;
  qualifications: { regulatoryBody: string; specialization: string }[];
  serviceAreas: { county: string; subCounty: string; radiusKm: number }[];
  distanceKm: number;
  estimatedTravelMins: number;
}

export default function ProvidersDirectoryPage() {
  const [providers, setProviders] = useState<DiscoveredProvider[]>([]);
  const [cadre, setCadre] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = cadre ? `?cadre=${cadre}` : '';
    apiFetch<DiscoveredProvider[]>(`/providers/discover${qs}`)
      .then(setProviders)
      .catch(() => setProviders([]))
      .finally(() => setLoading(false));
  }, [cadre]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#123B65]">Find a Verified Healthcare Professional</h1>
          <p className="mt-1 text-slate-600">
            Only credential-verified doctors, nurses, and physiotherapists appear here. Unverified accounts are excluded.
          </p>
        </div>
        <div className="w-56">
          <Select label="Filter by Cadre" value={cadre} onChange={(e) => setCadre(e.target.value)}>
            <option value="">All Verified Cadres</option>
            <option value="DOCTOR">Doctor</option>
            <option value="NURSE">Registered Nurse</option>
            <option value="PHYSIOTHERAPIST">Physiotherapist</option>
          </Select>
        </div>
      </div>

      {loading && <LoadingState message="Discovering verified Nairobi professionals..." />}
      {!loading && providers.length === 0 && (
        <EmptyState title="No matching verified professionals" description="Try clearing the cadre filter." />
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {providers.map((p) => (
          <Card key={p.id} className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge tone="teal">{p.cadre}</Badge>
                  <h2 className="mt-2 text-lg font-semibold text-[#123B65]">{p.fullName}</h2>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" /> {p.ratingAvg || 'New'}
                </span>
              </div>
              <p className="text-sm text-slate-600">{p.bio}</p>
              <div className="space-y-1 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <ShieldCheck className="h-4 w-4" />
                  {p.qualifications.map((q) => `${q.regulatoryBody} Verified (${q.specialization})`).join(', ')}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#246BCE]" />
                  {p.serviceAreas.map((sa) => `${sa.subCounty}, ${sa.county}`).join(' • ')} (~{p.distanceKm} km / {p.estimatedTravelMins} mins ETA)
                </p>
              </div>
            </div>
            <Link href="/patient">
              <Button className="w-full" size="sm">Book Visit with {p.fullName.split(' ')[0]}</Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
