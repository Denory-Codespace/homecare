import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  FileText,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { AlertBanner, Badge, Button, Card } from '@/components/ui';

export default function HomePage() {
  const highlights = [
    {
      icon: <ShieldCheck className="h-6 w-6 text-[#19A7A0]" />,
      title: 'Verified Kenyan Clinicians',
      desc: 'Every doctor, nurse, and physiotherapist is vetted against KMPDC, NCK, or PCK credentials before activation.',
    },
    {
      icon: <CalendarCheck className="h-6 w-6 text-[#246BCE]" />,
      title: 'Coordinated Home Visits',
      desc: 'Book for yourself, elderly parents, or dependants across Nairobi with real-time visit tracking.',
    },
    {
      icon: <FileText className="h-6 w-6 text-[#246BCE]" />,
      title: 'Longitudinal Medical Records',
      desc: 'Structured vital signs, consultation notes, prescriptions, and follow-up plans safely documented in one chart.',
    },
    {
      icon: <MapPin className="h-6 w-6 text-[#19A7A0]" />,
      title: 'Nairobi Neighbourhood Coverage',
      desc: 'Discover qualified providers serving Westlands, Kilimani, Karen, Langata, CBD, and surrounding zones.',
    },
  ];

  const featuredServices = [
    { name: 'Doctor Home Visits', price: 'KES 4,500', cadre: 'Licensed Physician' },
    { name: 'Nursing Home Visits', price: 'KES 2,500', cadre: 'Registered Nurse' },
    { name: 'Chronic Disease Monitoring', price: 'KES 3,000', cadre: 'Doctor / Nurse' },
    { name: 'Wound Dressing & Care', price: 'KES 2,800', cadre: 'Registered Nurse' },
    { name: 'Home Physiotherapy', price: 'KES 4,200', cadre: 'Physiotherapist' },
    { name: 'Post-Hospital Discharge Follow-Up', price: 'KES 4,000', cadre: 'Care Team' },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div className="space-y-6">
            <Badge tone="teal">Nairobi Launch Prototype • Zero-Budget MVP</Badge>
            <h1 className="text-4xl font-bold tracking-tight text-[#123B65] sm:text-5xl">
              Healthcare at Your Doorstep.
            </h1>
            <p className="text-lg leading-relaxed text-slate-600">
              HomeCare connects Kenyan patients, families, and caregivers with verified doctors, nurses, and
              physiotherapists for safe, accountable medical care at home—without hospital queues or Nairobi traffic.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/login">
                <Button size="lg">
                  Launch Interactive Demo <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/services">
                <Button size="lg" variant="outline">
                  Browse 17 Services
                </Button>
              </Link>
              <Link href="/auth/register">
                <Button size="lg" variant="secondary">
                  Join as a Clinician
                </Button>
              </Link>
            </div>
            <AlertBanner tone="warning" title="Not an Emergency Ambulance Service">
              HomeCare serves planned and non-emergency home healthcare needs. For chest pain, severe breathing
              difficulty, or acute trauma, call <strong>999 / 112 / 1199</strong> immediately.
            </AlertBanner>
          </div>

          <Card className="bg-[#F5F8FC] p-7">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-[#246BCE] p-2.5 text-white">
                    <Stethoscope className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-semibold text-[#123B65]">End-to-End Clinical Ecosystem</p>
                    <p className="text-xs text-slate-500">Live connected portals backed by SQLite + NestJS API</p>
                  </div>
                </div>
                <Badge tone="blue">Live MVP</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                  <Users className="h-5 w-5 text-[#246BCE]" />
                  <p className="mt-2 font-semibold text-[#123B65]">Patient & Family Portal</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Dependants, OSM map address pinning, red-flag safety gate, simulated M-Pesa checkout & records.
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                  <Activity className="h-5 w-5 text-[#19A7A0]" />
                  <p className="mt-2 font-semibold text-[#123B65]">Clinician Workspace</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Visit acceptance, vitals logging, locked SOAP notes, diagnoses, prescriptions & care plans.
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 text-xs text-slate-600">
                <strong className="text-[#123B65]">Privacy-First Architecture:</strong> Operations & Finance Admins
                manage bookings, verifications, and M-Pesa commissions without accessing clinical notes or diagnoses.
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Value Props */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-2xl font-bold text-[#123B65]">Built for Clinical Safety, Trust, and Continuity</h2>
          <p className="mt-2 text-slate-600">
            Designed specifically for Nairobi families, elderly care coordinators, and licensed Kenyan professionals.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => (
            <Card key={h.title} className="space-y-3">
              <div className="inline-flex rounded-lg bg-[#F5F8FC] p-2.5">{h.icon}</div>
              <h3 className="font-semibold text-[#123B65]">{h.title}</h3>
              <p className="text-sm leading-relaxed text-slate-600">{h.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Services Preview */}
      <section className="border-y border-[#E2E8F0] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#123B65]">Core Home Healthcare Services</h2>
              <p className="mt-1 text-slate-600">17 configurable medical, nursing, rehabilitation, and monitoring services.</p>
            </div>
            <Link href="/services">
              <Button variant="outline">View Full Service Catalogue</Button>
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredServices.map((s) => (
              <Card key={s.name} className="flex flex-col justify-between gap-3">
                <div>
                  <Badge tone="blue">{s.cadre}</Badge>
                  <h3 className="mt-3 font-semibold text-[#123B65]">{s.name}</h3>
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-sm">
                  <span className="font-bold text-[#19A7A0]">{s.price}</span>
                  <Link href="/patient" className="font-medium text-[#246BCE] hover:underline">
                    Book Visit →
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
