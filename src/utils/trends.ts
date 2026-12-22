type Dated = { stats: { started_at: Date; distance_m: number; duration_s: number; elevation_m: number } };

export interface Totals {
  count: number;
  distance_m: number;
  duration_s: number;
  elevation_m: number;
}

export function totals(items: Dated[]): Totals {
  return items.reduce(
    (sum, { stats }) => ({
      count: sum.count + 1,
      distance_m: sum.distance_m + stats.distance_m,
      duration_s: sum.duration_s + stats.duration_s,
      elevation_m: sum.elevation_m + (stats.elevation_m || 0),
    }),
    { count: 0, distance_m: 0, duration_s: 0, elevation_m: 0 }
  );
}

export const inMonth = <T extends Dated>(items: T[], year: number, month: number): T[] =>
  items.filter(({ stats }) => stats.started_at.getFullYear() === year && stats.started_at.getMonth() === month);

/** Totaux des `count` derniers mois, du plus ancien au mois en cours. */
export function monthlyTotals(items: Dated[], count: number, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - count + 1 + i, 1);
    return { month, ...totals(inMonth(items, month.getFullYear(), month.getMonth())) };
  });
}

/** Semaines d'un mois, du lundi au dimanche ; null hors du mois. */
export function monthGrid(year: number, month: number): Array<Array<number | null>> {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => {
    const day = i - offset + 1;
    return day >= 1 && day <= days ? day : null;
  });
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
