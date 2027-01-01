'use client';

import { useEffect, useRef } from 'react';
import * as maplibregl from '@/lib/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { buildMapStyle, type Theme } from '@/lib/mapStyle';
import { createPinElement } from '@/lib/poster/pin';
import type { LngLat, PinIcon } from '@/lib/poster/types';

interface MapProps {
  initialCenter: LngLat;
  initialZoom: number;
  theme: Theme;
  pin: { place: LngLat; icon: PinIcon; color: string } | null;
  /** Lower than 1 when the preview is shown smaller than its full size. */
  pixelRatio: number;
  onReady: (map: maplibregl.Map | null) => void;
}

/** The interactive preview map. The map owns its camera, and the parent moves it through onReady. */
export default function Map({ initialCenter, initialZoom, theme, pin, pixelRatio, onReady }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const shownTheme = useRef(theme);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildMapStyle(shownTheme.current),
      center: initialCenter,
      zoom: initialZoom,
      pixelRatio,
      // The page and the poster both show the credit.
      attributionControl: false,
    });
    mapRef.current = map;
    onReady(map);
    return () => {
      onReady(null);
      mapRef.current = null;
      map.remove();
    };
    // The map is created once. Later changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.setPixelRatio(pixelRatio);
  }, [pixelRatio]);

  useEffect(() => {
    if (shownTheme.current === theme) return;
    shownTheme.current = theme;
    mapRef.current?.setStyle(buildMapStyle(theme));
  }, [theme]);

  const [lng, lat] = pin?.place ?? [];
  const { icon, color } = pin ?? {};
  useEffect(() => {
    if (!mapRef.current || lng === undefined || lat === undefined || !icon || !color) return;
    const marker = new maplibregl.Marker({ element: createPinElement(icon, color), anchor: 'bottom' })
      .setLngLat([lng, lat])
      .addTo(mapRef.current);
    return () => {
      marker.remove();
    };
  }, [lng, lat, icon, color]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
