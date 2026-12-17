const two = (n: number) => n.toString().padStart(2, '0');

function clockParts(totalSeconds: number) {
  const total = Math.floor(totalSeconds);
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

export function formatDistance(meters: number): string {
  return `${(meters / 1000).toFixed(2)} km`;
}

/** Durée d'une activité : « 4:05 », « 1:02:05 ». */
export function formatDuration(seconds: number): string {
  const { h, m, s } = clockParts(seconds);
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Chronomètre, à largeur stable : « 04:05 », « 01:02:05 ». */
export function formatTimer(seconds: number): string {
  const { h, m, s } = clockParts(seconds);
  return h > 0 ? `${two(h)}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}
