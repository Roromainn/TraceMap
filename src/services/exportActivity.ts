import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Activity } from './activities';
import { ExportFormat, exportFileName, toGPX, toTCX } from '../utils/exportFormats';

/** Écrit l'activité dans un fichier temporaire et ouvre la feuille de partage. */
export async function exportActivity(activity: Activity, format: ExportFormat): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Partage indisponible sur cet appareil');
  const uri = FileSystem.cacheDirectory + exportFileName(activity.title, format);
  await FileSystem.writeAsStringAsync(uri, (format === 'gpx' ? toGPX : toTCX)(activity));
  await Sharing.shareAsync(uri, { dialogTitle: 'Exporter l\'activité' });
}
