import { PermissionsAndroid, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { TrackPoint } from '../utils/activity';
import { getI18n } from '../i18n';

const RECORDING_TASK = 'tracemap-recording';

let listener: ((point: TrackPoint) => void) | null = null;

const stopUpdates = () =>
  Location.stopLocationUpdatesAsync(RECORDING_TASK).catch((error) =>
    console.warn('[GPSTracking] Stop error:', error)
  );

// Déclarée au chargement du module : le système doit la trouver même sans écran affiché.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(RECORDING_TASK, async ({ data, error }) => {
  if (error) {
    console.warn('[GPSTracking] Location error:', error.message);
    return;
  }
  // Sans destinataire, le suivi survit à une application redémarrée : on l'arrête.
  if (!listener) return void (await stopUpdates());
  for (const { coords, timestamp } of data.locations) {
    listener({
      lat: coords.latitude,
      lng: coords.longitude,
      altitude_m: coords.altitude || 0,
      speed_ms: coords.speed || 0,
      heart_rate: null,
      timestamp: new Date(timestamp),
    });
  }
});

/**
 * Depuis Android 13, la notification du suivi n'apparaît qu'avec cette autorisation.
 * Un refus n'empêche pas d'enregistrer.
 */
async function askForNotification() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return;
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch((error) =>
    console.warn('[GPSTracking] Notification permission error:', error)
  );
}

/**
 * Suit la position, écran éteint compris, et remet chaque mesure à `onPoint`. Renvoie la
 * fonction d'arrêt. Le service de premier plan (avec sa notification) n'a besoin que de
 * l'autorisation de premier plan : ne pas exiger celle d'arrière-plan.
 */
export async function watchPosition(onPoint: (point: TrackPoint) => void): Promise<() => void> {
  const permission = await Location.requestForegroundPermissionsAsync().catch((error) => {
    console.error('[GPSTracking] Permission error:', error);
    return null;
  });
  if (permission?.status !== 'granted') throw new Error(getI18n().t.errors.locationDenied);
  // Sans position exacte ou localisation coupée, le suivi démarre mais n'enregistre rien d'utile.
  if (permission.android?.accuracy === 'coarse') throw new Error(getI18n().t.errors.locationApproximate);
  if (!(await Location.hasServicesEnabledAsync())) throw new Error(getI18n().t.errors.locationOff);

  await askForNotification();
  listener = onPoint;
  await Location.startLocationUpdatesAsync(RECORDING_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 3000,
    distanceInterval: 0,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'TraceMap',
      notificationBody: getI18n().t.record.notification,
      killServiceOnDestroy: true,
    },
  });
  return () => {
    listener = null;
    void stopUpdates();
  };
}
