import { supabase } from './supabase';
import type { ActivityData, ActivityStats, TrackPoint } from '../utils/activity';

export interface ActivitySummary {
  id: string;
  title: string;
  stats: ActivityStats;
}

export interface Activity extends ActivitySummary {
  points: TrackPoint[];
}

export type ActivitySource = 'gpx_import' | 'recording';

const POINTS_PER_INSERT = 1000;

function summaryFromRow(row: any): ActivitySummary {
  return {
    id: row.id,
    title: row.title,
    stats: {
      distance_m: row.distance_m,
      elevation_m: row.elevation_m || 0,
      duration_s: row.duration_s,
      avg_speed_ms: row.avg_speed_ms,
      avg_hr: row.avg_hr,
      started_at: new Date(row.started_at),
      type: row.type ?? 'other',
    },
  };
}

function pointFromRow(row: any): TrackPoint {
  return {
    lat: row.lat,
    lng: row.lng,
    altitude_m: row.altitude_m || 0,
    speed_ms: row.speed_ms || 0,
    heart_rate: row.heart_rate || null,
    timestamp: new Date(row.timestamp),
  };
}

function pointToRow(activityId: string, point: TrackPoint, seq: number) {
  return {
    activity_id: activityId,
    seq,
    lat: point.lat,
    lng: point.lng,
    altitude_m: point.altitude_m || 0,
    speed_ms: point.speed_ms || 0,
    heart_rate: point.heart_rate,
    timestamp: point.timestamp.toISOString(),
  };
}

/** Enregistre l'activité et sa trace. Si la trace échoue, rien n'est conservé. */
export async function saveActivity(
  { stats, points }: ActivityData,
  title: string,
  source: ActivitySource
): Promise<ActivitySummary> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('activities')
    .insert({
      ...stats,
      started_at: stats.started_at.toISOString(),
      user_id: user.id,
      title: title || `${stats.type} - ${stats.started_at.toLocaleDateString()}`,
      source,
      raw_file_path: source === 'gpx_import' ? `${title}.gpx` : null,
    })
    .select()
    .single();
  if (error || !data) throw error ?? new Error('Failed to create activity');

  const rows = points.map((point, seq) => pointToRow(data.id, point, seq));
  for (let i = 0; i < rows.length; i += POINTS_PER_INSERT) {
    const { error: pointsError } = await supabase
      .from('activity_points')
      .insert(rows.slice(i, i + POINTS_PER_INSERT));
    if (pointsError) {
      await supabase.from('activities').delete().eq('id', data.id);
      throw pointsError;
    }
  }
  return summaryFromRow(data);
}

/** Les activités les plus récentes, sans leur trace. */
export async function listActivities(): Promise<ActivitySummary[]> {
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []).map(summaryFromRow);
}

/** Une activité avec sa trace, ou null si elle ne peut pas être lue. */
export async function getActivity(id: string): Promise<Activity | null> {
  try {
    const { data, error } = await supabase.from('activities').select('*').eq('id', id).single();
    if (error || !data) return null;

    const { data: points, error: pointsError } = await supabase
      .from('activity_points')
      .select('*')
      .eq('activity_id', id)
      .order('seq', { ascending: true });
    if (pointsError) console.error('[Activities] Get points error:', pointsError);

    return { ...summaryFromRow(data), points: (points ?? []).map(pointFromRow) };
  } catch (error) {
    console.error('[Activities] Get activity error:', error);
    return null;
  }
}
