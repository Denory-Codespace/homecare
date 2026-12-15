import Link from 'next/link';
import { Button, Card } from '@/components/ui';

export default function HowItWorksPage() {
  const steps = [
    { step: '01', title: 'Register & Set Home Location', desc: 'Create a patient or caregiver account, add dependants, and pin your Nairobi home address on OpenStreetMap.' },
    { step: '02', title: 'Safety Screening & Service Selection', desc: 'Choose from 17 clinical services and complete our quick red-flag emergency safety check.' },
    { step: '03', title: 'Select a Verified Professional', desc: 'Browse KMPDC/NCK/PCK-verified clinicians near your sub-county and request a time slot.' },
    { step: '04', title: 'Accept & Simulated M-Pesa Checkout', desc: 'Once the provider accepts, confirm your visit via M-Pesa checkout (simulated in this MVP).' },
    { step: '05', title: 'Home Visit & Clinical Record', desc: 'Track provider arrival, receive care, and access your vitals, notes, prescriptions, and follow-up plan.' },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-[#123B65]">How HomeCare Works</h1>
        <p className="mt-2 text-slate-600">A transparent, medically accountable workflow from booking to follow-up.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {steps.map((s) => (
          <Card key={s.step} className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#19A7A0]">Step {s.step}</span>
            <h2 className="text-lg font-semibold text-[#123B65]">{s.title}</h2>
            <p className="text-sm text-slate-600">{s.desc}</p>
          </Card>
        ))}
      </div>
      <Link href="/auth/login">
        <Button size="lg">Try the Interactive Demo Workflow</Button>
      </Link>
    </div>
  );
}
