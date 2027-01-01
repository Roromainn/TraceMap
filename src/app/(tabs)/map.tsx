import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Camera, GeoJSONSource, Layer, LineLayerSpecification, Map as MapLibreMap } from '@maplibre/maplibre-react-native';
import { boundsOf, MAP_PADDING, MAP_STYLE_URL } from '../../components/map/mapStyle';
import { DateFilterBar } from '../../components/ui/DateFilterBar';
import { useMapStore } from '../../stores/mapStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { filterByDate } from '../../utils/dateFilter';
import { formatDistance } from '../../utils/format';
import { colors } from '../../utils/colors';
import { useI18n } from '../../i18n';

/** Couleurs distinctes, reprises en boucle. */
const PALETTE = ['#F97316', '#2563EB', '#059669', '#DC2626', '#7C3AED', '#DB2777', '#0891B2', '#4D7C0F'];

type LineStyle = Required<Pick<LineLayerSpecification, 'paint' | 'layout'>>;

// Les deux styles fixent les mêmes propriétés : la couche native garde celles qu'on omet.
const TRACE_STYLE: LineStyle = {
  paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-opacity': 1, 'line-blur': 0 },
  layout: { 'line-cap': 'round', 'line-join': 'round' },
};

/** Traits translucides qui se cumulent : plus un chemin est parcouru, plus il ressort. */
const HEAT_STYLE: LineStyle = {
  ...TRACE_STYLE,
  paint: { 'line-color': '#DC2626', 'line-width': 10, 'line-opacity': 0.3, 'line-blur': 3 },
};

/** Toutes les traces de la période, ou leur carte de chaleur. */
export default function MapScreen() {
  const router = useRouter();
  const { activities, dateFilter } = useMapStore();
  const { speedUnit } = useSettingsStore();
  const { t } = useI18n();
  const [heatmap, setHeatmap] = useState(false);
  const [tilted, setTilted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { shown, lines, bounds } = useMemo(() => {
    const shown = filterByDate(activities, dateFilter).filter((a) => a.preview.length >= 2);
    const coordinates = shown.flatMap((a) => a.preview);
    return {
      shown,
      lines: {
        type: 'FeatureCollection' as const,
        features: shown.map((a, i) => ({
          type: 'Feature' as const,
          geometry: { type: 'LineString' as const, coordinates: a.preview },
          properties: { id: a.id, color: PALETTE[i % PALETTE.length] },
        })),
      },
      bounds: coordinates.length ? boundsOf(coordinates) : undefined,
    };
  }, [activities, dateFilter]);

  const selected = shown.find((a) => a.id === selectedId);

  const toggle = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      style={[styles.toggle, active && styles.toggleActive]}
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
    >
      <Text style={[styles.toggleText, active && styles.toggleTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">{t.map.title}</Text>
        <DateFilterBar />
        <View style={styles.toggles}>
          {toggle(t.map.heatmap, heatmap, () => setHeatmap(!heatmap))}
          {toggle(t.map.tilted, tilted, () => setTilted(!tilted))}
        </View>
      </View>
      <View style={styles.map} accessible accessibilityLabel={t.map.label(lines.features.length)}>
        <MapLibreMap style={{ flex: 1 }} mapStyle={MAP_STYLE_URL}>
          <Camera bounds={bounds} padding={MAP_PADDING} pitch={tilted ? 60 : 0} easing="fly" duration={900} />
          <GeoJSONSource
            id="all-traces-source"
            data={lines}
            onPress={({ nativeEvent }) => {
              const [feature] = 'features' in nativeEvent ? nativeEvent.features : [];
              setSelectedId((feature?.properties?.id as string) ?? null);
            }}
          >
            <Layer id="all-traces-layer" type="line" {...(heatmap ? HEAT_STYLE : TRACE_STYLE)} />
          </GeoJSONSource>
        </MapLibreMap>
        {lines.features.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t.map.empty}</Text>
          </View>
        )}
        {selected && (
          <TouchableOpacity
            style={styles.card}
            accessibilityRole="button"
            onPress={() => router.push(`/activity/${selected.id}`)}
          >
            <Text style={styles.cardTitle}>{selected.title}</Text>
            <Text style={styles.cardText}>{formatDistance(selected.stats.distance_m, speedUnit)} · {t.map.open}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { paddingHorizontal: 16, paddingTop: 50, backgroundColor: colors.white },
  title: { fontSize: 28, fontWeight: '800', color: colors.onSurface, marginBottom: 12 },
  toggles: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  toggle: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  toggleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleText: { fontSize: 13, fontWeight: '700', color: colors.onSurface },
  toggleTextActive: { color: colors.onPrimary },
  map: { flex: 1 },
  card: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    minHeight: 56,
    justifyContent: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.white,
    elevation: 4,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  cardText: { fontSize: 13, color: colors.onSurfaceVariant, marginTop: 4 },
});
