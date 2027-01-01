import * as maplibregl from '@/lib/maplibre';
import { buildMapStyle, type Theme } from '@/lib/mapStyle';
import { drawPosterFrame } from './draw';
import { loadPosterFonts } from './fonts';
import type { PosterSpec } from './layout';
import { drawPin } from './pin';
import type { ExportFormat, LngLat, PinIcon, Resolution } from './types';

const MAP_TIMEOUT_MS = 60_000;

export interface ExportOptions {
  format: ExportFormat;
  resolution: Resolution;
  spec: PosterSpec;
  theme: Theme;
  camera: { center: LngLat; zoom: number; bearing: number; pitch: number };
  pin: { place: LngLat; icon: PinIcon; color: string } | null;
  title: string;
}

/** Resolves when all tiles are drawn. Rejects if a tile fails, rather than exporting a map with holes. */
export function waitForMap(map: maplibregl.Map, timeoutMs = MAP_TIMEOUT_MS): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The map took too long to load.')), timeoutMs);
    map.once('idle', () => {
      clearTimeout(timer);
      resolve();
    });
    map.once('error', (event) => {
      clearTimeout(timer);
      reject(new Error('Part of the map could not be loaded.', { cause: event.error }));
    });
  });
}

/** Draws the map, and the pin if there is one, onto the poster canvas. */
async function drawMap(ctx: CanvasRenderingContext2D, scale: number, { spec, theme, camera, pin }: ExportOptions) {
  const container = document.createElement('div');
  container.style.cssText =
    `position:fixed;top:0;left:-99999px;width:${spec.map.width}px;height:${spec.map.height}px`;
  document.body.appendChild(container);

  let map: maplibregl.Map | undefined;
  try {
    map = new maplibregl.Map({
      container,
      style: buildMapStyle(theme),
      ...camera,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      pixelRatio: scale,
      // The default of 4096 would blur A3. MapLibre lowers this itself if the GPU cannot manage it.
      maxCanvasSize: [8192, 8192],
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    await waitForMap(map);

    const { x, y, width, height } = spec.map;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.drawImage(map.getCanvas(), x, y, width, height);
    if (pin) {
      const point = map.project(pin.place);
      drawPin(ctx, x + point.x, y + point.y, pin.icon, pin.color);
    }
    ctx.restore();
  } finally {
    map?.remove();
    container.remove();
  }
}

export async function renderPoster(options: ExportOptions): Promise<HTMLCanvasElement> {
  const { resolution, spec } = options;
  const canvas = document.createElement('canvas');
  canvas.width = resolution.width;
  canvas.height = resolution.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser could not create the poster image.');

  const scale = resolution.width / spec.width;
  ctx.scale(scale, resolution.height / spec.height);
  // Sits behind the soft edge of the map, which would otherwise show as a thin line.
  ctx.fillStyle = spec.background;
  ctx.fillRect(0, 0, spec.width, spec.height);
  await loadPosterFonts(spec);
  await drawMap(ctx, scale, options);
  drawPosterFrame(ctx, spec);
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The poster image could not be saved.'))),
      type,
      quality,
    );
  });
}

export async function toPdf(jpeg: Uint8Array, { widthMm, heightMm }: Resolution): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [widthMm, heightMm] });
  pdf.addImage(jpeg, 'JPEG', 0, 0, widthMm, heightMm);
  return pdf.output('blob');
}

export function posterFilename(title: string, format: ExportFormat): string {
  const slug = title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return `map-poster${slug ? `-${slug}` : ''}.${format}`;
}

/**
 * Downloads directly. showSaveFilePicker is avoided because its native Windows dialog
 * freezes Chrome on some special shell folders, such as Gallery.
 */
function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Give the browser time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportPoster(options: ExportOptions): Promise<void> {
  const { format, resolution, title } = options;
  const canvas = await renderPoster(options);
  let blob: Blob;
  if (format === 'pdf') {
    const jpeg = await toBlob(canvas, 'image/jpeg', 0.95);
    blob = await toPdf(new Uint8Array(await jpeg.arrayBuffer()), resolution);
  } else {
    blob = await toBlob(canvas, `image/${format}`, 0.95);
  }
  saveFile(blob, posterFilename(title, format));
}
