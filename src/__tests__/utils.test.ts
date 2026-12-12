import { calculateBBox, calculateDistance, getAltitudeColor } from '../utils/geo';
import { formatSpeed, speedAxisLabel, speedToUnit, SPEED_UNIT_LABELS, SpeedUnit } from '../utils/units';
import { errorMessage } from '../utils/errors';
import { colors } from '../utils/colors';

describe('geo', () => {
  it('measures the distance between two coordinates', () => {
    expect(calculateDistance(45, 4, 45, 4)).toBe(0);
    expect(calculateDistance(45, 4, 46, 4)).toBeCloseTo(111195, -2);
  });

  it('computes a bounding box from [lat, lng] pairs', () => {
    expect(calculateBBox([[45, 4], [46, 3]])).toEqual({ minLat: 45, maxLat: 46, minLng: 3, maxLng: 4 });
  });

  it.each([
    [0, colors.altitudeLow],
    [40, colors.altitudeMid],
    [60, colors.altitudeMid],
    [90, colors.altitudeHigh],
  ])('colors altitude %s', (altitude, expected) => {
    expect(getAltitudeColor(altitude, 0, 100)).toBe(expected);
  });

  it('uses the middle color on flat ground', () => {
    expect(getAltitudeColor(5, 5, 5)).toBe(colors.altitudeMid);
  });
});

describe('units', () => {
  it.each<[SpeedUnit, string, number]>([
    ['min_km', '5:00', 5],
    ['km_h', '12.0', 12],
    ['min_mile', '8:03', 8.05],
    ['mph', '7.5', 7.46],
  ])('converts to %s', (unit, text, value) => {
    expect(formatSpeed(1000 / 300, unit)).toBe(text);
    expect(speedToUnit(1000 / 300, unit)).toBeCloseTo(value, 2);
    expect(speedAxisLabel(unit)).toBe(SPEED_UNIT_LABELS[unit]);
  });

  it('never shows 60 seconds', () => {
    expect(formatSpeed(1000 / 299.7, 'min_km')).toBe('5:00');
    expect(formatSpeed(1609.34 / 479.6, 'min_mile')).toBe('8:00');
  });

  it('shows a placeholder when not moving', () => {
    expect(formatSpeed(0, 'min_km')).toBe('--:--');
    expect(formatSpeed(0, 'min_mile')).toBe('--:--');
    expect(formatSpeed(0, 'km_h')).toBe('0.0');
    expect(speedToUnit(0, 'mph')).toBe(0);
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
