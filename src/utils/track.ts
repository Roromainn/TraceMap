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
