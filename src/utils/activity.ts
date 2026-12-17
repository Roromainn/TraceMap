import { colors } from './colors';

export const ACTIVITY_TYPES = {
  run: { label: 'Running', icon: 'directions-run', color: colors.activityRun },
  ride: { label: 'Cycling', icon: 'directions-bike', color: colors.activityRide },
  hike: { label: 'Hiking', icon: 'hiking', color: colors.activityHike },
  other: { label: 'Other', icon: 'directions-walk', color: colors.activityOther },
} as const;

export type ActivityType = keyof typeof ACTIVITY_TYPES;

export interface TrackPoint {
  lat: number;
  lng: number;
  altitude_m: number;
  speed_ms: number;
  heart_rate: number | null;
  timestamp: Date;
}

export interface ActivityStats {
  distance_m: number;
  elevation_m: number;
  duration_s: number;
  avg_speed_ms: number;
  avg_hr: number | null;
  started_at: Date;
  type: ActivityType;
}

/** Ce que produisent un import GPX ou un enregistrement, avant sauvegarde. */
export interface ActivityData {
  stats: ActivityStats;
  points: TrackPoint[];
}
