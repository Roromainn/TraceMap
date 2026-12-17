import { calculateDistance } from '../utils/geo';
import { formatSpeed, SpeedUnit } from '../utils/units';
import { errorMessage } from '../utils/errors';
import { formatDistance, formatDuration, formatTimer } from '../utils/format';

describe('geo', () => {
  it('measures the distance between two coordinates', () => {
    expect(calculateDistance(45, 4, 45, 4)).toBe(0);
    expect(calculateDistance(45, 4, 46, 4)).toBeCloseTo(111195, -2);
  });
});

describe('units', () => {
  it.each<[SpeedUnit, string]>([
    ['min_km', '5:00'],
    ['km_h', '12.0'],
    ['min_mile', '8:03'],
    ['mph', '7.5'],
  ])('formats %s', (unit, text) => {
    expect(formatSpeed(1000 / 300, unit)).toBe(text);
  });

  it('never shows 60 seconds', () => {
    expect(formatSpeed(1000 / 299.7, 'min_km')).toBe('5:00');
    expect(formatSpeed(1609.34 / 479.6, 'min_mile')).toBe('8:00');
  });

  it('shows a placeholder when not moving', () => {
    expect(formatSpeed(0, 'min_km')).toBe('--:--');
    expect(formatSpeed(0, 'min_mile')).toBe('--:--');
    expect(formatSpeed(0, 'km_h')).toBe('0.0');
  });
});

describe('format', () => {
  it('formats distances, durations and timers', () => {
    expect(formatDistance(4050)).toBe('4.05 km');
    expect(formatDuration(245.9)).toBe('4:05');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatTimer(245)).toBe('04:05');
    expect(formatTimer(3725)).toBe('01:02:05');
  });
});

describe('errorMessage', () => {
  it('explains an unreachable server', () => {
    expect(errorMessage(new TypeError('Network request failed'))).toMatch(/cannot reach/i);
  });

  it('keeps other messages', () => {
    expect(errorMessage(new Error('Invalid login'))).toBe('Invalid login');
    expect(errorMessage('boom')).toBe('boom');
  });
});
