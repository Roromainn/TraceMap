import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, getActivity } from '../../services/activities';
import { TerrainMap } from '../../components/map/TerrainMap';
import { StatsBar } from '../../components/activity/StatsBar';
import { ElevationChart } from '../../components/activity/ElevationChart';
import { HRZonesChart } from '../../components/activity/HRZonesChart';
import { HREvolutionChart } from '../../components/activity/HREvolutionChart';
import { computeSplits } from '../../utils/activityAnalysis';
import { distanceStep, formatPace, formatElevation, isImperial } from '../../utils/units';
import { SpeedChart } from '../../components/activity/SpeedChart';
import { ActivityActions } from '../../components/activity/ActivityActions';
import { useSettingsStore } from '../../stores/settingsStore';
import ReplayPlayer from '../../components/activity/ReplayPlayer';
import { MaterialIcons } from '@expo/vector-icons';
import { colors } from '../../utils/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n';

export default function ActivityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [tilted, setTilted] = useState(false);
  const { speedUnit } = useSettingsStore();
  const { t, locale } = useI18n();
  const { bottom } = useSafeAreaInsets();

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getActivity(id).then((loaded) => {
      setActivity(loaded);
      setLoading(false);
    });
  }, [id]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>{t.detail.loading}</Text>
      </View>
    );
  }

  if (!activity) {
    return (
      <View style={styles.notFound}>
        <MaterialIcons name="error-outline" size={64} color={colors.outline} />
        <Text style={styles.notFoundTitle} accessibilityRole="header">{t.detail.notFound}</Text>
        <Text style={styles.notFoundText}>{t.detail.notFoundText}</Text>
        <TouchableOpacity style={styles.backButton} accessibilityRole="button" onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={20} color={colors.white} />
          <Text style={styles.backButtonText}>{t.common.back}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: bottom }}>
      {/* Map */}
      <View style={styles.mapContainer} accessible accessibilityLabel={t.detail.routeMap}>
        {activity.points.length >= 2 ? (
          <>
            <TerrainMap points={activity.points} tilted={tilted} />
            <TouchableOpacity
              style={styles.tiltButton}
              onPress={() => setTilted(!tilted)}
              accessibilityRole="switch"
              accessibilityState={{ checked: tilted }}
              accessibilityLabel={t.detail.tilted}
            >
              <MaterialIcons name="3d-rotation" size={24} color={tilted ? colors.primary : colors.onSurface} />
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.mapPlaceholder}>
            <MaterialIcons name="map" size={48} color={colors.outline} />
            <Text style={styles.mapPlaceholderText}>
              {activity.points.length === 0 ? t.detail.noPoints : t.detail.noGps}
            </Text>
          </View>
        )}
      </View>

      {/* Header Info */}
          <View style={styles.headerInfo}>
            <Text style={styles.activityTitle} accessibilityRole="header">{activity.title || t.detail.untitled}</Text>
                <View style={styles.dateRow}>
                  <MaterialIcons name="calendar-today" size={16} color={colors.onSurfaceVariant} />
                  <Text style={styles.dateText}>
                    {activity.stats.started_at.toLocaleDateString(locale, {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                {activity.stats.avg_hr && (
                  <View style={styles.hrRow}>
                    <MaterialIcons name="favorite" size={16} color={colors.error} />
                    <Text style={styles.hrText}>{activity.stats.avg_hr} bpm</Text>
                  </View>
                )}
          </View>

          {/* Stats Bar */}
            <View style={styles.statsSection}>
              <StatsBar
                distance_m={activity.stats.distance_m}
                duration_s={activity.stats.duration_s}
                elevation_m={activity.stats.elevation_m}
                avg_speed_ms={activity.stats.avg_speed_ms}
              />
            </View>

      <ActivityActions activity={activity} onEdited={setActivity} onDeleted={() => router.back()} />

      {/* Elevation Chart */}
      {activity.points.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{t.detail.elevationProfile}</Text>
          <ElevationChart points={activity.points} />
        </View>
      )}

      {activity.points.length >= 2 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{t.detail.speed}</Text>
          <SpeedChart points={activity.points} />
        </View>
      )}

      {/* Heart Rate Zones */}
      {activity.stats.avg_hr && activity.points.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{t.detail.hrZones}</Text>
          <HRZonesChart points={activity.points} />
        </View>
      )}

      {/* Heart Rate Evolution */}
      {activity.stats.avg_hr && activity.points.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{t.detail.hrEvolution}</Text>
          <HREvolutionChart points={activity.points} />
        </View>
      )}

      {/* Replay Player */}
      {activity.points.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{t.detail.replay}</Text>
          <ReplayPlayer points={activity.points} />
        </View>
      )}

      {/* Splits Section */}
      {activity.points.length > 0 && (
        <View style={styles.splitsSection}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{t.detail.splits(isImperial(speedUnit) ? t.detail.mile : 'Km')}</Text>
          <View style={styles.splitsHeader}>
            <Text style={styles.splitHeaderLabel}>{isImperial(speedUnit) ? t.detail.mile : t.detail.kilometer}</Text>
            <Text style={styles.splitHeaderLabel}>{t.detail.pace}</Text>
            <Text style={styles.splitHeaderLabel}>{t.detail.elev}</Text>
            <Text style={styles.splitHeaderLabel}>{t.detail.hr}</Text>
          </View>
          <View style={styles.splitsList}>
            {computeSplits(activity.points, distanceStep(speedUnit)).map((split, _, all) => {
              // Le tronçon final, partiel, ne peut pas être « le plus rapide ».
              const fullPaces = all.filter((s) => !s.partial && s.pace_s > 0).map((s) => s.pace_s);
              const isFastest = !split.partial && split.pace_s === Math.min(...fullPaces);
              const paceTotal = Math.round(split.pace_s);
              const elevation = Math.round(split.elevation_m);
              const climb = `${elevation > 0 ? '+' : ''}${formatElevation(elevation, speedUnit)}`;
              const unitName = isImperial(speedUnit) ? t.detail.mile : t.detail.kilometer;

              return (
                <View
                  key={split.index}
                  style={[styles.splitRow, isFastest && styles.splitRowFastest]}
                  accessible
                  accessibilityLabel={t.detail.splitLabel(unitName, split.index + 1, Math.floor(paceTotal / 60), paceTotal % 60, climb, split.avg_hr, isFastest)}
                >
                  <Text style={[styles.splitIndex, isFastest && styles.splitIndexFastest]}>
                    {!split.partial ? split.index + 1 : (split.distance_m / distanceStep(speedUnit)).toFixed(2)}
                  </Text>
                  <View style={styles.splitPaceContainer}>
                    <Text style={[styles.splitPace, isFastest && styles.splitPaceFastest]}>
                      {formatPace(split.pace_s)}
                    </Text>
                    {isFastest && <Text style={styles.fastestLabel}>{t.detail.fastest}</Text>}
                  </View>
                  <Text style={[styles.splitElev, isFastest && styles.splitValueFastest]}>
                    {climb}
                  </Text>
                  <Text style={[styles.splitHR, isFastest && styles.splitValueFastest]}>{split.avg_hr ?? '-'}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.onSurfaceVariant,
  },
  notFound: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  notFoundTitle: {
    fontSize: 20,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurface,
    marginTop: 16,
  },
  notFoundText: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 24,
  },
  backButtonText: {
    fontSize: 15,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.white,
  },
  mapContainer: {
    height: 250,
    width: '100%',
  },
  tiltButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
    elevation: 4,
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerHigh,
  },
  mapPlaceholderText: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '600',
    color: colors.onSurfaceVariant,
    marginTop: 8,
  },
  headerInfo: {
    backgroundColor: colors.white,
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  activityTitle: {
    fontSize: 22,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    marginBottom: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  dateText: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    textTransform: 'capitalize',
  },
  hrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hrText: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '600',
    color: colors.error,
  },
  statsSection: {
    padding: 16,
  },
  section: {
    backgroundColor: colors.surfaceContainerLowest,
    marginTop: 16,
    paddingTop: 16,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  splitsSection: {
    backgroundColor: colors.surfaceContainerLowest,
    marginTop: 16,
    borderRadius: 0,
    overflow: 'hidden',
  },
  splitsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  splitHeaderLabel: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
    flex: 1,
  },
  splitsList: {
    backgroundColor: colors.surfaceContainerLowest,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  splitRowFastest: {
    backgroundColor: colors.primary,
    borderLeftWidth: 4,
    borderLeftColor: colors.primaryFixedDim,
  },
  splitIndex: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  splitIndexFastest: {
    color: colors.onPrimary,
  },
  splitPaceContainer: {
    alignItems: 'center',
    flex: 1,
  },
  splitPace: {
    fontSize: 16,
    fontFamily: 'Lexend',
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.onSurface,
  },
  splitPaceFastest: {
    color: colors.onPrimary,
  },
  fastestLabel: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  splitValueFastest: {
    color: colors.onPrimary,
  },
  splitElev: {
    fontSize: 13,
    fontFamily: 'Lexend',
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    flex: 1,
    textAlign: 'center',
  },
  splitHR: {
    fontSize: 13,
    fontFamily: 'Lexend',
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    flex: 1,
    textAlign: 'center',
  },
});
