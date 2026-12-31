import { PermissionsAndroid, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { watchPosition } from '../services/gpsTracking';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(async () => true),
  startLocationUpdatesAsync: jest.fn(async () => {}),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

const permission = Location.requestForegroundPermissionsAsync as jest.Mock;
const start = Location.startLocationUpdatesAsync as jest.Mock;
const stopUpdates = Location.stopLocationUpdatesAsync as jest.Mock;
// Relevé à l'import : la tâche se déclare au chargement du module.
const [taskName, task] = (TaskManager.defineTask as jest.Mock).mock.calls[0];
const location = { coords: { latitude: 45, longitude: 4, altitude: null, speed: null }, timestamp: 1000 };
const deliver = () => task({ data: { locations: [location] }, error: null });

describe('watchPosition', () => {
  beforeEach(() => jest.clearAllMocks());

  it('requires the location permission', async () => {
    permission.mockResolvedValueOnce({ status: 'denied' });
    await expect(watchPosition(jest.fn())).rejects.toThrow('denied');
    permission.mockRejectedValueOnce(new Error('broken'));
    await expect(watchPosition(jest.fn())).rejects.toThrow('denied');
    expect(start).not.toHaveBeenCalled();
  });

  it('refuses to record with an approximate or switched off location', async () => {
    permission.mockResolvedValueOnce({ status: 'granted', android: { accuracy: 'coarse' } });
    await expect(watchPosition(jest.fn())).rejects.toThrow('precise');
    permission.mockResolvedValueOnce({ status: 'granted' });
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValueOnce(false);
    await expect(watchPosition(jest.fn())).rejects.toThrow('Turn on location');
    expect(start).not.toHaveBeenCalled();
  });

  it('delivers measurements from the foreground service until stopped', async () => {
    permission.mockResolvedValue({ status: 'granted' });
    const onPoint = jest.fn();
    const stop = await watchPosition(onPoint);
    expect(start).toHaveBeenCalledWith(taskName, expect.objectContaining({ foregroundService: expect.anything() }));

    await deliver();
    expect(onPoint).toHaveBeenCalledWith({
      lat: 45, lng: 4, altitude_m: 0, speed_ms: 0, heart_rate: null, timestamp: new Date(1000),
    });
    await task({ data: {}, error: { message: 'no signal' } });
    expect(onPoint).toHaveBeenCalledTimes(1);

    stop();
    expect(stopUpdates).toHaveBeenCalledWith(taskName);
  });

  it('asks to show the notification on Android 13, and records even if that fails', async () => {
    permission.mockResolvedValue({ status: 'granted' });
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(34);
    const ask = jest.spyOn(PermissionsAndroid, 'request').mockRejectedValueOnce(new Error('no activity'));
    (await watchPosition(jest.fn()))();
    expect(ask).toHaveBeenCalled();
    expect(start).toHaveBeenCalled();
    version.mockRestore();
    ask.mockRestore();
    os.restore();
  });

  it('stops a service nobody listens to, even if stopping fails', async () => {
    stopUpdates.mockRejectedValueOnce(new Error('not running'));
    await deliver();
    expect(stopUpdates).toHaveBeenCalledWith(taskName);
  });
});
