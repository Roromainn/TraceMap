import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../utils/colors';
import { useSettingsStore } from '../../stores/settingsStore';
import { formatElevation, formatSpeed, SPEED_UNITS } from '../../utils/units';
import { formatDistance, formatDuration } from '../../utils/format';
import { useI18n } from '../../i18n';

interface StatsBarProps {
  distance_m: number;
  duration_s: number;
  elevation_m: number;
  avg_speed_ms: number;
}

export function StatsBar({ distance_m, duration_s, elevation_m, avg_speed_ms }: StatsBarProps) {
  const { speedUnit } = useSettingsStore();
  const { t } = useI18n();

  return (
    <View style={styles.container}>
      <View style={styles.stat}>
        <Text style={styles.value}>{formatDistance(distance_m, speedUnit)}</Text>
        <Text style={styles.label}>{t.statsBar.distance}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.stat}>
        <Text style={styles.value}>{formatDuration(duration_s)}</Text>
        <Text style={styles.label}>{t.statsBar.duration}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.stat}>
        <Text style={styles.value}>{formatElevation(elevation_m, speedUnit)}</Text>
        <Text style={styles.label}>{t.statsBar.elevation}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.stat}>
        <Text style={styles.value}>{formatSpeed(avg_speed_ms, speedUnit)}</Text>
        <Text style={styles.label}>{SPEED_UNITS[speedUnit].short}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  stat: {
    alignItems: 'center',
    flex: 1,
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: colors.lightGray,
  },
  value: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
  },
  label: {
    fontSize: 11,
    color: colors.onSurfaceVariant,
    marginTop: 4,
  },
});
