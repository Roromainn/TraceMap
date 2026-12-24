import type { LngLatBounds } from '@maplibre/maplibre-react-native';
import type { LngLat } from '../../utils/track';

const MAPTILER_TOKEN = process.env.EXPO_PUBLIC_MAPTILER_TOKEN;
export const MAP_STYLE_URL = `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${MAPTILER_TOKEN}`;

/** Marge autour des traces, en degrés. */
const MARGIN = 0.001;

/** Marge à l'écran entre les traces et le bord de la carte. */
export const MAP_PADDING = { top: 32, right: 32, bottom: 32, left: 32 };

/** Cadrage [ouest, sud, est, nord] d'un ensemble non vide de coordonnées. */
export function boundsOf(coordinates: LngLat[] | number[][]): LngLatBounds {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lng, lat] of coordinates) {
    west = Math.min(west, lng);
    south = Math.min(south, lat);
    east = Math.max(east, lng);
    north = Math.max(north, lat);
  }
  return [west - MARGIN, south - MARGIN, east + MARGIN, north + MARGIN];
}
