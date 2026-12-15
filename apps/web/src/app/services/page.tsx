'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Stethoscope } from 'lucide-react';
import { apiFetch, formatKes } from '@/lib/api';
import { Badge, Button, Card, EmptyState, LoadingState } from '@/components/ui';

interface ServiceItem {
  id: string;
  code: string;
  name: string;
  description: string;
  eligibleCadres: string;
  estimatedDurationMins: number;
  basePriceKes: number;
  category: { id: string; name: string; slug: string };
}

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ServiceItem[]>('/services')
      .then(setServices)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = Array.from(new Map(services.map((s) => [s.category.slug, s.category])).values());
  const filtered = selectedCat === 'ALL' ? services : services.filter((s) => s.category.slug === selectedCat);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#123B65]">Healthcare Services Catalogue</h1>
          <p className="mt-1 text-slate-600">
            Live configurable services delivered only by credential-verified Kenyan professionals.
          </p>
        </div>
        <Link href="/patient">
          <Button>Book a Home Visit</Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={selectedCat === 'ALL' ? 'primary' : 'outline'} onClick={() => setSelectedCat('ALL')}>
          All Services ({services.length})
        </Button>
        {categories.map((c) => (
          <Button
            key={c.slug}
            size="sm"
            variant={selectedCat === c.slug ? 'primary' : 'outline'}
            onClick={() => setSelectedCat(c.slug)}
          >
            {c.name}
          </Button>
        ))}
      </div>

      {loading && <LoadingState message="Loading live service catalogue..." />}
      {error && <EmptyState title="Unable to load services" description={error} />}
      {!loading && !error && filtered.length === 0 && (
        <EmptyState title="No services found" description="Try selecting a different category." />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((svc) => (
          <Card key={svc.id} className="flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="teal">{svc.category.name}</Badge>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" /> {svc.estimatedDurationMins} mins
                </span>
              </div>
              <h2 className="text-lg font-semibold text-[#123B65]">{svc.name}</h2>
              <p className="text-sm text-slate-600">{svc.description}</p>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Stethoscope className="h-3.5 w-3.5 text-[#246BCE]" /> Eligible: {svc.eligibleCadres.replace(/,/g, ' • ')}
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
              <span className="text-base font-bold text-[#123B65]">{formatKes(svc.basePriceKes)}</span>
              <Link href={`/patient?serviceId=${svc.id}`}>
                <Button size="sm">Book Now</Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
