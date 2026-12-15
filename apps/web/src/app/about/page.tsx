import { ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { Card } from '@/components/ui';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold text-[#123B65]">About HomeCare</h1>
        <p className="text-lg text-slate-600">
          HomeCare is an integrated digital health platform engineered to make safe, coordinated home medical and nursing
          care accessible across Nairobi and Kenya.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="space-y-2">
          <Users className="h-6 w-6 text-[#246BCE]" />
          <h2 className="font-semibold text-[#123B65]">For Patients & Families</h2>
          <p className="text-sm text-slate-600">
            Elderly patients, chronic disease patients, and busy families gain timely home visits and continuous medical records.
          </p>
        </Card>
        <Card className="space-y-2">
          <Stethoscope className="h-6 w-6 text-[#19A7A0]" />
          <h2 className="font-semibold text-[#123B65]">For Verified Professionals</h2>
          <p className="text-sm text-slate-600">
            A structured clinical workspace for consultations, vital signs, care plans, and transparent commission tracking.
          </p>
        </Card>
        <Card className="space-y-2">
          <ShieldCheck className="h-6 w-6 text-[#246BCE]" />
          <h2 className="font-semibold text-[#123B65]">Governance First</h2>
          <p className="text-sm text-slate-600">
            Built with strict role separation, immutable clinical addenda, and Kenya DPA (2019) / Digital Health Act (2023) readiness.
          </p>
        </Card>
      </div>
    </div>
  );
}
