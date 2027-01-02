import { describe, expect, it } from 'vitest';
import layouts from '@/data/layouts.json';
import themes from '@/data/themes.json';
import { buildMapStyle, type Theme } from '@/lib/mapStyle';
import { formatCoordinates } from '@/lib/poster/coordinates';
import { posterFilename, toPdf } from '@/lib/poster/export';
import { computePoster, MAP_CREDIT, POSTER_WIDTH, type PosterInput } from '@/lib/poster/layout';
import { LABEL_LIMITS, PADDINGS, RESOLUTIONS } from '@/lib/poster/options';
import type { PosterLayout } from '@/lib/poster/types';

const input: PosterInput = {
  resolution: RESOLUTIONS[0],
  layout: layouts[0] as PosterLayout,
  padding: 'default',
  theme: themes[0] as Theme,
  place: [13.405, 52.52],
  labels: {
    title: 'BERLIN', subtitle: 'GERMANY', showCoordinates: true, showPin: true, showKiesel: false,
    titleColor: null, subtitleColor: null, coordsColor: null, italic: false, underline: false,
    fontId: 'classic', titleSize: 140, subtitleSize: 60, coordsSize: 40,
    titleSpacing: 10, subtitleSpacing: 10, coordsSpacing: 2,
  },
};
const roles = (value: PosterInput) => computePoster(value).texts.map((text) => text.role);

describe('formatCoordinates', () => {
  it.each([
    [[13.405, 52.52], '52.5200° N / 13.4050° E'],
    [[-43.1729, -22.9068], '22.9068° S / 43.1729° W'],
    [[0, 0], '0.0000° N / 0.0000° E'],
    [[-0.00001, -0.00001], '0.0000° N / 0.0000° E'],
    [[190, 10], '10.0000° N / 170.0000° W'],
  ] as const)('formats %j', (place, expected) => {
    expect(formatCoordinates([place[0], place[1]])).toBe(expected);
  });
});

