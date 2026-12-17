export type ActivityType = 'run' | 'ride' | 'hike' | 'other';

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
