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
  /** Secondes par tronçon entier. */
  pace_s: number;
  /** Variation d'altitude entre le début et la fin du tronçon. */
  elevation_m: number;
  avg_hr: number | null;
}

/** Distance cumulée (m) jusqu'à chaque point. */
export function distancesAlong(points: Array<{ lat: number; lng: number }>): number[] {
  let total = 0;
  return points.map((p, i) => {
    if (i > 0) total += calculateDistance(points[i - 1].lat, points[i - 1].lng, p.lat, p.lng);
    return total;
  });
}

/**
 * Vitesse moyenne sur au plus `buckets` tronçons successifs, ce qui lisse le bruit du GPS.
 * Les pauses ne comptent pas.
 */
export function speedProfile(points: AnalysisPoint[], buckets = 100) {
  const size = Math.max(1, Math.ceil((points.length - 1) / buckets));
  const profile: Array<{ distance_m: number; speed_ms: number }> = [];
  let total = 0;
  let distance = 0;
  let duration = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const step = calculateDistance(prev.lat, prev.lng, points[i].lat, points[i].lng);
    const dt = secondsBetween(prev, points[i]);
    total += step;
    if (dt > 0 && dt <= MAX_GAP_S) {
      distance += step;
      duration += dt;
    }
    if ((i % size === 0 || i === points.length - 1) && duration > 0) {
      profile.push({ distance_m: total, speed_ms: distance / duration });
      distance = 0;
      duration = 0;
    }
  }
  return profile;
}

const MIN_TIMED_M = 100;

/** Découpe la trace en tronçons de `length` mètres. Le dernier peut être partiel. */
export function computeSplits(points: AnalysisPoint[], length = 1000): Split[] {
  const splits: Split[] = [];
  let distance = 0;
  let duration = 0;
  // Distance parcourue avec un temps connu : seule elle donne une allure.
  let timed = 0;
  let startAltitude = points[0]?.altitude_m ?? 0;
  let splitPoints: AnalysisPoint[] = [];

  const close = (endAltitude: number, partial: boolean) => {
    splits.push({
      index: splits.length,
      distance_m: distance,
      partial,
      // Quelques mètres chronométrés après un saut ne disent rien de l'allure : 0, inconnue.
      pace_s: timed >= MIN_TIMED_M ? (duration / timed) * length : 0,
      elevation_m: endAltitude - startAltitude,
      avg_hr: averageHeartRate(splitPoints),
    });
    distance = 0;
    duration = 0;
    timed = 0;
    startAltitude = endAltitude;
    splitPoints = [];
  };

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const point = points[i];
    const dt = secondsBetween(prev, point);
    let left = calculateDistance(prev.lat, prev.lng, point.lat, point.lng);
    splitPoints.push(point);
    if (dt > 0 && dt <= MAX_GAP_S) {
      let time = dt;
      let altitude = prev.altitude_m;
      // La borne tombe en général au milieu d'un segment : on le partage, sans rien perdre.
      while (distance < length && distance + left >= length) {
        const share = (length - distance) / left;
        altitude += (point.altitude_m - altitude) * share;
        duration += time * share;
        time -= time * share;
        timed += length - distance;
        left -= length - distance;
        distance = length;
        close(altitude, false);
        if (left > 0) splitPoints.push(point);
      }
      duration += time;
      timed += left;
    }
    distance += left;
    // Un saut sans temps (pause, signal perdu) ne ferme pas un tronçon à lui seul.
    if (distance >= length && timed > 0) close(point.altitude_m, false);
  }
  // Un reliquat trop court donnerait une allure sans signification.
  if (distance >= MIN_TIMED_M) close(points[points.length - 1].altitude_m, true);

  return splits;
}
