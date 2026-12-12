/** Trace de `count` points, un toutes les 5 s, environ 25 m plus au nord à chaque fois. */
export function trackPoints(count: number, heartRate: number | null = 150) {
  return Array.from({ length: count }, (_, i) => ({
    lat: 45 + i * 0.000225,
    lng: 4,
    altitude_m: 100 + i,
    speed_ms: i === 0 ? 0 : 5,
    heart_rate: heartRate,
    timestamp: new Date(1_000_000 + i * 5000),
  }));
}

export function parsedActivity(count = 3) {
  const points = trackPoints(count);
  return {
    trace: { type: 'LineString' as const, coordinates: points.map((p) => [p.lng, p.lat, p.altitude_m]) },
    stats: {
      distance_m: 4050,
      elevation_m: 50,
      duration_s: 1200,
      avg_speed_ms: 3.37,
      avg_hr: 155,
      started_at: new Date(2026, 5, 15, 10, 0),
      type: 'run' as const,
    },
    points,
  };
}
