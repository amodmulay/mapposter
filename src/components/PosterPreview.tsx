'use client';

import dynamic from 'next/dynamic';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import type { Theme } from '@/lib/mapStyle';
import { drawPosterFrame } from '@/lib/poster/draw';
import { loadPosterFonts } from '@/lib/poster/fonts';
import type { PosterSpec } from '@/lib/poster/layout';
import type { LngLat, PinIcon } from '@/lib/poster/types';

const Map = dynamic(() => import('@/components/Map'), { ssr: false });

interface PosterPreviewProps {
  spec: PosterSpec;
  theme: Theme;
  pin: { place: LngLat; icon: PinIcon; color: string } | null;
  initialCenter: LngLat;
  initialZoom: number;
  onMapReady: (map: MapLibreMap | null) => void;
}

export default function PosterPreview({ spec, theme, pin, initialCenter, initialZoom, onMapReady }: PosterPreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState({ width: 0, height: 0, dpr: 1 });

  useEffect(() => {
    if (!stageRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setStage({ width, height, dpr: window.devicePixelRatio || 1 });
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  const scale = Math.min(stage.width / spec.width, stage.height / spec.height);
  const pixelRatio = Math.min(1, scale * stage.dpr);

  useEffect(() => {
    if (pixelRatio <= 0) return;
    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      canvas.width = Math.round(spec.width * pixelRatio);
      canvas.height = Math.round(spec.height * pixelRatio);
      ctx.scale(canvas.width / spec.width, canvas.height / spec.height);
      drawPosterFrame(ctx, spec);
    };
    draw();
    let current = true;
    loadPosterFonts(spec).then(
      () => current && draw(),
      (error) => console.error('Poster font failed to load:', error),
    );
    return () => {
      current = false;
    };
  }, [spec, pixelRatio]);

  const description = spec.texts.filter((text) => text.role !== 'credit').map((text) => text.text).join(', ');

  return (
    <div ref={stageRef} className="relative min-h-0 flex-1">
      {scale > 0 && (
        <div
          data-testid="poster"
          className="absolute top-1/2 left-1/2 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.12)]"
          style={{
            width: spec.width * scale,
            height: spec.height * scale,
            transform: 'translate(-50%, -50%)',
            backgroundColor: spec.background,
          }}
        >
          <div style={{ width: spec.width, height: spec.height, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
            <div
              data-testid="poster-map"
              style={{ position: 'absolute', left: spec.map.x, top: spec.map.y, width: spec.map.width, height: spec.map.height }}
            >
              <Map
                initialCenter={initialCenter}
                initialZoom={initialZoom}
                theme={theme}
                pin={pin}
                pixelRatio={pixelRatio}
                onReady={onMapReady}
              />
            </div>
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`Poster preview: ${description}`}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