describe('computePoster', () => {
  it('gives A4 and A3 the same map width', () => {
    const [a4, a3] = RESOLUTIONS.map((resolution) => computePoster({ ...input, resolution }));
    expect(a4.width).toBe(POSTER_WIDTH);
    expect(a3.map.width).toBe(a4.map.width);
  });

  it('leaves out hidden coordinates and empty labels', () => {
    expect(roles(input)).toEqual(['title', 'subtitle', 'coordinates', 'credit']);
    expect(roles({ ...input, labels: { ...input.labels, subtitle: ' ', showCoordinates: false } })).toEqual(['title', 'credit']);
  });

  it('uses theme colours unless a colour is chosen', () => {
    const midnight = themes.find((theme) => theme.id === 'midnight') as Theme;
    const spec = computePoster({ ...input, theme: midnight, labels: { ...input.labels, subtitleColor: '#ef4444' } });
    expect(spec.background).toBe(midnight.ui.background);
    expect(spec.texts[0].color).toBe(midnight.ui.text);
    expect(spec.texts[1].color).toBe('#ef4444');
  });

  it('sets the size and letter spacing of each line separately', () => {
    const style = (labels = {}) =>
      computePoster({ ...input, labels: { ...input.labels, ...labels } }).texts.map((text) => [text.size, text.letterSpacing]);
    const [title, subtitle, coordinates, credit] = style();
    expect([title, subtitle, coordinates]).toEqual([[140, 10], [60, 10], [40, 2]]);
    expect(style({ titleSize: 100, titleSpacing: 30 })).toEqual([[100, 30], subtitle, coordinates, credit]);
    expect(style({ subtitleSize: 90, subtitleSpacing: 0 })).toEqual([title, [90, 0], coordinates, credit]);
    expect(style({ coordsSize: 70, coordsSpacing: 15 })).toEqual([title, subtitle, [70, 15], credit]);
  });

  it('limits tight letter spacing on small text, so that the letters do not overlap', () => {
    const { texts } = computePoster({
      ...input,
      labels: { ...input.labels, titleSpacing: -5, coordsSize: LABEL_LIMITS.coordsSize.min, coordsSpacing: LABEL_LIMITS.letterSpacing.min },
    });
    expect(texts[0].letterSpacing).toBe(-5);
    expect(texts[2].letterSpacing).toBeCloseTo(-1.6);
  });

  it('seats Kiesel on the map edge, or above the labels when they are on the map', () => {
    const withKiesel = (layout: PosterLayout, labels = {}) =>
      computePoster({ ...input, layout, labels: { ...input.labels, showKiesel: true, ...labels } });
    const [classic, minimal] = layouts as PosterLayout[];
    expect(computePoster(input).kiesel).toBeNull();

    const below = withKiesel(classic);
    expect(below.texts).toEqual(computePoster(input).texts);
    expect(below.kiesel!.y + below.kiesel!.height).toBeCloseTo(below.map.y + below.map.height);

    for (const labels of [{}, { title: '', subtitle: '', showCoordinates: false }]) {
      const overlay = withKiesel(minimal, labels);
      const [first] = overlay.texts;
      expect(overlay.kiesel!.y + overlay.kiesel!.height).toBeLessThan(first.y - first.size / 2);
      expect(overlay.gradient!.y).toBeLessThan(overlay.kiesel!.y);
    }
  });

  const cases = RESOLUTIONS.flatMap((resolution) =>
    (layouts as PosterLayout[]).flatMap((layout) =>
      PADDINGS.map((padding) => ({ resolution, layout, padding: padding.id, name: `${resolution.id} ${layout.id} ${padding.id}` })),
    ),
  );
  it.each(cases)('fits the largest labels and the credit: $name', ({ resolution, layout, padding }) => {
    const labels = {
      ...input.labels, titleSize: LABEL_LIMITS.titleSize.max, subtitleSize: LABEL_LIMITS.subtitleSize.max,
      coordsSize: LABEL_LIMITS.coordsSize.max,
    };
    const { texts, map, height, kiesel } = computePoster({
      ...input, resolution, layout, padding, labels: { ...labels, showKiesel: true },
    });
    expect(kiesel!.x).toBeGreaterThanOrEqual(map.x);
    expect(kiesel!.x + kiesel!.width).toBeLessThanOrEqual(map.x + map.width);
    expect(kiesel!.y).toBeGreaterThanOrEqual(map.y);
    expect(texts.at(-1)?.text).toBe(MAP_CREDIT);
    let bottom = layout.styles.labelPosition === 'overlay' ? map.y : map.y + map.height;
    for (const text of texts) {
      expect(text.y - text.size / 2).toBeGreaterThanOrEqual(bottom);
      bottom = text.y + text.size / 2;
    }
    expect(bottom).toBeLessThanOrEqual(height);
  });
});

describe('themes', () => {
  const colors = (value: unknown): unknown[] =>
    typeof value === 'object' && value ? Object.values(value).flatMap(colors) : [value];

  it.each(themes)('$id has valid colours', (theme) => {
    for (const color of [...colors(theme.map), ...colors(theme.ui)]) expect(color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('draws every kind of road and water that has a theme colour', () => {
    const style = JSON.stringify(buildMapStyle(themes[0] as Theme).layers);
    for (const name of ['motorway', 'trunk', 'path', 'waterway']) expect(style).toContain(`"${name}"`);
  });
});

describe('export files', () => {
  // The smallest valid JPEG header jsPDF accepts: SOI, a 1 x 1 SOF0 and EOI.
  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 1, 0, 1, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0, 0xff, 0xd9,
  ]);

  it.each(RESOLUTIONS)('$id PDF has the physical page size', async (resolution) => {
    const pdf = await (await toPdf(jpeg, resolution)).text();
    const [width, height] = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)!.slice(1).map(Number);
    expect((width / 72) * 25.4).toBeCloseTo(resolution.widthMm, 1);
    expect((height / 72) * 25.4).toBeCloseTo(resolution.heightMm, 1);
  });

  it('makes safe file names', () => {
    expect(posterFilename('São Paulo / ../x', 'png')).toBe('map-poster-são-paulo-x.png');
    expect(posterFilename('  ', 'pdf')).toBe('map-poster.pdf');
  });
});
