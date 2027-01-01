import { computeSplits, speedAt, timeInZones } from '../utils/activityAnalysis';

// Un point toutes les 5 s, environ 25 m plus au nord à chaque fois.
const points = Array.from({ length: 101 }, (_, i) => ({
  lat: 45 + i * 0.000225,
  lng: 4,
  altitude_m: 100 + i,
  heart_rate: 150,
  timestamp: new Date(1_000_000 + i * 5000),
}));

describe('timeInZones', () => {
  it('counts elapsed time, not the number of points', () => {
    expect(timeInZones(points, [{ min: 0.7, max: 0.8 }], 190)).toEqual([500]);
  });

  it('ignores pauses and missing heart rate', () => {
    const paused = [
      points[0],
      { ...points[1], timestamp: new Date(1_000_000 + 600_000) },
      { ...points[2], timestamp: new Date(1_000_000 + 605_000), heart_rate: null },
    ];
    expect(timeInZones(paused, [{ min: 0.7, max: 0.8 }], 190)).toEqual([0]);
  });
});

describe('computeSplits', () => {
  it('splits per kilometre using the real time, elevation and heart rate', () => {
    const splits = computeSplits(points);
    expect(splits).toHaveLength(3);
    expect(splits[0].pace_s).toBeCloseTo(200, -1);
    expect(splits[0].avg_hr).toBe(150);
    expect(splits[0].elevation_m).toBeCloseTo(40, 0);
    // Aucun mètre perdu aux bornes : 100 segments d'environ 25 m.
    expect(splits.reduce((sum, s) => sum + s.distance_m, 0)).toBeCloseTo(2501.9, 0);
    expect(splits[2].distance_m).toBeLessThan(1000);
  });

  it('never gives a pace to a jump made during a pause', () => {
    // 500 m, puis 3 km sans temps connu, puis 600 m.
    const at = (m: number, s: number) => ({
      lat: 45 + m / 111_195, lng: 4, altitude_m: 100, heart_rate: 150, timestamp: new Date(s * 1000),
    });
    const splits = computeSplits([at(0, 0), at(500, 50), at(3500, 950), at(4100, 1010)]);
    expect(splits.every((s) => s.pace_s > 90 && s.avg_hr === 150)).toBe(true);
    expect(splits.reduce((sum, s) => sum + s.distance_m, 0)).toBeCloseTo(4100, -1);
  });

  it('gives no pace to a split timed over a few metres only', () => {
    const at = (m: number, s: number) => ({
      lat: 45 + m / 111_195, lng: 4, altitude_m: 100, heart_rate: null, timestamp: new Date(s * 1000),
    });
    expect(computeSplits([at(0, 0), at(3000, 900), at(3004, 901)]).map((s) => s.pace_s)).toEqual([0]);
  });

  it('returns nothing without enough points', () => {
    expect(computeSplits([])).toEqual([]);
    expect(computeSplits([points[0]])).toEqual([]);
  });
});

describe('speedAt', () => {
  const withSpeed = points.map((p, i) => ({ ...p, speed_ms: i === 0 ? 0 : 5 }));

  it('gives the first point the speed of the first segment', () => {
    expect(speedAt(withSpeed, 0)).toBe(5);
  });

  it('derives the speed from positions when none was recorded', () => {
    const still = points.map((p) => ({ ...p, speed_ms: 0 }));
    expect(speedAt(still, 10)).toBeCloseTo(5, 0);
  });

  it('returns null without a segment', () => {
    expect(speedAt([withSpeed[0]], 0)).toBeNull();
  });
});
