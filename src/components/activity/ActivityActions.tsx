import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, Alert, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { Activity } from '../../services/activities';
import { exportActivity } from '../../services/exportActivity';
import { useMapStore } from '../../stores/mapStore';
import { useToast } from '../../contexts/ToastContext';
import { ACTIVITY_TYPES, ActivityType } from '../../utils/activity';
import type { ExportFormat } from '../../utils/exportFormats';
import { colors } from '../../utils/colors';

interface ActivityActionsProps {
  activity: Activity;
  onEdited: (activity: Activity) => void;
  onDeleted: () => void;
}

/** Modifier, exporter et supprimer une activité. */
export function ActivityActions({ activity, onEdited, onDeleted }: ActivityActionsProps) {
  const { editActivity, removeActivity } = useMapStore();
  const { showSuccess, showError } = useToast();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(activity.title);
  const [type, setType] = useState<ActivityType>(activity.stats.type);

  const attempt = async (action: () => Promise<void>, failure: string) => {
    try {
      await action();
    } catch (error: any) {
      showError(error.message || failure);
    }
  };

  const openEditor = () => {
    setTitle(activity.title);
    setType(activity.stats.type);
    setEditing(true);
  };

  const save = () =>
    attempt(async () => {
      const changes = { title: title.trim() || activity.title, type };
      await editActivity(activity.id, changes);
      onEdited({ ...activity, title: changes.title, stats: { ...activity.stats, type } });
      setEditing(false);
      showSuccess('Activité modifiée');
    }, 'Échec de la modification');

  const confirmDelete = () =>
    Alert.alert('Supprimer l\'activité ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          attempt(async () => {
            await removeActivity(activity.id);
            showSuccess('Activité supprimée');
            onDeleted();
          }, 'Échec de la suppression'),
      },
    ]);

  const share = (format: ExportFormat) => attempt(() => exportActivity(activity, format), 'Échec de l\'export');

  const action = (icon: keyof typeof MaterialIcons.glyphMap, label: string, onPress: () => void) => (
    <TouchableOpacity style={styles.action} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <MaterialIcons name={icon} size={22} color={colors.primary} />
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.row}>
      {action('edit', 'Modifier', openEditor)}
      {action('ios-share', 'GPX', () => share('gpx'))}
      {action('ios-share', 'TCX', () => share('tcx'))}
      {action('delete-outline', 'Supprimer', confirmDelete)}

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <Text style={styles.dialogTitle} accessibilityRole="header">Modifier l'activité</Text>
            <TextInput style={styles.input} value={title} onChangeText={setTitle} accessibilityLabel="Nom de l'activité" />
            <View style={styles.types}>
              {(Object.keys(ACTIVITY_TYPES) as ActivityType[]).map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.type, type === key && styles.typeSelected]}
                  onPress={() => setType(key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: type === key }}
                  accessibilityLabel={ACTIVITY_TYPES[key].label}
                >
                  <MaterialIcons name={ACTIVITY_TYPES[key].icon} size={24} color={type === key ? colors.onPrimary : colors.onSurface} />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.row}>
              {action('close', 'Annuler', () => setEditing(false))}
              {action('check', 'Enregistrer', save)}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: colors.white },
  action: {
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  actionText: { fontSize: 12, fontWeight: '700', color: colors.onSurface, marginTop: 2 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.5)' },
  dialog: { backgroundColor: colors.white, borderRadius: 24, padding: 16 },
  dialogTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface, padding: 8 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginHorizontal: 12,
    color: colors.onSurface,
  },
  types: { flexDirection: 'row', gap: 8, padding: 12 },
  type: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: colors.surfaceContainerHigh,
  },
  typeSelected: { backgroundColor: colors.primary },
});
