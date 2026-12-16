import { ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { Card } from '@/components/ui';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold text-[#123B65]">About HomeCare</h1>
          <p className="text-base leading-relaxed text-slate-600">
            Developed by <strong>Denory Codespace</strong>, HomeCare connects Kenyan families with licensed doctors,
            nurses, and physiotherapists for coordinated care at home.
          </p>
        </div>
        <img
          src="/images/nurse-care.jpg"
          alt="HomeCare registered nurse checking blood pressure at home"
          className="h-64 w-full rounded-2xl border border-[#E2E8F0] object-cover shadow-sm"
        />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="space-y-2">
          <Users className="h-6 w-6 text-[#246BCE]" />
          <h2 className="font-semibold text-[#123B65]">Patients & Caregivers</h2>
          <p className="text-sm text-slate-600">Book for yourself or elderly parents with shared follow-up records.</p>
        </Card>
        <Card className="space-y-2">
          <Stethoscope className="h-6 w-6 text-[#19A7A0]" />
          <h2 className="font-semibold text-[#123B65]">Verified Clinicians</h2>
          <p className="text-sm text-slate-600">Structured SOAP notes, vital tracking, and transparent earnings.</p>
        </Card>
        <Card className="space-y-2">
          <ShieldCheck className="h-6 w-6 text-[#246BCE]" />
          <h2 className="font-semibold text-[#123B65]">Clinical Privacy</h2>
          <p className="text-sm text-slate-600">Strict role separation keeps medical notes restricted to assigned clinicians.</p>
        </Card>
      </div>
    </div>
  );
}
