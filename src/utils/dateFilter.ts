export type DatePreset = 'all' | '7d' | '30d' | '90d' | 'custom';

export interface DateFilter {
  preset: DatePreset;
  /** Bornes incluses, pour la période personnalisée. */
  from?: Date | null;
  to?: Date | null;
}

export const ALL_DATES: DateFilter = { preset: 'all' };

export const DATE_PRESETS: Record<DatePreset, string> = {
  all: 'Tout',
  '7d': '7 jours',
  '30d': '30 jours',
  '90d': '90 jours',
  custom: 'Dates',
};

const DAYS: Partial<Record<DatePreset, number>> = { '7d': 7, '30d': 30, '90d': 90 };

/** Lit « 05/03/2026 » ; null si la date n'existe pas. */
export function parseDate(text: string): Date | null {
  const match = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return date.getDate() === day && date.getMonth() === month - 1 ? date : null;
}

export function filterByDate<T extends { stats: { started_at: Date } }>(
  items: T[],
  filter: DateFilter,
  now = new Date()
): T[] {
  let start = -Infinity;
  let end = Infinity;
  const days = DAYS[filter.preset];
  if (days) {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime();
  } else if (filter.preset === 'custom') {
    if (filter.from) start = filter.from.getTime();
    // Jusqu'à la fin du jour choisi.
    if (filter.to) end = new Date(filter.to.getFullYear(), filter.to.getMonth(), filter.to.getDate() + 1).getTime() - 1;
  } else {
    return items;
  }
  return items.filter(({ stats }) => {
    const time = stats.started_at.getTime();
    return time >= start && time <= end;
  });
}
