export type SpeedUnit = 'min_km' | 'km_h' | 'min_mile' | 'mph';

export const SPEED_UNITS: Record<SpeedUnit, { short: string; long: string }> = {
  min_km: { short: 'min/km', long: 'min/km' },
  km_h: { short: 'km/h', long: 'km/h' },
  min_mile: { short: 'min/mi', long: 'min/mile' },
  mph: { short: 'mph', long: 'mph' },
};

/** Allure en « 5:30 », ou « --:-- » sans déplacement. */
export function formatPace(seconds: number): string {
  if (!(seconds > 0) || !isFinite(seconds)) return '--:--';
  // Arrondir avant de découper, sinon « 4:60 » est possible.
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
}

/** Vitesse en m/s dans l'unité choisie : « 5:30 » pour une allure, « 10.8 » sinon. */
export function formatSpeed(speedMs: number, unit: SpeedUnit): string {
  switch (unit) {
    case 'min_km':
      return formatPace(1000 / speedMs);
    case 'min_mile':
      return formatPace(1609.34 / speedMs);
    case 'km_h':
      return (Math.max(0, speedMs) * 3.6).toFixed(1);
    case 'mph':
      return (Math.max(0, speedMs) * 2.23694).toFixed(1);
  }
}
