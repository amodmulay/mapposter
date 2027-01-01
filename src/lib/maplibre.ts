import { setWorkerUrl } from 'maplibre-gl';

// MapLibre cannot find its worker file by itself once it is bundled, and then never draws any tiles.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);

export * from 'maplibre-gl';
