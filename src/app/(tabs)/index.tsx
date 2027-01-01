import React from 'react';
import { View, Text, FlatList, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useMapStore } from '../../stores/mapStore';
import { useToast } from '../../contexts/ToastContext';
import { MaterialIcons } from '@expo/vector-icons';
import { colors } from '../../utils/colors';
import { distanceUnit, elevationUnit, formatSpeed, SPEED_UNITS, toDistance, toElevation } from '../../utils/units';
import { useSettingsStore } from '../../stores/settingsStore';
import { filterByDate } from '../../utils/dateFilter';
import { DateFilterBar } from '../../components/ui/DateFilterBar';
import { formatDistance, formatDuration } from '../../utils/format';
import { ACTIVITY_TYPES } from '../../utils/activity';
import { ImportButton } from '../../components/ui/ImportButton';
import { RoutePreview } from '../../components/activity/RoutePreview';
import { parseGPX } from '../../services/gpxParser';
import { useI18n } from '../../i18n';

export default function FeedScreen() {
  const { activities, dateFilter, loadActivities, addActivity } = useMapStore();
  const { speedUnit } = useSettingsStore();
  const { t, locale } = useI18n();
  const router = useRouter();
  const { showInfo, showSuccess, showError } = useToast();

  const handleRefresh = async () => {
    if ((await loadActivities()) === false) showError(t.feed.refreshFailed);
    else showInfo(t.feed.refreshed);
  };

  const handleActivityPress = (id: string) => {
    router.push(`/activity/${id}`);
  };

  const handleAddPress = () => {
    router.push('/(tabs)/record');
  };

  const handleFileSelected = async (content: string, fileName: string, error?: string) => {
    if (error) {
      showError(error);
      return;
    }
    try {
      const { name, ...activity } = await parseGPX(content);
      await addActivity(activity, name || fileName.replace(/\.gpx$/i, ''), 'gpx_import');
      showSuccess(t.feed.imported);
    } catch (e: any) {
      showError(e.message || t.feed.importFailed);
    }
  };

  // Stats summary
  const shown = filterByDate(activities, dateFilter);
  const totalDistance = shown.reduce((sum, a) => sum + a.stats.distance_m, 0);
  const totalElevation = shown.reduce((sum, a) => (a.stats.elevation_m || 0) + sum, 0);

  if (activities.length === 0) {
    return (
      <ScrollView
        contentContainerStyle={[styles.empty, { flexGrow: 1 }]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={handleRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.emptyIllustration}>
          <Text style={styles.emptyIcon}>🗺️</Text>
          <Text style={styles.emptySubIcon}>📍</Text>
        </View>
        <Text accessibilityRole="header" style={styles.emptyTitle}>{t.feed.empty}</Text>
        <Text style={styles.emptySubtitle}>
          {t.feed.emptyHint}
        </Text>
        <TouchableOpacity
          testID="fab-add"
          style={styles.emptyButton}
          accessibilityRole="button"
          onPress={handleAddPress}
        >
          <Text style={styles.emptyButtonText}>{t.feed.record}</Text>
        </TouchableOpacity>
        <ImportButton onFileSelected={handleFileSelected} />
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>KINETIC</Text>
        <ImportButton onFileSelected={handleFileSelected} style={styles.importButton} />
      </View>

      <FlatList
        data={shown}
        ListEmptyComponent={<Text style={styles.emptySubtitle}>{t.feed.noneInPeriod}</Text>}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => handleActivityPress(item.id)}
            accessibilityRole="button"
          >
            {/* Card Header */}
            <View style={styles.cardHeader}>
              <View style={styles.userInfo}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.title.charAt(0).toUpperCase()}</Text>
                </View>
                <View>
                  <Text style={styles.activityTitle}>{item.title}</Text>
                  <Text style={styles.activityDate}>
                    {item.stats.started_at.toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' })}
                  </Text>
                </View>
              </View>
              <MaterialIcons
                name={ACTIVITY_TYPES[item.stats.type].icon}
                size={24}
                color={colors.primary}
              />
            </View>

            {/* Metrics Grid */}
            <View style={styles.metricsGrid}>
              <View style={styles.metric}>
                <Text style={styles.metricValue}>{formatDistance(item.stats.distance_m, speedUnit)}</Text>
                <Text style={styles.metricLabel}>{t.feed.distance}</Text>
              </View>
              <View style={[styles.metric, styles.metricBorder]}>
                <Text style={styles.metricValue}>{formatDuration(item.stats.duration_s)}</Text>
                <Text style={styles.metricLabel}>{t.feed.time}</Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricValue}>{formatSpeed(item.stats.avg_speed_ms, speedUnit)}</Text>
                <Text style={styles.metricLabel}>{speedUnit === 'km_h' || speedUnit === 'mph' ? SPEED_UNITS[speedUnit].short : t.feed.pace}</Text>
              </View>
            </View>

            {/* Map Thumbnail - Colored gradient card */}
            <View style={[styles.mapThumbnail, { backgroundColor: ACTIVITY_TYPES[item.stats.type].color }]}>
              <View style={styles.gradientOverlay} />
              <RoutePreview trace={item.preview} type={item.stats.type} />
              <View style={styles.badge}>
                <View style={styles.badgeDot} />
                <Text style={styles.badgeText}>{t.types[item.stats.type].toUpperCase()}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.statsSection}>
            <Text style={styles.statsTitle}>{dateFilter.preset === 'all' ? t.feed.allTime : t.feed.period}</Text>
            <Text accessibilityRole="header" style={styles.statsSubtitle}>{t.feed.title}</Text>
            <View style={styles.bentoStats}>
              <View style={styles.bentoCard}>
                <MaterialIcons name="speed" size={24} color={colors.primary} style={{ marginBottom: 12 }} />
                <Text style={styles.bentoValue}>{totalDistance > 0 ? toDistance(totalDistance / shown.length, speedUnit).toFixed(1) : '0'}</Text>
                <Text style={styles.bentoLabel}>{t.feed.avgDistance(distanceUnit(speedUnit))}</Text>
              </View>
              <View style={styles.bentoCard}>
                <MaterialIcons name="flag" size={24} color={colors.primary} style={{ marginBottom: 12 }} />
                <Text style={styles.bentoValue}>{toElevation(totalElevation, speedUnit).toFixed(0)}</Text>
                <Text style={styles.bentoLabel}>{t.feed.elevationGain(elevationUnit(speedUnit))}</Text>
              </View>
            </View>
            <View style={styles.filter}>
              <DateFilterBar />
            </View>
          </View>
        }
      />

      {/* Floating Action Button */}
    <TouchableOpacity 
      testID="fab-add"
      style={styles.fab}
      accessibilityRole="button"
      accessibilityLabel={t.feed.record}
      activeOpacity={0.8}
      onPress={handleAddPress}
    >
        <MaterialIcons name="add" size={28} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  importButton: {
    position: 'relative',
    bottom: 0,
    right: 0,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  logo: {
    fontSize: 24,
    fontFamily: 'Lexend',
    fontWeight: '900',
    fontStyle: 'italic',
    color: colors.primary,
    letterSpacing: -1,
  },
  statsSection: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  statsTitle: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 4,
  },
  statsSubtitle: {
    fontSize: 32,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    letterSpacing: -1,
    marginBottom: 20,
  },
  filter: {
    marginTop: 16,
  },
  bentoStats: {
    flexDirection: 'row',
    gap: 16,
  },
  bentoCard: {
    flex: 1,
    backgroundColor: colors.surfaceContainerLowest,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  bentoValue: {
    fontSize: 28,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    marginBottom: 4,
  },
  bentoLabel: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: colors.surfaceContainerLow,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 32,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 30,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingBottom: 16,
  },
  userInfo: {
    flexDirection: 'row',
    gap: 16,
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryContainer,
    borderWidth: 2,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onPrimaryContainer,
  },
  activityTitle: {
    fontSize: 17,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurface,
    marginBottom: 4,
  },
  activityDate: {
    fontSize: 13,
    fontFamily: 'Plus Jakarta Sans',
    color: colors.onSurfaceVariant,
  },
  metricsGrid: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainerLowest,
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 20,
  },
  metric: {
    flex: 1,
    alignItems: 'center',
  },
  metricBorder: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.outlineVariant,
  },
  metricValue: {
    fontSize: 20,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  mapThumbnail: {
    height: 192,
    borderRadius: 24,
    overflow: 'hidden',
    marginHorizontal: 20,
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000',
    opacity: 0.15,
  },
  badge: {
    position: 'absolute',
    bottom: 16,
    left: 24,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerLowest,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: 8,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  fab: {
    position: 'absolute',
    bottom: 100,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 32,
  },
  emptyIllustration: {
    marginBottom: 24,
    position: 'relative',
  },
  emptyIcon: {
    fontSize: 72,
  },
  emptySubIcon: {
    fontSize: 32,
    position: 'absolute',
    bottom: -8,
    right: -8,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyButton: {
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  emptyButtonText: {
    color: colors.onPrimary,
    fontSize: 15,
    fontFamily: 'Lexend',
    fontWeight: '700',
  },
});
