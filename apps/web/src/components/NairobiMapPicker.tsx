'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

interface NairobiMapPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

export default function NairobiMapPicker({ latitude, longitude, onChange }: NairobiMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);

  useEffect(() => {
    let isMounted = true;
    import('leaflet').then((L) => {
      if (!isMounted || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current).setView([latitude, longitude], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      const icon = L.divIcon({
        className: 'custom-pin',
        html: '<div style="width:18px;height:18px;border-radius:9999px;background:#246BCE;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4)"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const marker = L.marker([latitude, longitude], { icon, draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      map.on('click', (e: { latlng: { lat: number; lng: number } }) => {
        marker.setLatLng(e.latlng);
        onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });

      mapRef.current = map;
      markerRef.current = marker;
    });

    return () => {
      isMounted = false;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      const m = mapRef.current as { setView: (coords: [number, number]) => void };
      const mk = markerRef.current as { setLatLng: (coords: [number, number]) => void };
      mk.setLatLng([latitude, longitude]);
      m.setView([latitude, longitude]);
    }
  }, [latitude, longitude]);

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="h-56 w-full overflow-hidden rounded-xl border border-[#E2E8F0]" />
      <p className="text-xs text-slate-500">
        OpenStreetMap (Free Tier): Click or drag the pin to select your Nairobi home visit coordinates ({latitude.toFixed(4)}, {longitude.toFixed(4)}).
      </p>
    </div>
  );
}
