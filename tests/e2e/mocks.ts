import { fromGeojsonVt } from '@maplibre/vt-pbf';
import type { Page } from '@playwright/test';

const EXTENT = 4096;
type Point = [number, number];

function layer(features: { type: 2 | 3; geometry: Point[][]; class?: string }[]) {
  return {
    features: features.map(({ type, geometry, class: className }) => ({
      type, geometry, tags: className ? { class: className } : {},
    })),
  };
}

/** A chequerboard with a motorway and a river, so that any change in map area is obvious. */
function tile(x: number, y: number): Buffer {
  const line = (at: number): Point[][] => [[[0, at], [EXTENT, at]]];
  const square: Point[][] = [[[0, 0], [EXTENT, 0], [EXTENT, EXTENT], [0, EXTENT], [0, 0]]];
  const layers = {
    water: layer((x + y) % 2 ? [{ type: 3, geometry: square }] : []),
    transportation: layer([{ type: 2, geometry: line(3000), class: 'motorway' }]),
    waterway: layer([{ type: 2, geometry: line(1000), class: 'river' }]),
  };
  return Buffer.from(fromGeojsonVt(layers as unknown as Parameters<typeof fromGeojsonVt>[0], { version: 2, extent: EXTENT }));
}

/** Keeps tests off the network. Returns any requests to hosts that are not mocked. */
export async function mockNetwork(page: Page, { failTiles = false } = {}) {
  const unexpected: string[] = [];
  const cors = { 'access-control-allow-origin': '*' };
  await page.route(/^https?:\/\/(?!localhost)/, (route) => {
    const url = route.request().url();
    if (url === 'https://tiles.openfreemap.org/planet') {
      return route.fulfill({
        headers: cors,
        json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 },
      });
    }
    const match = url.match(/^https:\/\/tiles\.openfreemap\.org\/t\/\d+\/(\d+)\/(\d+)\.pbf$/);
    if (match && failTiles) return route.fulfill({ status: 500, headers: cors });
    if (match) return route.fulfill({ headers: cors, body: tile(Number(match[1]), Number(match[2])) });
    unexpected.push(url);
    return route.abort();
  });
  return unexpected;
}
