import { computeSplits, timeInZones } from '../utils/activityAnalysis';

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
    expect(splits[0].elevation_m).toBe(40);
    expect(splits[2].distance_m).toBeLessThan(1000);
  });

  it('returns nothing without enough points', () => {
    expect(computeSplits([])).toEqual([]);
    expect(computeSplits([points[0]])).toEqual([]);
  });
});
