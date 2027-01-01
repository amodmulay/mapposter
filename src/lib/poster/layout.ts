import type { Theme } from '@/lib/mapStyle';
import { KIESEL_BODY_BOX, KIESEL_INK } from '@/lib/kiesel';
import { formatCoordinates } from './coordinates';
import { PADDING_FRACTIONS } from './options';
import type { LngLat, PaddingId, PosterLabels, PosterLayout, Resolution } from './types';

/**
 * Every poster is laid out on a canvas this many units wide, whatever its paper size.
 * The preview scales it down and the export scales it up, so both show the same map
 * area and the same label positions.
 */
export const POSTER_WIDTH = 2400;
export const MAP_CREDIT =
  'OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors, openstreetmap.org/copyright';

const CREDIT_SIZE = 20;
const LABEL_SHARE = 0.25;
const LINE_HEIGHT = 1.4;
/** Tightest letter spacing, as a share of the text size. Anything tighter makes small letters overlap. */
const MIN_SPACING = -0.08;
const KIESEL_WIDTH = 230;
const KIESEL_HEIGHT =
  (KIESEL_WIDTH * (KIESEL_BODY_BOX.bottom - KIESEL_BODY_BOX.top)) / (KIESEL_BODY_BOX.right - KIESEL_BODY_BOX.left);
/** Space between Kiesel and the right edge of the map, or the labels below. */
const KIESEL_MARGIN = { right: 110, bottom: 30 };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PosterText {
  role: 'title' | 'subtitle' | 'coordinates' | 'credit';
  text: string;
  /** Horizontal and vertical centre of the line. */
  x: number;
  y: number;
  maxWidth: number;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  letterSpacing: number;
  /** null means the generic serif, sans-serif or monospace below. */
  fontId: string | null;
  fallback: 'serif' | 'sans-serif' | 'monospace';
}

export interface PosterSpec {
  width: number;
  height: number;
  background: string;
  map: Rect;
  border: { rect: Rect; width: number; color: string } | null;
  gradient: Rect | null;
  texts: PosterText[];
  /** The mascot. The rectangle is the visible pebble, without any space around it. */
  kiesel: (Rect & { color: string; faceColor: string }) | null;
}

export interface PosterInput {
  resolution: Pick<Resolution, 'width' | 'height'>;
  layout: PosterLayout;
  padding: PaddingId;
  theme: Theme;
  labels: PosterLabels;
  place: LngLat;
}

export function computePoster({ resolution, layout, padding, theme, labels, place }: PosterInput): PosterSpec {
  const width = POSTER_WIDTH;
  const height = Math.round((width * resolution.height) / resolution.width);
  const overlay = layout.styles.labelPosition === 'overlay';
  const borderWidth = layout.styles.borderWidth;
  const paddingSize = padding === 'default' ? layout.styles.padding : Math.round(width * PADDING_FRACTIONS[padding]);

  const inset = borderWidth + paddingSize;
  const content: Rect = { x: inset, y: inset, width: width - inset * 2, height: height - inset * 2 };
  const labelHeight = overlay ? 0 : Math.round(content.height * LABEL_SHARE);
  const map: Rect = { ...content, height: content.height - labelHeight };

  const defaultColor = overlay ? '#ffffff' : theme.ui.text;
  const titleColor = labels.titleColor ?? defaultColor;
  const centerX = width / 2;
  const maxWidth = content.width * 0.92;
  const styled = {
    x: centerX,
    maxWidth,
    italic: labels.italic,
    underline: labels.underline,
    fontId: labels.fontId,
    fallback: 'serif' as const,
  };

  const lines: Omit<PosterText, 'y'>[] = [];
  if (labels.title.trim()) {
    lines.push({
      ...styled, role: 'title', text: labels.title, size: labels.titleSize,
      color: titleColor, bold: true, letterSpacing: labels.titleSpacing,
    });
  }
  if (labels.subtitle.trim()) {
    lines.push({
      ...styled, role: 'subtitle', text: labels.subtitle, size: labels.subtitleSize,
      color: labels.subtitleColor ?? defaultColor, bold: false, letterSpacing: labels.subtitleSpacing,
    });
  }
  if (labels.showCoordinates) {
    lines.push({
      ...styled, role: 'coordinates', text: formatCoordinates(place), size: labels.coordsSize,
      color: labels.coordsColor ?? defaultColor, bold: false, letterSpacing: labels.coordsSpacing,
      fontId: null, fallback: 'monospace',
    });
  }

  const creditY = content.y + content.height - CREDIT_SIZE * (overlay ? 2 : 1.5);
  const labelTop = map.y + map.height;
  const labelBottom = creditY - CREDIT_SIZE * 1.5;
  const available = overlay ? map.height / 2 : labelBottom - labelTop;
  const wantedHeight = lines.reduce((sum, line) => sum + line.size * LINE_HEIGHT, 0);
  // Large labels on a short poster are shrunk together so that they never cover the map or the credit.
  const fit = Math.min(1, available / wantedHeight);
  const blockHeight = lines.length ? wantedHeight * fit : 0;
  // Overlay labels sit just above the credit. Others are centred in the space below the map.
  let y = overlay ? labelBottom - 40 - blockHeight : labelTop + (available - blockHeight) / 2;

  // Kiesel sits on the bottom edge of the map, or above the labels when they are on the map.
  const kiesel = labels.showKiesel
    ? {
        x: overlay ? centerX - KIESEL_WIDTH / 2 : map.x + map.width - KIESEL_MARGIN.right - KIESEL_WIDTH,
        y: (overlay ? y - KIESEL_MARGIN.bottom : labelTop) - KIESEL_HEIGHT,
        width: KIESEL_WIDTH,
        height: KIESEL_HEIGHT,
        color: defaultColor,
        faceColor: overlay ? KIESEL_INK : theme.ui.background,
      }
    : null;

  const texts: PosterText[] = lines.map((line) => {
    const size = line.size * fit;
    const lineHeight = size * LINE_HEIGHT;
    const letterSpacing = Math.max(line.letterSpacing * fit, size * MIN_SPACING);
    const placed = { ...line, size, letterSpacing, y: y + lineHeight / 2 };
    y += lineHeight;
    return placed;
  });
  texts.push({
    role: 'credit', text: MAP_CREDIT, x: centerX, y: creditY, maxWidth, size: CREDIT_SIZE,
    color: defaultColor, bold: false, italic: false, underline: false, letterSpacing: 0,
    fontId: null, fallback: 'sans-serif',
  });

  const gradientHeight = Math.min(map.height, Math.max(map.height * 0.3, blockHeight + 300 + (kiesel ? kiesel.height : 0)));
  return {
    width,
    height,
    background: theme.ui.background,
    map,
    border: borderWidth > 0 ? { rect: { x: 0, y: 0, width, height }, width: borderWidth, color: titleColor } : null,
    gradient: overlay ? { ...map, y: map.y + map.height - gradientHeight, height: gradientHeight } : null,
    texts,
    kiesel,
  };
}
