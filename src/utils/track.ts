/** Coordonnée [longitude, latitude], dans l'ordre attendu par la carte. */
export type LngLat = [number, number];

/** Au plus `max` éléments régulièrement espacés, premier et dernier compris. */
export function downsample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const step = (items.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => items[Math.round(i * step)]);
}

/** Version légère d'une trace, pour les cartes qui en affichent beaucoup. */
export function previewOf(points: Array<{ lat: number; lng: number }>): LngLat[] {
  return downsample(points, 200).map((p) => [p.lng, p.lat]);
}

/**
 * Trace ramenée dans un cadre, proportions conservées et nord en haut.
 * null s'il n'y a rien à dessiner.
 */
export function fitTrace(trace: LngLat[], width: number, height: number, padding: number): Array<[number, number]> | null {
  if (trace.length < 2) return null;
  // Un degré de longitude raccourcit à mesure qu'on s'éloigne de l'équateur.
  const shrink = Math.cos((trace[0][1] * Math.PI) / 180);
  const xs = trace.map(([lng]) => lng * shrink);
  const ys = trace.map(([, lat]) => -lat);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [spanX, spanY] = [Math.max(...xs) - left, Math.max(...ys) - top];
  if (spanX === 0 && spanY === 0) return null;

  const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  return xs.map((x, i) => [offsetX + (x - left) * scale, offsetY + (ys[i] - top) * scale]);
}
