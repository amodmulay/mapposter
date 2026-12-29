import type { LngLat } from './types';

function formatAxis(value: number, positive: string, negative: string): string {
  const digits = Math.abs(value).toFixed(4);
  // Values that round to zero sit on the equator or prime meridian.
  const direction = Number(digits) === 0 || value > 0 ? positive : negative;
  return `${digits}° ${direction}`;
}

/** Formats a position such as "22.9068° S / 43.1729° W". */
export function formatCoordinates([lng, lat]: LngLat): string {
  // Panning across the date line can give longitudes outside -180..180.
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
  return `${formatAxis(lat, 'N', 'S')} / ${formatAxis(wrapped, 'E', 'W')}`;
}
