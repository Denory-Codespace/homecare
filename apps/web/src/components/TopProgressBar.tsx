'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { subscribeApiLoading } from '@/lib/api';

export function TopProgressBar() {
  const pathname = usePathname();
  const [apiBusy, setApiBusy] = useState(false);
  const [navBusy, setNavBusy] = useState(false);

  useEffect(() => {
    return subscribeApiLoading((count) => setApiBusy(count > 0));
  }, []);

  useEffect(() => {
    setNavBusy(false);
  }, [pathname]);

  useEffect(() => {
    const handleLinkClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('a');
      if (!target) return;
      const href = target.getAttribute('href');
      if (href && href.startsWith('/') && href !== pathname && !target.hasAttribute('download')) {
        setNavBusy(true);
      }
    };
    document.addEventListener('click', handleLinkClick);
    return () => document.removeEventListener('click', handleLinkClick);
  }, [pathname]);

  const active = apiBusy || navBusy;
  if (!active) return null;

  return (
    <div className="fixed left-0 right-0 top-0 z-50 h-1 overflow-hidden bg-blue-100">
      <div className="h-full w-1/2 animate-[pulse_0.9s_ease-in-out_infinite] rounded-r-full bg-gradient-to-r from-[#19A7A0] via-[#246BCE] to-[#123B65]" />
    </div>
  );
}
