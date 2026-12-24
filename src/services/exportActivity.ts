import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { Activity } from './activities';
import { ExportFormat, exportFileName, toGPX, toTCX } from '../utils/exportFormats';
import { getI18n } from '../i18n';

/** Écrit l'activité dans un fichier temporaire et ouvre la feuille de partage. */
export async function exportActivity(activity: Activity, format: ExportFormat): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error(getI18n().t.errors.sharing);
  const uri = FileSystem.cacheDirectory + exportFileName(activity.title, format);
  await FileSystem.writeAsStringAsync(uri, (format === 'gpx' ? toGPX : toTCX)(activity));
  await Sharing.shareAsync(uri, { dialogTitle: getI18n().t.actions.exportTitle });
}
