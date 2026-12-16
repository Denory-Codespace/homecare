'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HeartPulse, LogOut, Menu, PhoneCall, User, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { NotificationCenter } from './NotificationCenter';
import { AutoFirstVisitTour, SiteTourModal, TourTriggerButton } from './SiteTour';
import { Badge, Button } from './ui';

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const openTour = useCallback(() => setTourOpen(true), []);

  const portalHref = !user
    ? '/auth/login'
    : ['DOCTOR', 'NURSE', 'PHYSIOTHERAPIST', 'LAB_PARTNER'].includes(user.role)
      ? '/provider'
      : ['OPERATIONS_ADMIN', 'FINANCE_ADMIN', 'CLINICAL_SUPERVISOR', 'PROVIDER_COORDINATOR', 'SUPER_ADMIN'].includes(user.role)
        ? '/admin'
        : '/patient';

  const navLinks = [
    { href: '/services', label: 'Services' },
    { href: '/providers', label: 'Clinicians' },
    { href: '/how-it-works', label: 'How It Works' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
  ];

  return (
    <>
      <AutoFirstVisitTour onOpen={openTour} />
      <SiteTourModal open={tourOpen} onClose={() => setTourOpen(false)} />
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="bg-[#123B65] px-4 py-1.5 text-center text-xs text-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <PhoneCall className="h-3.5 w-3.5 text-[#19A7A0]" />
            <span>
              Providing Non-emergency home care. For emergencies: call <strong>999 / 112 / 1199</strong>.
            </span>
          </span>
        </div>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#246BCE] text-white shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-lg font-bold leading-none text-[#123B65]">HomeCare</span>
              <span className="block text-[11px] font-medium text-[#19A7A0]">Healthcare at Your Doorstep</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  pathname === link.href ? 'text-[#246BCE]' : 'text-[#172B4D] hover:text-[#246BCE]'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <TourTriggerButton onOpen={openTour} />
            <NotificationCenter />
            {user ? (
              <>
                <Badge tone="teal">{user.role.replace(/_/g, ' ')}</Badge>
                <Link href={portalHref}>
                  <Button size="sm" variant="primary">
                    <User className="h-4 w-4" /> Portal
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    logout();
                    router.push('/');
                  }}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Link href="/auth/login">
                  <Button size="sm" variant="outline">Sign In</Button>
                </Link>
                <Link href="/auth/register">
                  <Button size="sm" variant="primary">Book a Visit</Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <TourTriggerButton onOpen={openTour} />
            <NotificationCenter />
            <button
              aria-label="Toggle Menu"
              onClick={() => setOpen(!open)}
              className="rounded-lg p-2 text-[#172B4D] hover:bg-slate-100"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              {navLinks.map((link) => (
                <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="text-sm font-medium text-[#172B4D]">
                  {link.label}
                </Link>
              ))}
              <hr className="border-[#E2E8F0]" />
              {user ? (
                <>
                  <Link href={portalHref} onClick={() => setOpen(false)}>
                    <Button className="w-full" size="sm">Open Portal</Button>
                  </Link>
                  <Button className="w-full" size="sm" variant="outline" onClick={() => { logout(); setOpen(false); router.push('/'); }}>
                    Sign Out
                  </Button>
                </>
              ) : (
                <div className="flex gap-2">
                  <Link href="/auth/login" className="flex-1" onClick={() => setOpen(false)}>
                    <Button className="w-full" size="sm" variant="outline">Sign In</Button>
                  </Link>
                  <Link href="/auth/register" className="flex-1" onClick={() => setOpen(false)}>
                    <Button className="w-full" size="sm">Register</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
