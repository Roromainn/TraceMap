import { XMLParser } from 'fast-xml-parser';
import { calculateDistance } from '../utils/geo';
import { averageHeartRate } from '../utils/activityAnalysis';
import type { ActivityData, ActivityType } from '../utils/activity';
import { getI18n } from '../i18n';

/** Le texte libre ou le code Strava de <type>, ramené à nos types. */
function activityType(raw: unknown): ActivityType {
  const value = String(raw ?? '').toLowerCase();
  if (/run|course|^9$/.test(value)) return 'run';
  if (/rid|cycl|bik|velo|vélo|^1$/.test(value)) return 'ride';
  if (/hik|walk|rando|march|^4$|^10$/.test(value)) return 'hike';
  return 'other';
}

/**
 * Extract heart rate from GPX track point extensions.
 * Supports: Garmin (ns3:hr in TrackPointExtension), gpxtpx:hr, and flat <hr> tags.
 */
function extractHeartRate(pt: any): number | null {
  if (!pt) return null;
  
  // Direct property access (parser with ignoreAttributes: false)
  const ext = pt.extensions;
  if (!ext) return null;

  // Garmin format: extensions > TrackPointExtension > ns3:hr
  // Try multiple possible keys (with/without namespace prefix)
  const tpe = ext['TrackPointExtension'] 
           ?? ext['ns3:TrackPointExtension']
           ?? ext['gpxtpx:TrackPointExtension'];
  
  if (tpe) {
    // Try all possible HR tag names
    const hr = tpe['ns3:hr'] 
            ?? tpe['gpxtpx:hr'] 
            ?? tpe['hr']
            ?? tpe['@_ns3:hr']
            ?? tpe['@_hr'];
    
    if (hr != null) {
      const parsed = parseInt(String(hr), 10);
      return isNaN(parsed) ? null : parsed;
    }
  }

  // Direct in extensions (some formats)
  const hr = ext['ns3:hr'] 
          ?? ext['gpxtpx:hr'] 
          ?? ext['hr']
          ?? ext['@_ns3:hr']
          ?? ext['@_hr'];
  
  if (hr != null) {
    const parsed = parseInt(String(hr), 10);
    return isNaN(parsed) ? null : parsed;
  }

  return null;
}

/** Nom de la piste, références numériques (« &#39; ») comprises : le lecteur XML les laisse telles quelles. */
function trackName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .trim();
}

export async function parseGPX(gpxContent: string): Promise<ActivityData & { name: string }> {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    isArray: (name) => name === 'trk' || name === 'trkseg' || name === 'trkpt',
    // fast-xml-parser ne résout jamais les entités externes (pas de risque XXE).
  });

  const result = parser.parse(gpxContent);

  // Plusieurs pistes et plusieurs segments : leurs points se suivent.
  const tracks: any[] = result.gpx?.trk ?? [];
  if (tracks.length === 0) throw new Error(getI18n().t.errors.gpxNoTrack);

  const allTrackPoints: any[] = tracks.flatMap((trk) =>
    (trk.trkseg ?? []).flatMap((seg: any) => seg.trkpt ?? [])
  );

  if (allTrackPoints.length === 0) {
    throw new Error(getI18n().t.errors.gpxNoPoints);
  }

  // Sans horodatage, tous les points prennent la même heure : durée et vitesse valent 0.
  const fallbackTime = new Date(result.gpx.metadata?.time ?? Date.now());

  // Base points (without speed yet)
  const rawPoints = allTrackPoints.map((pt: any) => ({
    lat: parseFloat(pt['@_lat']),
    lng: parseFloat(pt['@_lon']),
    altitude_m: pt.ele != null ? parseFloat(pt.ele) : 0,
    heart_rate: extractHeartRate(pt),
    timestamp: pt.time ? new Date(pt.time) : fallbackTime,
  }));

  // Calculate speed per point from consecutive positions
  const points = rawPoints.map((p, i) => {
    if (i === 0) return { ...p, speed_ms: 0 };
    const prev = rawPoints[i - 1];
    const dist = calculateDistance(prev.lat, prev.lng, p.lat, p.lng);
    const dt = (p.timestamp.getTime() - prev.timestamp.getTime()) / 1000;
    const speed_ms = dt > 0 ? dist / dt : 0;
    return { ...p, speed_ms };
  });

  // Stats
  let totalDistance = 0;
  for (let i = 1; i < points.length; i++) {
    totalDistance += calculateDistance(
      points[i - 1].lat, points[i - 1].lng,
      points[i].lat, points[i].lng
    );
  }

  let elevationGain = 0;
  for (let i = 1; i < points.length; i++) {
    const diff = points[i].altitude_m - points[i - 1].altitude_m;
    if (diff > 0) elevationGain += diff;
  }

  // Calculate ACTIVE duration (sum of time intervals where speed > 0)
  let activeDuration = 0;
  const MOVEMENT_THRESHOLD_MS = 0.5; // Minimum speed to count as "active" (m/s)
  for (let i = 1; i < points.length; i++) {
    const dt = (points[i].timestamp.getTime() - points[i - 1].timestamp.getTime()) / 1000;
    if (points[i].speed_ms > MOVEMENT_THRESHOLD_MS) {
      activeDuration += dt;
    }
  }

  // Même durée que celle enregistrée, comme pour un enregistrement : les arrêts ne comptent pas.
  const avgSpeed = activeDuration > 0 ? totalDistance / activeDuration : 0;

  // Average HR (exclude nulls)
  const avgHr = averageHeartRate(points);


  return {
    name: trackName(tracks[0].name),
    stats: {
      distance_m: totalDistance,
      elevation_m: elevationGain,
      duration_s: Math.round(activeDuration), // Use active duration instead of total elapsed time
      avg_speed_ms: avgSpeed,
      avg_hr: avgHr,
      started_at: points[0].timestamp,
      type: activityType(tracks[0].type),
    },
    points,
  };
}
