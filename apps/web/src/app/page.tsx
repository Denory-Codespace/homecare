import Link from 'next/link';
import { ArrowRight, CalendarCheck, MapPin, ShieldCheck, Star } from 'lucide-react';
import { Button, Card } from '@/components/ui';

export default function HomePage() {
  const carePillars = [
    { image: '/images/hero-homecare.jpg', title: 'Doctor Home Visits', tag: 'KMPDC Licensed', price: 'From KES 3,800' },
    { image: '/images/nurse-care.jpg', title: 'Skilled Home Nursing', tag: 'NCK Registered', price: 'From KES 1,500' },
    { image: '/images/physio-care.jpg', title: 'Home Physiotherapy', tag: 'PCK Certified', price: 'From KES 3,800' },
    { image: '/images/family-care.jpg', title: 'Elderly & Family Care', tag: 'Caregiver Sync', price: 'From KES 3,200' },
  ];

  const stats = [
    { value: '17+', label: 'Home Services' },
    { value: '100%', label: 'Council-Verified' },
    { value: '45 min', label: 'Avg Arrival' },
    { value: 'M-Pesa', label: 'Easy Checkout' },
  ];

  return (
    <div>
      {/* Full-bleed Photographic Hero with clear background image */}
      <section className="relative overflow-hidden bg-[#123B65] text-white">
        <img
          src="/images/hero-homecare.jpg"
          alt="Kenyan doctor conducting a warm home consultation in Nairobi"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#123B65]/90 via-[#123B65]/55 to-[#123B65]/15" />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="max-w-xl space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur">
              <MapPin className="h-3.5 w-3.5 text-[#7ef3ec]" /> Nairobi County, Kenya
            </span>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Healthcare at Your Doorstep.
            </h1>
            <p className="text-lg text-slate-100">
              Verified doctors, nurses, and physiotherapists-at home in Nairobi.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/patient">
                <Button size="lg" variant="secondary">
                  Book a Home Visit <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/services">
                <Button size="lg" variant="white">
                  Explore Services
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Trust Bar */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-7 sm:px-6 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="text-center md:text-left">
              <p className="text-2xl font-bold text-[#123B65]">{s.value}</p>
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Visual Care Gallery */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#123B65] sm:text-3xl">Care at Home</h2>
          </div>
          <Link href="/providers" className="text-sm font-semibold text-[#246BCE] hover:underline">
            Meet Our Clinicians →
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {carePillars.map((item) => (
            <Link key={item.title} href="/services" className="group block overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="relative h-56 overflow-hidden bg-slate-200">
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#123B65]">
                  {item.tag}
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-[#123B65]">{item.title}</h3>
                <p className="mt-1 text-sm font-bold text-[#19A7A0]">{item.price}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Visual Split */}
      <section className="border-t border-[#E2E8F0] bg-white py-12">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] shadow-sm">
            <img
              src="/images/family-care.jpg"
              alt="Kenyan family relaxing at home after a home care visit"
              className="h-80 w-full object-cover"
            />
          </div>
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-[#123B65] sm:text-3xl">Built for Families & Caregivers</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Card className="p-4">
                <ShieldCheck className="h-5 w-5 text-[#19A7A0]" />
                <p className="mt-2 text-sm font-semibold text-[#123B65]">Verified Licensing</p>
              </Card>
              <Card className="p-4">
                <CalendarCheck className="h-5 w-5 text-[#246BCE]" />
                <p className="mt-2 text-sm font-semibold text-[#123B65]">Live Map Tracking</p>
              </Card>
              <Card className="p-4">
                <MapPin className="h-5 w-5 text-[#246BCE]" />
                <p className="mt-2 text-sm font-semibold text-[#123B65]">Nairobi Coverage</p>
              </Card>
              <Card className="p-4">
                <Star className="h-5 w-5 text-[#19A7A0]" />
                <p className="mt-2 text-sm font-semibold text-[#123B65]">Medical Records</p>
              </Card>
            </div>
            <div className="flex gap-3">
              <Link href="/auth/login"><Button size="lg">Get Started</Button></Link>
              <Link href="/auth/register"><Button size="lg" variant="outline">Join as Clinician</Button></Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
