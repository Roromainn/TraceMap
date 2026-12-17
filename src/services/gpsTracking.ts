import * as Location from 'expo-location';
import type { TrackPoint } from '../utils/activity';

/**
 * Suit la position et remet chaque mesure à `onPoint`. Renvoie la fonction d'arrêt.
 * Le suivi ne fonctionne qu'au premier plan : ne pas exiger l'autorisation
 * d'arrière-plan, cela bloquerait le démarrage.
 */
export async function watchPosition(onPoint: (point: TrackPoint) => void): Promise<() => void> {
  const granted = await Location.requestForegroundPermissionsAsync()
    .then(({ status }) => status === 'granted')
    .catch((error) => {
      console.error('[GPSTracking] Permission error:', error);
      return false;
    });
  if (!granted) throw new Error('Location permissions denied');

  const subscription = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 0 },
    ({ coords, timestamp }) =>
      onPoint({
        lat: coords.latitude,
        lng: coords.longitude,
        altitude_m: coords.altitude || 0,
        speed_ms: coords.speed || 0,
        heart_rate: null,
        timestamp: new Date(timestamp),
      })
  );
  return () => subscription.remove();
}
