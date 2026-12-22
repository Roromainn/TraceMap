import { create } from 'zustand';
import type { ActivityData } from '../utils/activity';
import {
  ActivitySource,
  ActivitySummary,
  deleteActivity,
  listActivities,
  saveActivity,
  updateActivity,
} from '../services/activities';
import type { ActivityType } from '../utils/activity';
import { ALL_DATES, DateFilter } from '../utils/dateFilter';

interface MapState {
  activities: ActivitySummary[];
  addActivity: (activity: ActivityData, title: string, source: ActivitySource) => Promise<void>;
  loadActivities: () => Promise<void>;
  editActivity: (id: string, changes: { title: string; type: ActivityType }) => Promise<void>;
  removeActivity: (id: string) => Promise<void>;
  /** Période affichée par le fil et la carte. */
  dateFilter: DateFilter;
  setDateFilter: (filter: DateFilter) => void;
  /** Distance du mois en cours, en km. */
  getMonthlyDistance: () => number;
}

// Seule la dernière demande de chargement compte : les réponses peuvent arriver dans le désordre.
let latestLoad = 0;

export const useMapStore = create<MapState>((set, get) => ({
  activities: [],
  dateFilter: ALL_DATES,

  setDateFilter: (dateFilter) => set({ dateFilter }),

  editActivity: async (id, changes) => {
    await updateActivity(id, changes);
    set((state) => ({
      activities: state.activities.map((a) =>
        a.id === id ? { ...a, title: changes.title, stats: { ...a.stats, type: changes.type } } : a
      ),
    }));
  },

  removeActivity: async (id) => {
    await deleteActivity(id);
    set((state) => ({ activities: state.activities.filter((a) => a.id !== id) }));
  },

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
