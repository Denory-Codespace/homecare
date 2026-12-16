import Link from 'next/link';
import { Button, Card } from '@/components/ui';

export default function HowItWorksPage() {
  const steps = [
    { step: '01', title: 'Pin Your Home', desc: 'Select Westlands, Kilimani, Karen, or pin any Nairobi address on the map.' },
    { step: '02', title: 'Choose Service & Safety Check', desc: 'Pick from 17 services and complete a quick safety check.' },
    { step: '03', title: 'Confirm via M-Pesa', desc: 'Once your clinician accepts, complete checkout and track arrival.' },
    { step: '04', title: 'Care & Records', desc: 'Receive your visit and view vitals, notes, and prescriptions online.' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <h1 className="text-3xl font-bold text-[#123B65]">How HomeCare Works</h1>
          <p className="mt-2 text-slate-600">Four simple steps from request to follow-up care.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {steps.map((s) => (
              <Card key={s.step} className="p-4">
                <span className="text-xs font-bold text-[#19A7A0]">STEP {s.step}</span>
                <h2 className="mt-1 font-semibold text-[#123B65]">{s.title}</h2>
                <p className="mt-1 text-xs text-slate-600">{s.desc}</p>
              </Card>
            ))}
          </div>
          <div className="mt-6">
            <Link href="/patient"><Button size="lg">Book a Visit</Button></Link>
          </div>
        </div>
        <img
          src="/images/physio-care.jpg"
          alt="Physiotherapist guiding home rehabilitation"
          className="h-96 w-full rounded-2xl border border-[#E2E8F0] object-cover shadow-sm"
        />
      </div>
    </div>
  );
}
