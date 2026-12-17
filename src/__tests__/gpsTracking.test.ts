import * as Location from 'expo-location';
import { watchPosition } from '../services/gpsTracking';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

const permission = Location.requestForegroundPermissionsAsync as jest.Mock;
const watch = Location.watchPositionAsync as jest.Mock;

describe('watchPosition', () => {
  it('requires the location permission', async () => {
    permission.mockResolvedValueOnce({ status: 'denied' });
    await expect(watchPosition(jest.fn())).rejects.toThrow('denied');
    permission.mockRejectedValueOnce(new Error('broken'));
    await expect(watchPosition(jest.fn())).rejects.toThrow('denied');
  });

  it('delivers measurements as track points until stopped', async () => {
    const remove = jest.fn();
    permission.mockResolvedValue({ status: 'granted' });
    watch.mockImplementationOnce(async (_options, callback) => {
      callback({ coords: { latitude: 45, longitude: 4, altitude: null, speed: null }, timestamp: 1000 });
      return { remove };
    });
    const onPoint = jest.fn();
    const stop = await watchPosition(onPoint);
    expect(onPoint).toHaveBeenCalledWith({
      lat: 45, lng: 4, altitude_m: 0, speed_ms: 0, heart_rate: null, timestamp: new Date(1000),
    });
    stop();
    expect(remove).toHaveBeenCalled();
  });
});
