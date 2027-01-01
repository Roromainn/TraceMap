import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView, Alert, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useRecordingStore } from '../../stores/recordingStore';
import { useToast } from '../../contexts/ToastContext';
import { useMapStore } from '../../stores/mapStore';
import { TerrainMap } from '../../components/map/TerrainMap';
import { colors } from '../../utils/colors';
import { ACTIVITY_TYPES, ActivityType } from '../../utils/activity';
import { formatTimer } from '../../utils/format';
import { distanceUnit, elevationUnit, formatSpeed, SPEED_UNITS, toDistance, toElevation } from '../../utils/units';
import { useSettingsStore } from '../../stores/settingsStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n';


export default function RecordScreen() {
  const router = useRouter();
  const { showSuccess, showError } = useToast();
  const { addActivity } = useMapStore();
  const { speedUnit } = useSettingsStore();
  const { t, locale } = useI18n();
  const { bottom } = useSafeAreaInsets();
  
  const {
    status,
    elapsedSeconds,
    session,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    cancelRecording,
  } = useRecordingStore();

  const [activityName, setActivityName] = useState('');
  const [selectedType, setSelectedType] = useState<ActivityType>('run');
  const saving = useRef(false);

  // Le nom saisi ne doit pas resservir à la sortie suivante.
  useEffect(() => {
    if (status === 'idle') setActivityName('');
  }, [status]);


  const stats = session ? {
    distance: session.totalDistance,
    elevation: session.totalElevation,
    points: session.points,
  } : null;

  const distanceText = stats ? toDistance(stats.distance, speedUnit).toFixed(2) : '0.00';
  const elevationText = stats ? toElevation(stats.elevation, speedUnit).toFixed(0) : '0';
  
  // En dessous de 20 m, l'allure ne veut encore rien dire.
  const paceStr = stats && elapsedSeconds > 0 && stats.distance >= 20
    ? formatSpeed(stats.distance / elapsedSeconds, speedUnit)
    : '--:--';

  const trackPoints = stats?.points ?? [];

  const handleStart = async () => {
    try {
      await startRecording(selectedType);
    } catch (error: any) {
      showError(error.message || t.record.startFailed);
    }
  };

  const handleStop = async () => {
    if (elapsedSeconds < 10) {
      Alert.alert(
        t.record.tooShort,
        t.record.tooShortHint,
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      stopRecording();
    } catch (error: any) {
      showError(error.message || t.record.stopFailed);
    }
  };

  const handleSave = async () => {
    try {
      if (!session || saving.current) return;
      saving.current = true;

      const title = activityName.trim() || `${t.types[session.type]} - ${new Date().toLocaleDateString(locale)}`;
      
      const activity = {
        stats: {
          distance_m: session.totalDistance,
          elevation_m: session.totalElevation,
          duration_s: elapsedSeconds,
          avg_speed_ms: session.totalDistance / elapsedSeconds,
          avg_hr: null,
          started_at: session.startTime,
          type: session.type,
        },
        points: session.points,
      };

      await addActivity(activity, title, 'recording');
      showSuccess(t.record.saved);
      cancelRecording();
      router.push('/(tabs)');
    } catch (error: any) {
      showError(error.message || t.record.saveFailed);
    } finally {
      saving.current = false;
    }
  };

  const handleDiscard = () => {
    Alert.alert(
      t.record.discardTitle,
      t.record.discardText,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.record.discard,
          style: 'destructive',
          onPress: () => {
            cancelRecording();
            router.push('/(tabs)');
          },
        },
      ]
    );
  };

  if (status === 'idle') {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t.common.back} onPress={() => router.back()}>
            <MaterialIcons name="arrow-back" size={24} color={colors.onSurfaceVariant} />
          </TouchableOpacity>
          <Text style={styles.logo}>KINETIC</Text>
          <View style={{ width: 48 }} />
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          <Text style={styles.title} accessibilityRole="header">{t.record.title}</Text>
          <Text style={styles.subtitle}>{t.record.chooseType}</Text>

          <View style={styles.typeGrid}>
            {(Object.keys(ACTIVITY_TYPES) as ActivityType[]).map((value) => {
              const type = ACTIVITY_TYPES[value];
              return (
              <TouchableOpacity
                key={value}
                style={[
                  styles.typeOption,
                  selectedType === value && [
                    styles.typeOptionSelected,
                    { borderColor: type.color },
                  ],
                ]}
                onPress={() => setSelectedType(value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: selectedType === value }}
              >
                <MaterialIcons
                  name={type.icon}
                  size={40}
                  color={selectedType === value ? type.color : colors.onSurfaceVariant}
                />
                <Text style={[
                  styles.typeLabel,
                  selectedType === value && { color: type.color },
                ]}>
                  {t.types[value]}
                </Text>
              </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[styles.startButton, { backgroundColor: ACTIVITY_TYPES[selectedType].color }]}
            onPress={handleStart}
            accessibilityRole="button"
          >
            <MaterialIcons name="play-arrow" size={28} color={colors.white} />
            <Text style={styles.startButtonText}>{t.record.start(t.types[selectedType])}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t.record.endLabel} onPress={() => {
            Alert.alert(
              t.record.endTitle,
              t.record.endText,
              [
                { text: t.common.cancel, style: 'cancel' },
                { text: t.record.end, style: 'destructive', onPress: () => {
                  cancelRecording();
                  router.push('/(tabs)');
                }},
              ]
            );
          }}>
            <MaterialIcons name="close" size={24} color={colors.onSurfaceVariant} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} accessibilityRole="header">{session && t.types[session.type].toUpperCase()}</Text>
          <View style={{ width: 48 }} />
        </View>

        <View style={styles.mapContainer}>
          {trackPoints.length > 0 ? (
            <TerrainMap points={trackPoints} />
          ) : (
            <View style={styles.mapPlaceholder}>
              <MaterialIcons name="gps-off" size={48} color={colors.outline} />
              <Text style={styles.mapPlaceholderText}>{t.record.waiting}</Text>
            </View>
          )}
        </View>

        <View style={styles.timerContainer}>
          <Text style={styles.timer}>{formatTimer(elapsedSeconds)}</Text>
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statBox} accessible>
            <Text style={styles.statValue}>{distanceText}</Text>
            <Text style={styles.statLabel}>{distanceUnit(speedUnit)}</Text>
          </View>
          <View style={[styles.statBox, styles.statBorder]} accessible>
            <Text style={styles.statValue}>{paceStr}</Text>
            <Text style={styles.statLabel}>{SPEED_UNITS[speedUnit].short}</Text>
          </View>
          <View style={styles.statBox} accessible>
            <Text style={styles.statValue}>{elevationText}</Text>
            <Text style={styles.statLabel}>{t.record.elevation(elevationUnit(speedUnit))}</Text>
          </View>
        </View>

        <View style={styles.statusContainer} accessible accessibilityLiveRegion="polite">
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>
            {status === 'paused' ? t.record.paused : t.record.recording}
          </Text>
        </View>

        <View style={styles.controls}>
          {status === 'paused' ? (
            <TouchableOpacity style={[styles.controlButton, styles.resumeButton]} onPress={resumeRecording} accessibilityRole="button" accessibilityLabel={t.record.resume}>
              <MaterialIcons name="play-arrow" size={32} color={colors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.controlButton, styles.pauseButton]} onPress={pauseRecording} accessibilityRole="button" accessibilityLabel={t.record.pause}>
              <MaterialIcons name="pause" size={32} color={colors.white} />
            </TouchableOpacity>
          )}
          
          <TouchableOpacity style={[styles.controlButton, styles.stopButton]} onPress={handleStop} accessibilityRole="button" accessibilityLabel={t.record.stop}>
            <MaterialIcons name="stop" size={32} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={status === 'completed'} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent} accessibilityViewIsModal>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} accessibilityRole="header">{t.record.summary}</Text>
              <TouchableOpacity style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t.record.discardLabel} onPress={handleDiscard}>
                <MaterialIcons name="close" size={24} color={colors.onSurface} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {trackPoints.length > 0 && (
                <View style={styles.modalMapContainer}>
                  <TerrainMap points={trackPoints} />
                </View>
              )}

              <Text style={styles.sectionLabel}>{t.record.name}</Text>
              <View style={styles.nameInputContainer}>
                <MaterialIcons name="edit" size={20} color={colors.outline} />
                <TextInput
                  style={styles.nameInput}
                    accessibilityLabel={t.record.nameLabel}
                  placeholder={t.record.namePlaceholder}
                  value={activityName}
                  onChangeText={setActivityName}
                  maxLength={50}
                />
              </View>

              <View style={styles.summaryStats}>
                <View style={styles.summaryStat} accessible>
                  <Text style={styles.summaryStatValue}>{distanceText}</Text>
                  <Text style={styles.summaryStatLabel}>{t.record.distance(distanceUnit(speedUnit))}</Text>
                </View>
                <View style={styles.summaryStat} accessible>
                  <Text style={styles.summaryStatValue}>{formatTimer(elapsedSeconds)}</Text>
                  <Text style={styles.summaryStatLabel}>{t.record.duration}</Text>
                </View>
                <View style={styles.summaryStat} accessible>
                  <Text style={styles.summaryStatValue}>{paceStr}</Text>
                  <Text style={styles.summaryStatLabel}>{SPEED_UNITS[speedUnit].short}</Text>
                </View>
                <View style={styles.summaryStat} accessible>
                  <Text style={styles.summaryStatValue}>{elevationText}</Text>
                  <Text style={styles.summaryStatLabel}>{t.record.elevationGain(elevationUnit(speedUnit))}</Text>
                </View>
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { paddingBottom: bottom + 24 }]}>
              <TouchableOpacity style={[styles.modalButton, styles.discardButton]} onPress={handleDiscard} accessibilityRole="button">
                <Text style={styles.discardButtonText}>{t.record.discard}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.saveButton]} 
                onPress={handleSave}
                accessibilityRole="button"
              >
                <MaterialIcons name="check" size={20} color={colors.white} />
                <Text style={styles.saveButtonText}>{t.record.save}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 50, paddingBottom: 16, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  logo: { fontSize: 24, fontFamily: 'Lexend', fontWeight: '900', fontStyle: 'italic', color: colors.primary, letterSpacing: -1 },
  headerTitle: { fontSize: 17, fontFamily: 'Lexend', fontWeight: '700', color: colors.onSurface },
  content: { flex: 1 },
  contentContainer: { padding: 24 },
  title: { fontSize: 32, fontFamily: 'Lexend', fontWeight: '900', color: colors.onSurface, marginBottom: 8 },
  subtitle: { fontSize: 16, fontFamily: 'Lexend', fontWeight: '500', color: colors.onSurfaceVariant, marginBottom: 32 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 32 },
  typeOption: { width: '47%', backgroundColor: colors.surfaceContainerLow, borderRadius: 20, padding: 24, alignItems: 'center', gap: 12, borderWidth: 3, borderColor: 'transparent' },
  typeOptionSelected: { backgroundColor: colors.surfaceContainerLowest},
  typeLabel: { fontSize: 15, fontFamily: 'Lexend', fontWeight: '700', color: colors.onSurfaceVariant },
  startButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 20, borderRadius: 28, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 16, elevation: 6 },
  startButtonText: { fontSize: 18, fontFamily: 'Lexend', fontWeight: '800', color: colors.white },
  mapContainer: { flex: 1, minHeight: 80, width: '100%', backgroundColor: colors.surfaceContainerLow },
  mapPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surfaceContainerHigh },
  mapPlaceholderText: { color: colors.onSurfaceVariant, fontSize: 14, fontFamily: 'Lexend', fontWeight: '600', marginTop: 8 },
  timerContainer: { alignItems: 'center', paddingVertical: 24, backgroundColor: colors.white },
  timer: { fontSize: 64, fontFamily: 'Lexend', fontWeight: '900', color: colors.onSurface, fontVariant: ['tabular-nums'] },
  statsGrid: { flexDirection: 'row', backgroundColor: colors.white, marginHorizontal: 16, borderRadius: 20, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3 },
  statBox: { flex: 1, alignItems: 'center' },
  statBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.outlineVariant },
  statValue: { fontSize: 24, fontFamily: 'Lexend', fontWeight: '800', color: colors.onSurface },
  statLabel: { fontSize: 11, fontFamily: 'Lexend', fontWeight: '700', color: colors.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  statusContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  statusText: { fontSize: 13, fontFamily: 'Lexend', fontWeight: '600', color: colors.onSurfaceVariant },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 32, padding: 20 },
  controlButton: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
  pauseButton: { backgroundColor: colors.primary },
  resumeButton: { backgroundColor: colors.primary },
  stopButton: { backgroundColor: colors.error },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  modalTitle: { fontSize: 20, fontFamily: 'Lexend', fontWeight: '800', color: colors.onSurface },
  modalBody: { padding: 24 },
  modalMapContainer: { height: 200, borderRadius: 16, overflow: 'hidden', marginBottom: 24 },
  sectionLabel: { fontSize: 12, fontFamily: 'Lexend', fontWeight: '700', color: colors.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
  nameInputContainer: { borderColor: colors.outline, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceContainerLowest, borderRadius: 12, padding: 16, borderWidth: 1, marginBottom: 24, gap: 12 },
  nameInput: { flex: 1, fontSize: 16, fontFamily: 'Lexend', fontWeight: '500', color: colors.onSurface },
  summaryStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  summaryStat: { width: '48%', backgroundColor: colors.surfaceContainerLow, borderRadius: 16, padding: 16, alignItems: 'center' },
  summaryStatValue: { fontSize: 24, fontFamily: 'Lexend', fontWeight: '800', color: colors.onSurface },
  summaryStatLabel: { fontSize: 12, fontFamily: 'Lexend', fontWeight: '700', color: colors.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  modalFooter: { flexDirection: 'row', gap: 12, padding: 24, borderTopWidth: 1, borderTopColor: colors.outlineVariant },
  modalButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 16 },
  discardButton: { backgroundColor: colors.surfaceContainerHigh },
  discardButtonText: { fontSize: 15, fontFamily: 'Lexend', fontWeight: '700', color: colors.onSurfaceVariant },
  saveButton: { backgroundColor: colors.primary },
  saveButtonText: { fontSize: 15, fontFamily: 'Lexend', fontWeight: '700', color: colors.white },
  iconButton: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
});
