import Link from 'next/link';
import { HeartPulse, MapPin, Phone } from 'lucide-react';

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
            Licensed doctors, nurses, and physiotherapists delivering care directly to your home in Nairobi.
          </p>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Care & Booking</h3>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/services" className="hover:text-white">Services</Link></li>
            <li><Link href="/providers" className="hover:text-white">Verified Clinicians</Link></li>
            <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
            <li><Link href="/auth/register" className="hover:text-white">Join as a Clinician</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Safety & Trust</h3>
          <ul className="space-y-2 text-sm text-slate-300">
            <li><Link href="/about" className="hover:text-white">About HomeCare</Link></li>
            <li><Link href="/contact" className="hover:text-white">Emergency Hotlines</Link></li>
            <li><span>KMPDC / NCK / PCK Vetted</span></li>
            <li><span>Kenya DPA (2019) Aligned</span></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Nairobi Desk</h3>
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#19A7A0]" /> +254 700 000 000</li>
            <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#19A7A0]" /> Nairobi County, Kenya</li>
            <li className="rounded-lg bg-red-950/60 p-2.5 text-xs text-red-100">
              Emergency? Call <strong>999</strong>, <strong>112</strong>, or <strong>1199</strong>.
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} HomeCare Kenya • Engineered by <strong className="text-slate-200">Denory Codespace</strong>
      </div>
    </footer>
  );
}
