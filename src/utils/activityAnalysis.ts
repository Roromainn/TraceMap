import { calculateDistance } from './geo';

export interface AnalysisPoint {
  lat: number;
  lng: number;
  altitude_m: number;
  heart_rate: number | null;
  timestamp: Date;
}

/** Au-delà, l'écart entre deux points est une pause, pas du temps d'effort. */
const MAX_GAP_S = 60;

/** Moyenne arrondie des mesures de fréquence cardiaque présentes, ou null sans mesure. */
export function averageHeartRate(points: Array<Pick<AnalysisPoint, 'heart_rate'>>): number | null {
  let sum = 0;
  let count = 0;
  for (const { heart_rate } of points) {
    if (heart_rate === null) continue;
    sum += heart_rate;
    count++;
  }
  return count ? Math.round(sum / count) : null;
}

const secondsBetween = (a: AnalysisPoint, b: AnalysisPoint) =>
  (b.timestamp.getTime() - a.timestamp.getTime()) / 1000;

/**
 * Temps passé (en secondes) dans chaque zone [min, max[ de fréquence cardiaque,
 * les bornes étant des fractions de la FC maximale.
 */
export function timeInZones(
  points: Array<Pick<AnalysisPoint, 'heart_rate' | 'timestamp'>>,
  zones: Array<{ min: number; max: number }>,
  maxHR: number
): number[] {
  const seconds = zones.map(() => 0);
  for (let i = 1; i < points.length; i++) {
    const hr = points[i].heart_rate;
    const dt = (points[i].timestamp.getTime() - points[i - 1].timestamp.getTime()) / 1000;
    if (hr === null || dt <= 0 || dt > MAX_GAP_S) continue;
    const zone = zones.findIndex((z) => hr / maxHR >= z.min && hr / maxHR < z.max);
    if (zone >= 0) seconds[zone] += dt;
  }
  return seconds;
}

/**
 * Vitesse (m/s) au point donné. Le premier point n'a pas de segment précédent :
 * il prend la vitesse du suivant. Sans vitesse enregistrée, on la déduit des positions.
 */
export function speedAt(
  points: Array<Pick<AnalysisPoint, 'lat' | 'lng' | 'timestamp'> & { speed_ms: number }>,
  index: number
): number | null {
  const i = Math.max(index, 1);
  if (i >= points.length) return null;
  const prev = points[i - 1];
  const point = points[i];
  if (point.speed_ms > 0) return point.speed_ms;
  const dt = (point.timestamp.getTime() - prev.timestamp.getTime()) / 1000;
  if (dt <= 0 || dt > MAX_GAP_S) return 0;
  return calculateDistance(prev.lat, prev.lng, point.lat, point.lng) / dt;
}

export interface Split {
  index: number;
  distance_m: number;
  /** Dernier tronçon, plus court qu'un kilomètre. */
  partial: boolean;
  /** Secondes par kilomètre. */
  pace_s: number;
  /** Variation d'altitude entre le début et la fin du tronçon. */
  elevation_m: number;
  avg_hr: number | null;
}

/** Découpe la trace en kilomètres. Le dernier tronçon peut être partiel. */
export function computeSplits(points: AnalysisPoint[]): Split[] {
  const splits: Split[] = [];
  let distance = 0;
  let duration = 0;
  let startAltitude = points[0]?.altitude_m ?? 0;
  let splitPoints: AnalysisPoint[] = [];

  const close = (endAltitude: number, partial: boolean) => {
    splits.push({
      index: splits.length,
      distance_m: distance,
      partial,
      pace_s: (duration / distance) * 1000,
      elevation_m: endAltitude - startAltitude,
      avg_hr: averageHeartRate(splitPoints),
    });
    distance = 0;
    duration = 0;
    startAltitude = endAltitude;
    splitPoints = [];
  };

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const point = points[i];
    const dt = secondsBetween(prev, point);
    distance += calculateDistance(prev.lat, prev.lng, point.lat, point.lng);
    if (dt > 0 && dt <= MAX_GAP_S) duration += dt;
    splitPoints.push(point);
    if (distance >= 1000) close(point.altitude_m, false);
  }
  // Un reliquat trop court donnerait une allure sans signification.
  if (distance >= 100) close(points[points.length - 1].altitude_m, true);

  return splits;
}
