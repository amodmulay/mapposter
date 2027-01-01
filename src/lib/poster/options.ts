import type { PaddingId, PinIcon, Resolution } from './types';

export const RESOLUTIONS: Resolution[] = [
  { id: 'a4', name: 'A4 (Fine Art)', desc: '210 x 297 mm', width: 2480, height: 3508, widthMm: 210, heightMm: 297 },
  { id: 'a3', name: 'A3 (Large Print)', desc: '297 x 420 mm', width: 3508, height: 4960, widthMm: 297, heightMm: 420 },
  { id: 'square', name: 'Square (Social)', desc: '1:1 ratio, 254 mm in PDF', width: 3000, height: 3000, widthMm: 254, heightMm: 254 },
];

/** Padding as a fraction of the poster width. 'default' uses the layout's own padding. */
export const PADDING_FRACTIONS: Record<Exclude<PaddingId, 'default'>, number> = {
  none: 0,
  small: 0.03,
  medium: 0.06,
  large: 0.1,
};

export const PADDINGS: { id: PaddingId; name: string; desc: string }[] = [
  { id: 'default', name: 'Default', desc: 'Layout default' },
  { id: 'none', name: 'None', desc: 'Edge to edge' },
  { id: 'small', name: 'Small', desc: 'Subtle border' },
  { id: 'medium', name: 'Medium', desc: 'Classic frame' },
  { id: 'large', name: 'Large', desc: 'Gallery style' },
];

export const COLORS = [
  { value: '#ef4444', name: 'Red' },
  { value: '#000000', name: 'Black' },
  { value: '#3b82f6', name: 'Blue' },
  { value: '#f59e0b', name: 'Gold' },
  { value: '#10b981', name: 'Green' },
  { value: '#8b5cf6', name: 'Purple' },
];

export const PIN_ICONS: { id: PinIcon; name: string; emoji: string }[] = [
  { id: 'pin', name: 'Pin', emoji: '📍' },
  { id: 'heart', name: 'Heart', emoji: '❤️' },
  { id: 'home', name: 'Home', emoji: '🏠' },
];

/** cssVariable must match the next/font variable declared in app/layout.tsx. */
export const FONTS: { id: string; name: string; cssVariable: string | null }[] = [
  { id: 'classic', name: 'Classic', cssVariable: null },
  { id: 'anton', name: 'Impact', cssVariable: '--font-anton' },
  { id: 'playfair', name: 'Elegant', cssVariable: '--font-playfair' },
  { id: 'montserrat', name: 'Modern', cssVariable: '--font-montserrat' },
  { id: 'oswald', name: 'Condensed', cssVariable: '--font-oswald' },
  { id: 'poppins', name: 'Geometric', cssVariable: '--font-poppins' },
];

export const LABEL_LIMITS = {
  letterSpacing: { min: -5, max: 60 },
  titleSize: { min: 60, max: 320 },
  subtitleSize: { min: 30, max: 160 },
  coordsSize: { min: 20, max: 120 },
};
