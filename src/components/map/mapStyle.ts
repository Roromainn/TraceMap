import type { LngLat } from '../../utils/track';

const MAPTILER_TOKEN = process.env.EXPO_PUBLIC_MAPTILER_TOKEN;
export const MAP_STYLE_URL = `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${MAPTILER_TOKEN}`;

/** Marge autour des traces, en degrés. */
const MARGIN = 0.005;

/** Cadrage d'un ensemble non vide de coordonnées. */
export function boundsOf(coordinates: LngLat[] | number[][]) {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lng, lat] of coordinates) {
    west = Math.min(west, lng);
    south = Math.min(south, lat);
    east = Math.max(east, lng);
    north = Math.max(north, lat);
  }
  return {
    ne: [east + MARGIN, north + MARGIN],
    sw: [west - MARGIN, south - MARGIN],
    paddingTop: 80,
    paddingBottom: 80,
    paddingLeft: 40,
    paddingRight: 40,
  };
}
