import type { ExpressionSpecification, FilterSpecification, StyleSpecification } from 'maplibre-gl';

export interface Theme {
  id: string;
  name: string;
  map: {
    land: string;
    water: string;
    waterway: string;
    parks: string;
    buildings: string;
    roads: {
      major: string;
      minor: string;
      path: string;
    }
  };
  ui: {
    background: string;
    text: string;
    accent: string;
  };
}

const SOURCE = 'openmaptiles';

function lineWidth(at8: number, at12: number, at16: number): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], 8, at8, 12, at12, 16, at16];
}

function roads(...classes: string[]): FilterSpecification {
  return ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'class'], ['literal', classes]]];
}

/** Line widths are in poster units, see POSTER_WIDTH. */
export function buildMapStyle(theme: Theme): StyleSpecification {
  const { map } = theme;
  const line = { source: SOURCE, type: 'line' as const, layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const } };
  const fill = { source: SOURCE, type: 'fill' as const };
  const road = { ...line, 'source-layer': 'transportation' };
  return {
    version: 8,
    sources: {
      [SOURCE]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': map.land } },
      { ...fill, id: 'park', 'source-layer': 'park', paint: { 'fill-color': map.parks } },
      { ...fill, id: 'water', 'source-layer': 'water', paint: { 'fill-color': map.water } },
      {
        ...line, id: 'waterway', 'source-layer': 'waterway',
        paint: { 'line-color': map.waterway, 'line-width': lineWidth(1, 3, 10) },
      },
      { ...fill, id: 'building', 'source-layer': 'building', paint: { 'fill-color': map.buildings } },
      {
        ...road, id: 'roads-path', filter: roads('path'), minzoom: 13,
        paint: { 'line-color': map.roads.path, 'line-width': lineWidth(0.5, 0.5, 2) },
      },
      {
        ...road, id: 'roads-minor', filter: roads('minor', 'service', 'track'),
        paint: { 'line-color': map.roads.minor, 'line-width': lineWidth(0.5, 1, 4) },
      },
      {
        ...road, id: 'roads-major', filter: roads('primary', 'secondary', 'tertiary'),
        paint: { 'line-color': map.roads.major, 'line-width': lineWidth(1, 2, 8) },
      },
      {
        ...road, id: 'roads-highway', filter: roads('motorway', 'trunk'),
        paint: { 'line-color': map.roads.major, 'line-width': lineWidth(2, 4, 13) },
      },
    ],
  };
}
