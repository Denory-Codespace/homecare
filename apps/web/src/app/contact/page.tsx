import { KENYA_EMERGENCY_GUIDANCE } from '@homecare/shared-types';
import { AlertBanner, Card } from '@/components/ui';

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-[#123B65]">Contact & Emergency Guidance</h1>
        <p className="mt-2 text-slate-600">Nairobi operations support desk and Kenyan medical emergency hotlines.</p>
      </div>
      <AlertBanner tone="danger" title="Medical Emergency Protocol">
        {KENYA_EMERGENCY_GUIDANCE.disclaimer}
      </AlertBanner>
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-semibold text-[#123B65]">Kenya Emergency Hotlines</h2>
          <ul className="space-y-2 text-sm text-slate-700">
            {KENYA_EMERGENCY_GUIDANCE.contacts.map((c) => (
              <li key={c.name} className="flex justify-between border-b border-[#E2E8F0] pb-2">
                <span>{c.name}</span>
                <strong className="text-red-700">{c.number}</strong>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="space-y-3">
          <h2 className="font-semibold text-[#123B65]">HomeCare Support Desk</h2>
          <p className="text-sm text-slate-600">Email: support@homecare.test</p>
          <p className="text-sm text-slate-600">Phone: +254 700 000 000</p>
          <p className="text-sm text-slate-600">Hours: Monday – Sunday, 07:00 – 21:00 EAT</p>
          <p className="text-xs text-slate-400">Platform by Denory Codespace</p>
        </Card>
      </div>
    </div>
  );
}
