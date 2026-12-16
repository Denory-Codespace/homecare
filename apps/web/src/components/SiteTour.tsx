'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { HelpCircle, MapPin, ShieldCheck, Stethoscope, X } from 'lucide-react';
import { Button } from './ui';

const TOUR_STORAGE_KEY = 'homecare_tour_seen_v1';

const TOUR_STEPS = [
  {
    icon: <MapPin className="h-6 w-6 text-[#19A7A0]" />,
    title: '1. Explore Services & Pin Your Home',
    desc: 'Browse 17 home-care services, check Nairobi clinicians, and pin your exact home location on OpenStreetMap.',
  },
  {
    icon: <ShieldCheck className="h-6 w-6 text-[#246BCE]" />,
    title: '2. Quick Safety Check & Booking',
    desc: 'Patients complete a 10-second safety check, book a verified doctor/nurse, and pay via M-Pesa checkout.',
  },
  {
    icon: <Stethoscope className="h-6 w-6 text-[#19A7A0]" />,
    title: '3. Live Tracking & Medical Records',
    desc: 'Track your clinician En Route on the map with live sound alerts, then review vitals and prescriptions.',
  },
];

export function TourTriggerButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#123B65] hover:bg-[#F5F8FC]"
      title="Open quick platform guide"
    >
      <HelpCircle className="h-3.5 w-3.5 text-[#19A7A0]" /> Guide
    </button>
  );
}

export function SiteTourModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    setStep(0);
  }, [open, pathname]);

  if (!open) return null;
  const current = TOUR_STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#19A7A0]">
            Quick Guide • Step {step + 1} of {TOUR_STEPS.length}
          </span>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-5 space-y-3">
          <div className="inline-flex rounded-xl bg-[#F5F8FC] p-3">{current.icon}</div>
          <h3 className="text-lg font-bold text-[#123B65]">{current.title}</h3>
          <p className="text-sm text-slate-600">{current.desc}</p>
        </div>

        <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4">
          <div className="flex gap-1.5">
            {TOUR_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full ${idx === step ? 'bg-[#246BCE]' : 'bg-slate-200'}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <Button size="sm" variant="outline" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            {step < TOUR_STEPS.length - 1 ? (
              <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  localStorage.setItem(TOUR_STORAGE_KEY, '1');
                  onClose();
                }}
              >
                Got It
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AutoFirstVisitTour({ onOpen }: { onOpen: () => void }) {
  useEffect(() => {
    const seen = localStorage.getItem(TOUR_STORAGE_KEY);
    if (!seen) {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
      onOpen();
    }
  }, [onOpen]);
  return null;
}
