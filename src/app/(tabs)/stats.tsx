import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { VictoryBar, VictoryChart, VictoryAxis } from 'victory-native';
import { useMapStore } from '../../stores/mapStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { inMonth, monthGrid, monthlyTotals, Totals } from '../../utils/trends';
import { distanceUnit, formatElevation, toDistance, toElevation } from '../../utils/units';
import { formatDistance, formatDuration } from '../../utils/format';
import { colors } from '../../utils/colors';
import { useI18n } from '../../i18n';

/** Écart avec le mois précédent : « +3 », « -1 » ou « = ». */
const delta = (value: number, digits = 0) => {
  const text = value.toFixed(digits);
  if (Number(text) === 0) return '=';
  return value > 0 ? `+${text}` : text;
};

/** Calendrier des sorties et tendances mois par mois. */
export default function StatsScreen() {
  const router = useRouter();
  const { activities } = useMapStore();
  const { speedUnit } = useSettingsStore();
  const { t, locale } = useI18n();
  const monthName = (date: Date) => date.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const [shown, setShown] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = useState<number | null>(null);

  const year = shown.getFullYear();
  const month = shown.getMonth();
  const ofMonth = inMonth(activities, year, month);
  const activeDays = new Set(ofMonth.map((a) => a.stats.started_at.getDate()));
  const ofDay = ofMonth.filter((a) => a.stats.started_at.getDate() === day);

  const months = monthlyTotals(activities, 6);
  const [previous, current] = months.slice(-2);

  const move = (step: number) => {
    setShown(new Date(year, month + step, 1));
    setDay(null);
  };

  const trend = (label: string, value: string, change: string) => (
    <View style={styles.trend} accessible>
      <Text style={styles.trendValue}>{value}</Text>
      <Text style={styles.trendLabel}>{label}</Text>
      <Text style={styles.trendDelta}>{change}</Text>
    </View>
  );

  const distance = (totals: Totals) => toDistance(totals.distance_m, speedUnit);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title} accessibilityRole="header">{t.stats.title}</Text>

      <View style={styles.card}>
        <View style={styles.monthRow}>
          <TouchableOpacity style={styles.arrow} onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel={t.stats.previousMonth}>
            <MaterialIcons name="chevron-left" size={28} color={colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.month} accessibilityRole="header">{monthName(shown)}</Text>
          <TouchableOpacity style={styles.arrow} onPress={() => move(1)} accessibilityRole="button" accessibilityLabel={t.stats.nextMonth}>
            <MaterialIcons name="chevron-right" size={28} color={colors.onSurface} />
          </TouchableOpacity>
        </View>
        <View style={styles.week}>
          {t.stats.weekdays.map((letter, i) => (
            <Text key={i} style={styles.weekday}>{letter}</Text>
          ))}
        </View>
        {monthGrid(year, month).map((week, i) => (
          <View key={i} style={styles.week}>
            {week.map((date, j) =>
              date === null ? (
                <View key={j} style={styles.day} />
              ) : (
                <TouchableOpacity
                  key={j}
                  style={[styles.day, activeDays.has(date) && styles.dayActive, date === day && styles.daySelected]}
                  onPress={() => setDay(date)}
                  accessibilityRole="button"
                  accessibilityLabel={`${date} ${monthName(shown)}${activeDays.has(date) ? t.stats.withActivity : ''}`}
                >
                  <Text style={[styles.dayText, activeDays.has(date) && styles.dayTextActive]}>{date}</Text>
                </TouchableOpacity>
              )
            )}
          </View>
        ))}
        {day !== null && ofDay.length === 0 && <Text style={styles.empty}>{t.stats.emptyDay}</Text>}
        {ofDay.map((a) => (
          <TouchableOpacity key={a.id} style={styles.item} accessibilityRole="button" onPress={() => router.push(`/activity/${a.id}`)}>
            <Text style={styles.itemTitle}>{a.title}</Text>
            <Text style={styles.itemText}>
              {formatDistance(a.stats.distance_m, speedUnit)} · {formatDuration(a.stats.duration_s)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">{t.stats.thisMonth}</Text>
        <View style={styles.week}>
          {trend(t.stats.outings, String(current.count), delta(current.count - previous.count))}
          {trend(distanceUnit(speedUnit), distance(current).toFixed(1), delta(distance(current) - distance(previous), 1))}
          {trend(t.stats.duration, formatDuration(current.duration_s), delta((current.duration_s - previous.duration_s) / 60) + ' min')}
          {trend(t.stats.elevation, formatElevation(current.elevation_m, speedUnit), delta(toElevation(current.elevation_m, speedUnit) - toElevation(previous.elevation_m, speedUnit)))}
        </View>
      </View>

      <View
        style={styles.card}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t.stats.chartLabel(months.map((m) => `${monthName(m.month)} ${distance(m).toFixed(1)} ${distanceUnit(speedUnit)}`).join(', '))}
      >
        <Text style={styles.cardTitle}>{t.stats.chart(distanceUnit(speedUnit))}</Text>
        <VictoryChart height={200} width={320} padding={{ top: 20, bottom: 40, left: 50, right: 20 }} domainPadding={24}>
          <VictoryAxis tickFormat={months.map((m) => m.month.toLocaleDateString(locale, { month: 'short' }))} />
          <VictoryAxis dependentAxis />
          <VictoryBar
            data={months.map((m, i) => ({ x: i + 1, y: distance(m) }))}
            style={{ data: { fill: colors.primary } }}
          />
        </VictoryChart>
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, paddingTop: 34 },
  content: { padding: 16, paddingBottom: 32, gap: 16 },
  title: { fontSize: 28, fontWeight: '800', color: colors.onSurface },
  card: { backgroundColor: colors.white, borderRadius: 24, padding: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontSize: 16, fontWeight: '800', color: colors.onSurface, textTransform: 'capitalize', padding: 4 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.onSurface, padding: 4 },
  arrow: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.onSurfaceVariant },
  day: { flex: 1, height: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  dayActive: { backgroundColor: colors.primary },
  daySelected: { borderColor: colors.onSurface },
  dayText: { fontSize: 14, color: colors.onSurface },
  dayTextActive: { color: colors.onPrimary, fontWeight: '800' },
  empty: { textAlign: 'center', color: colors.onSurfaceVariant, padding: 12 },
  item: { minHeight: 48, padding: 12, borderTopWidth: 1, borderTopColor: colors.outlineVariant },
  itemTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  itemText: { fontSize: 13, color: colors.onSurfaceVariant },
  trend: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  trendValue: { fontSize: 16, fontWeight: '800', color: colors.primary },
  trendLabel: { fontSize: 12, color: colors.onSurfaceVariant },
  trendDelta: { fontSize: 12, fontWeight: '700', color: colors.onSurface },
});
