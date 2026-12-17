import { create } from 'zustand';
import type { ActivityData } from '../utils/activity';
import { ActivitySource, ActivitySummary, listActivities, saveActivity } from '../services/activities';

interface MapState {
  activities: ActivitySummary[];
  addActivity: (activity: ActivityData, title: string, source: ActivitySource) => Promise<void>;
  loadActivities: () => Promise<void>;
  /** Distance du mois en cours, en km. */
  getMonthlyDistance: () => number;
}

// Seule la dernière demande de chargement compte : les réponses peuvent arriver dans le désordre.
let latestLoad = 0;

export const useMapStore = create<MapState>((set, get) => ({
  activities: [],

  addActivity: async (activity, title, source) => {
    const saved = await saveActivity(activity, title, source);
    set((state) => ({
      activities: [saved, ...state.activities].sort(
        (a, b) => b.stats.started_at.getTime() - a.stats.started_at.getTime()
      ),
    }));
  },

  loadActivities: async () => {
    const load = ++latestLoad;
    let activities: ActivitySummary[] = [];
    try {
      activities = await listActivities();
    } catch (error) {
      console.error('[MapStore] Failed to load activities:', error);
    }
    if (load === latestLoad) set({ activities });
  },

  getMonthlyDistance: () => {
    const now = new Date();
    const meters = get().activities
      .filter(({ stats }) =>
        stats.started_at.getMonth() === now.getMonth() &&
        stats.started_at.getFullYear() === now.getFullYear()
      )
      .reduce((sum, { stats }) => sum + stats.distance_m, 0);
    return meters / 1000;
  },
}));
