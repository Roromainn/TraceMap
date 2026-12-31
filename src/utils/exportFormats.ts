import type { ActivityType, TrackPoint } from './activity';
import { calculateDistance } from './geo';

interface Exportable {
  title: string;
  stats: { started_at: Date; type: ActivityType; duration_s: number; distance_m: number };
  points: TrackPoint[];
}

export type ExportFormat = 'gpx' | 'tcx';

const GPX_TYPES: Record<ActivityType, string> = { run: 'running', ride: 'cycling', hike: 'hiking', other: 'other' };
const TCX_SPORTS: Record<ActivityType, string> = { run: 'Running', ride: 'Biking', hike: 'Other', other: 'Other' };

const ENTITIES: Record<string, string> = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' };
const escape = (text: string) => text.replace(/[<>&"']/g, (c) => ENTITIES[c]);

export function toGPX({ title, stats, points }: Exportable): string {
  const track = points.map((p) => {
    const hr = p.heart_rate === null ? '' :
      `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${p.heart_rate}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>`;
    return `<trkpt lat="${p.lat}" lon="${p.lng}"><ele>${p.altitude_m}</ele><time>${p.timestamp.toISOString()}</time>${hr}</trkpt>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="TraceMap" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
<trk><name>${escape(title)}</name><type>${GPX_TYPES[stats.type]}</type><trkseg>
${track.join('\n')}
</trkseg></trk>
</gpx>
`;
}

export function toTCX({ stats, points }: Exportable): string {
  let distance = 0;
  const track = points.map((p, i) => {
    if (i > 0) distance += calculateDistance(points[i - 1].lat, points[i - 1].lng, p.lat, p.lng);
    const hr = p.heart_rate === null ? '' : `<HeartRateBpm><Value>${p.heart_rate}</Value></HeartRateBpm>`;
    return `<Trackpoint><Time>${p.timestamp.toISOString()}</Time><Position><LatitudeDegrees>${p.lat}</LatitudeDegrees><LongitudeDegrees>${p.lng}</LongitudeDegrees></Position><AltitudeMeters>${p.altitude_m}</AltitudeMeters><DistanceMeters>${distance.toFixed(1)}</DistanceMeters>${hr}</Trackpoint>`;
  });
  const start = stats.started_at.toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
<Activities><Activity Sport="${TCX_SPORTS[stats.type]}"><Id>${start}</Id>
<Lap StartTime="${start}"><TotalTimeSeconds>${stats.duration_s}</TotalTimeSeconds><DistanceMeters>${stats.distance_m.toFixed(1)}</DistanceMeters><Calories>0</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>
${track.join('\n')}
</Track></Lap></Activity></Activities>
</TrainingCenterDatabase>
`;
}

/** Nom de fichier sans caractère interdit par les systèmes de fichiers. */
export const exportFileName = (title: string, format: ExportFormat) =>
  `${title.replace(/[^\p{L}\p{N} _-]+/gu, '-').trim() || 'activite'}.${format}`;
