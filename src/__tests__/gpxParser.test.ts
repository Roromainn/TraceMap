import { toGPX } from '../utils/exportFormats';
import { parseGPX } from '../services/gpxParser';

const gpx = (segments: string) => `<?xml version="1.0"?><gpx><trk>${segments}</trk></gpx>`;
const point = (lat: number, second: number, ele: number, extensions = '') =>
  `<trkpt lat="${lat}" lon="4"><ele>${ele}</ele><time>2026-06-15T10:00:${String(second).padStart(2, '0')}Z</time>${extensions}</trkpt>`;
const tpx = (hr: string) =>
  `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${hr}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>`;

describe('parseGPX', () => {
  it('computes distance, climb, duration, speed and heart rate', async () => {
    const { stats, points } = await parseGPX(
      gpx(`<trkseg>${point(45, 0, 100, tpx('140'))}${point(45.0001, 10, 110, tpx('160'))}</trkseg><trkseg>${point(45.0002, 20, 105)}</trkseg>`)
    );
    expect(points).toHaveLength(3);
    expect(stats.distance_m).toBeCloseTo(22.2, 0);
    expect(stats.elevation_m).toBe(10);
    expect(stats.duration_s).toBe(20);
    expect(stats.avg_speed_ms).toBeCloseTo(1.11, 1);
    expect(stats.avg_hr).toBe(150);
    expect(stats.started_at.toISOString()).toBe('2026-06-15T10:00:00.000Z');
  });

  it('does not count time spent standing still', async () => {
    const { stats } = await parseGPX(gpx(`<trkseg>${point(45, 0, 0)}${point(45, 30, 0)}</trkseg>`));
    expect(stats.duration_s).toBe(0);
  });

  it.each([
    '<extensions><hr>150</hr></extensions>',
    '<extensions><ns3:TrackPointExtension><ns3:hr>150</ns3:hr></ns3:TrackPointExtension></extensions>',
    '<extensions hr="150"/>',
  ])('reads heart rate from %s', async (extensions) => {
    const { stats } = await parseGPX(gpx(`<trkseg>${point(45, 0, 0, extensions)}</trkseg>`));
    expect(stats.avg_hr).toBe(150);
  });

  it.each(['', tpx('abc'), '<extensions><hr>abc</hr></extensions>', '<extensions><power>1</power></extensions>'])(
    'ignores missing or unreadable heart rate (%s)',
    async (extensions) => {
      const { stats } = await parseGPX(gpx(`<trkseg>${point(45, 0, 0, extensions)}</trkseg>`));
      expect(stats.avg_hr).toBeNull();
    }
  );

  it('tolerates points without altitude or time', async () => {
    const { points, stats } = await parseGPX(gpx('<trkseg><trkpt lat="45" lon="4"/></trkseg>'));
    expect(points[0].altitude_m).toBe(0);
    expect(stats.avg_speed_ms).toBe(0);
  });

  it('rejects a file without track or points', async () => {
    await expect(parseGPX('<gpx></gpx>')).rejects.toThrow('No track found');
    await expect(parseGPX(gpx('<trkseg></trkseg>'))).rejects.toThrow('No track points');
  });
});

describe('round trip', () => {
  it('reads every track, the title and the speed over moving time', async () => {
    const stats = { started_at: new Date(0), type: 'run' as const, duration_s: 20, distance_m: 22 };
    const at = (lat: number, s: number) => ({ lat, lng: 4, altitude_m: 0, speed_ms: 0, heart_rate: null, timestamp: new Date(s * 1000) });
    const title = "Sortie d'été <10> & retour";
    const xml = toGPX({ title, stats, points: [at(45, 0), at(45.0001, 10), at(45.0001, 3600), at(45.0002, 3610)] });
    const parsed = await parseGPX(xml);
    expect(parsed.name).toBe(title);
    expect(parsed.stats.duration_s).toBe(20);
    expect(parsed.stats.avg_speed_ms).toBeCloseTo(1.11, 1);
    const two = xml.replace('</gpx>', '<trk><name>b</name><trkseg><trkpt lat="45.0003" lon="4"/></trkseg></trk></gpx>');
    expect((await parseGPX(two)).points).toHaveLength(5);
    expect((await parseGPX(xml.replace(/<name>.*<\/name>/, '<name>d&#39;ici</name>'))).name).toBe("d'ici");
  });
});
