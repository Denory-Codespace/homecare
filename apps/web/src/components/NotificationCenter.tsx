'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, Volume2, VolumeX } from 'lucide-react';
import { apiFetch, formatDateTime } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge } from './ui';

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.08, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.26);
    });
  } catch {
    // Ignore autoplay restriction before user interaction
  }
}

export function NotificationCenter() {
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const list = await apiFetch<any[]>('/notifications', { token, silent: true });
      setItems(list);
      const unread = list.filter((n) => n.deliveryStatus !== 'READ');
      const hasNew = unread.some((n) => !knownIdsRef.current.has(n.id));
      if (!firstLoadRef.current && hasNew && soundEnabled) {
        playNotificationChime();
      }
      firstLoadRef.current = false;
      list.forEach((n) => knownIdsRef.current.add(n.id));
    } catch {
      // ignore background poll errors
    }
  }, [token, soundEnabled]);

  useEffect(() => {
    if (!token) {
      setItems([]);
      firstLoadRef.current = true;
      knownIdsRef.current.clear();
      return;
    }
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 8000);
    return () => clearInterval(timer);
  }, [token, fetchNotifications]);

  if (!user || !token) return null;

  const unreadCount = items.filter((n) => n.deliveryStatus !== 'READ').length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#123B65] hover:bg-[#F5F8FC]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <span className="text-sm font-bold text-[#123B65]">Live Alerts ({unreadCount} unread)</span>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
              title="Toggle notification chime"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#19A7A0]" /> : <VolumeX className="h-3.5 w-3.5" />}
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>
          </div>
          <div className="max-h-80 divide-y divide-[#E2E8F0] overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500">No notifications yet.</p>
            ) : (
              items.slice(0, 15).map((n) => (
                <div key={n.id} className={`p-3 text-xs ${n.deliveryStatus !== 'READ' ? 'bg-blue-50/50' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={n.channel === 'IN_APP' ? 'blue' : 'teal'}>{n.channel.replace('_SIMULATED', '')}</Badge>
                    <span className="text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#123B65]">{n.title}</p>
                  <p className="mt-0.5 text-slate-600">{n.bodySanitized}</p>
                  {n.deliveryStatus !== 'READ' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH', token, silent: true });
                        fetchNotifications();
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#246BCE] hover:underline"
                    >
                      <Check className="h-3 w-3" /> Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
