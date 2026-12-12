import * as Location from 'expo-location';
import { gpsTrackingService } from '../services/gpsTracking';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

const permission = Location.requestForegroundPermissionsAsync as jest.Mock;
const watch = Location.watchPositionAsync as jest.Mock;
const remove = jest.fn();
let emit: (lat: number, altitude?: number) => void;

beforeEach(() => {
  gpsTrackingService.cancel();
  remove.mockClear();
  permission.mockResolvedValue({ status: 'granted' });
  watch.mockImplementation(async (_options, callback) => {
    emit = (latitude, altitude = 0) =>
      callback({ coords: { latitude, longitude: 4, altitude, speed: 3 }, timestamp: Date.now() });
    return { remove };
  });
});

describe('gpsTrackingService', () => {
  it('has no session or statistics before starting', () => {
    expect(gpsTrackingService.getStatus()).toBe('idle');
    expect(gpsTrackingService.getSession()).toBeNull();
    expect(gpsTrackingService.getCurrentStats()).toBeNull();
    gpsTrackingService.pause();
    gpsTrackingService.resume();
  });

  it('requires the location permission', async () => {
    permission.mockResolvedValueOnce({ status: 'denied' });
    await expect(gpsTrackingService.startSession('run')).rejects.toThrow('denied');
    permission.mockRejectedValueOnce(new Error('broken'));
    await expect(gpsTrackingService.requestPermissions()).resolves.toBe(false);
  });

  it('accumulates distance and climb, ignoring GPS noise', async () => {
    await gpsTrackingService.startSession('run');
    emit(45, 100);
    emit(45.000001, 100); // 0,1 m : bruit
    emit(45.001, 110);
    emit(45.002, 90);
    const session = gpsTrackingService.getSession()!;
    expect(session.points).toHaveLength(3);
    expect(session.totalDistance).toBeCloseTo(222, 0);
    expect(session.totalElevation).toBe(10);
    expect(gpsTrackingService.getCurrentStats()).toMatchObject({ points: 3, elevation: 10 });
  });

  it('records nothing while paused and resumes afterwards', async () => {
    await gpsTrackingService.startSession('ride');
    await expect(gpsTrackingService.startSession('ride')).rejects.toThrow('already active');
    gpsTrackingService.pause();
    emit(45);
    expect(gpsTrackingService.getStatus()).toBe('paused');
    expect(gpsTrackingService.getSession()!.points).toHaveLength(0);
    expect(gpsTrackingService.getCurrentStats()!.distance).toBe(0);
    gpsTrackingService.resume();
    emit(45);
    expect(gpsTrackingService.getSession()!.points).toHaveLength(1);
  });

  it('returns the session on stop and releases the GPS', async () => {
    await gpsTrackingService.startSession('hike');
    const session = await gpsTrackingService.stop();
    expect(session.activityType).toBe('hike');
    expect(remove).toHaveBeenCalled();
    expect(gpsTrackingService.getStatus()).toBe('completed');
    await expect(gpsTrackingService.stop()).rejects.toThrow('No active session');
  });

  it('drops the session on cancel', async () => {
    await gpsTrackingService.startSession('other');
    gpsTrackingService.cancel();
    emit(45); // un point tardif est ignoré
    expect(remove).toHaveBeenCalled();
    expect(gpsTrackingService.getSession()).toBeNull();
  });
});
