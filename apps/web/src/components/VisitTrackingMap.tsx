'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import { Navigation } from 'lucide-react';

interface VisitTrackingMapProps {
  patientLat: number;
  patientLng: number;
  patientLabel: string;
  providerLat?: number;
  providerLng?: number;
  providerLabel?: string;
}

export default function VisitTrackingMap({
  patientLat,
  patientLng,
  patientLabel,
  providerLat,
  providerLng,
  providerLabel,
}: VisitTrackingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    let active = true;
    import('leaflet').then((L) => {
      if (!active || !containerRef.current) return;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
      }

      const map = L.map(containerRef.current).setView([patientLat, patientLng], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);

      const patientIcon = L.divIcon({
        className: 'patient-pin',
        html: '<div style="width:18px;height:18px;border-radius:9999px;background:#246BCE;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.45)"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const points: [number, number][] = [[patientLat, patientLng]];
      L.marker([patientLat, patientLng], { icon: patientIcon }).addTo(map).bindPopup(`Patient: ${patientLabel}`);

      if (providerLat != null && providerLng != null) {
        const providerIcon = L.divIcon({
          className: 'provider-pin',
          html: '<div style="width:18px;height:18px;border-radius:9999px;background:#19A7A0;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.45)"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });
        L.marker([providerLat, providerLng], { icon: providerIcon })
          .addTo(map)
          .bindPopup(`Clinician: ${providerLabel || 'Assigned Provider'}`);
        points.push([providerLat, providerLng]);
        L.polyline(points, { color: '#246BCE', dashArray: '6, 6', weight: 3 }).addTo(map);
        map.fitBounds(points, { padding: [35, 35], maxZoom: 14 });
      }

      mapRef.current = map;
    });

    return () => {
      active = false;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }
    };
  }, [patientLat, patientLng, patientLabel, providerLat, providerLng, providerLabel]);

  const osmDirectionsUrl =
    providerLat != null && providerLng != null
      ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${providerLat}%2C${providerLng}%3B${patientLat}%2C${patientLng}`
      : `https://www.openstreetmap.org/?mlat=${patientLat}&mlon=${patientLng}#map=16/${patientLat}/${patientLng}`;

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="h-52 w-full overflow-hidden rounded-xl border border-[#E2E8F0]" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#246BCE]" /> Home ({patientLat.toFixed(4)}, {patientLng.toFixed(4)})</span>
          {providerLat != null && providerLng != null && (
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#19A7A0]" /> Clinician</span>
          )}
        </div>
        <a
          href={osmDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[#246BCE] hover:underline"
        >
          <Navigation className="h-3.5 w-3.5" /> OpenStreetMap Directions
        </a>
      </div>
    </div>
  );
}
