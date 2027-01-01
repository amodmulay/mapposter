'use client';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PosterPreview from '@/components/PosterPreview';
import StatisticsChoice from '@/components/StatisticsChoice';
import SearchBar from '@/components/SearchBar';
import Sidebar, { type PosterSettings } from '@/components/Sidebar';
import Intro from '@/components/Intro';
import SponsorSlot from '@/components/SponsorSlot';
import layouts from '@/data/layouts.json';
import themes from '@/data/themes.json';
import { startVisit, track, trackDesign } from '@/lib/analytics';
import { placeLabels, type Area, type Place } from '@/lib/geocoding';
import type { Theme } from '@/lib/mapStyle';
import { computePoster } from '@/lib/poster/layout';
import { RESOLUTIONS } from '@/lib/poster/options';
import type { ExportFormat, LngLat, PosterLabels, PosterLayout } from '@/lib/poster/types';

/** Lochhausen, a district in the west of Munich. */
const START_PLACE: LngLat = [11.4058, 48.1802];
const START_ZOOM = 13;
const PLACE_ZOOM = 15;

const START_SETTINGS: PosterSettings = {
  theme: themes[0] as Theme,
  layout: layouts[0] as PosterLayout,
  resolution: RESOLUTIONS[0],
  padding: 'default',
  pinIcon: 'pin',
  pinColor: '#ef4444',
  labels: {
    title: 'LOCHHAUSEN',
    subtitle: 'MUNICH, GERMANY',
    showCoordinates: true,
    showPin: true,
    showKiesel: false,
    titleColor: null,
    subtitleColor: null,
    coordsColor: null,
    italic: false,
    underline: false,
    fontId: 'classic',
    titleSize: 140,
    subtitleSize: 60,
    coordsSize: 40,
    titleSpacing: 10,
    subtitleSpacing: 10,
    coordsSpacing: 2,
  },
};

export default function Home() {
  const [settings, setSettings] = useState(START_SETTINGS);
  /** The place the pin and coordinates refer to. Moving the map does not change it. */
  const [place, setPlace] = useState<LngLat>(START_PLACE);
  const mapRef = useRef<MapLibreMap | null>(null);
  /** For the statistics. Null until the visitor picks a place. */
  const areaRef = useRef<Area | null>(null);

  useEffect(startVisit, []);

  const { theme, layout, resolution, padding, labels, pinIcon, pinColor } = settings;
  const spec = useMemo(
    () => computePoster({ resolution, layout, padding, theme, labels, place }),
    [resolution, layout, padding, theme, labels, place],
  );
  const pin = labels.showPin ? { place, icon: pinIcon, color: pinColor } : null;

  const changeSettings = (changes: Partial<PosterSettings>) =>
    setSettings((current) => ({ ...current, ...changes }));
  const changeLabels = (changes: Partial<PosterLabels>) =>
    setSettings((current) => ({ ...current, labels: { ...current.labels, ...changes } }));

  const handleMapReady = useCallback((map: MapLibreMap | null) => {
    mapRef.current = map;
  }, []);

  const handlePlaceSelect = ({ lng, lat, name, area }: Place) => {
    areaRef.current = area ?? null;
    track('place', { area });
    setPlace([lng, lat]);
    changeLabels(placeLabels(name));
    mapRef.current?.jumpTo({ center: [lng, lat], zoom: PLACE_ZOOM });
  };

  const movePlaceToCenter = () => {
    const center = mapRef.current?.getCenter();
    if (!center) return;
    areaRef.current = null;
    setPlace([center.lng, center.lat]);
  };

  const handleExport = async (format: ExportFormat) => {
    const map = mapRef.current;
    if (!map) throw new Error('The map is still loading.');
    const center = map.getCenter();
    const camera = {
      center: [center.lng, center.lat] as LngLat,
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
    };
    const details = {
      format, size: resolution.id, theme: theme.id, layout: layout.id, pin: labels.showPin ? pinIcon : 'none', area: areaRef.current,
    };
    track('export_start', details);
    try {
      const { exportPoster } = await import('@/lib/poster/export');
      await exportPoster({ format, resolution, spec, theme, camera, pin, title: labels.title });
    } catch (error) {
      track('export_failed', details);
      throw error;
    }
    track('export', details);
  };

  return (
    <div className="flex h-dvh flex-col-reverse overflow-hidden md:flex-row">
      <Intro />
      <Sidebar
        settings={settings}
        onChange={(changes) => {
          trackDesign();
          changeSettings(changes);
        }}
        onLabelsChange={(changes) => {
          trackDesign();
          changeLabels(changes);
        }}
        onMovePlaceToCenter={movePlaceToCenter}
        onExport={handleExport}
      />
      <main className="flex h-[50dvh] min-w-0 flex-none flex-col gap-3 p-3 md:h-full md:flex-1 md:gap-6 md:p-6">
        <SearchBar onSelect={handlePlaceSelect} />
        <PosterPreview
          spec={spec}
          theme={theme}
          pin={pin}
          initialCenter={START_PLACE}
          initialZoom={START_ZOOM}
          onMapReady={handleMapReady}
        />
        <SponsorSlot placement="preview" className="mx-auto hidden w-full max-w-md bg-white text-slate-700 md:block" />
        <p className="text-center text-xs text-slate-500">
          <a className="underline" href="https://openfreemap.org">OpenFreeMap</a>{' '}
          <a className="underline" href="https://www.openmaptiles.org/">© OpenMapTiles</a>{' '}
          Data from <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>{' '}
          · <a className="underline" href="/privacy" target="_blank">Privacy</a>{' '}
          · <a className="underline" href="/impressum" target="_blank">Impressum</a>
        </p>
        <StatisticsChoice />
      </main>
    </div>
  );
}
