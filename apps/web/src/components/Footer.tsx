import Link from 'next/link';
import { HeartPulse, Phone, ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-[#123B65] text-slate-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-white">
            <HeartPulse className="h-5 w-5 text-[#19A7A0]" />
            <span className="text-lg font-bold">HomeCare</span>
          </div>
          <p className="text-sm text-slate-300">
            Healthcare at Your Doorstep. Connecting Nairobi families with verified Kenyan doctors, nurses, and physiotherapists.
          </p>
          <p className="inline-flex items-center gap-1.5 text-xs text-[#19A7A0]">
            <ShieldCheck className="h-4 w-4" /> Pitch-Ready MVP — Synthetic Data & Simulated Gateways
          </p>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Platform</h3>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/services" className="hover:text-white">Healthcare Services</Link></li>
            <li><Link href="/providers" className="hover:text-white">Verified Professionals</Link></li>
            <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
            <li><Link href="/auth/register" className="hover:text-white">Provider Registration</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Governance & Safety</h3>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/about" className="hover:text-white">Clinical Governance</Link></li>
            <li><Link href="/contact" className="hover:text-white">Emergency Disclaimer</Link></li>
            <li><span>Kenya DPA (2019) Aligned Architecture</span></li>
            <li><span>Digital Health Act (2023) Readiness</span></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Nairobi Support & Emergency</h3>
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#19A7A0]" /> Support: +254 700 000 000 (Demo)</li>
            <li>Nairobi County Coverage (Westlands, Kilimani, Karen, CBD, South B)</li>
            <li className="rounded-lg bg-red-950/60 p-2.5 text-xs text-red-100">
              Medical Emergency? Call <strong>999</strong>, <strong>112</strong>, or Kenya Red Cross <strong>1199</strong>.
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} HomeCare Kenya (Prototype MVP). Not certified for live clinical care.
      </div>
    </footer>
  );
}
