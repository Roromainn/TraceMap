import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import MapLibreGL from '@maplibre/maplibre-react-native';
import { boundsOf, MAP_STYLE_URL } from '../../components/map/mapStyle';
import { DateFilterBar } from '../../components/ui/DateFilterBar';
import { useMapStore } from '../../stores/mapStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { filterByDate } from '../../utils/dateFilter';
import { formatDistance } from '../../utils/format';
import { colors } from '../../utils/colors';

/** Couleurs distinctes, reprises en boucle. */
const PALETTE = ['#F97316', '#2563EB', '#059669', '#DC2626', '#7C3AED', '#DB2777', '#0891B2', '#4D7C0F'];

/** Toutes les traces de la période, ou leur carte de chaleur. */
export default function MapScreen() {
  const router = useRouter();
  const { activities, dateFilter } = useMapStore();
  const { speedUnit } = useSettingsStore();
  const [heatmap, setHeatmap] = useState(false);
  const [tilted, setTilted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { lines, dots, bounds } = useMemo(() => {
    const shown = filterByDate(activities, dateFilter).filter((a) => a.preview.length >= 2);
    const coordinates = shown.flatMap((a) => a.preview);
    return {
      lines: {
        type: 'FeatureCollection' as const,
        features: shown.map((a, i) => ({
          type: 'Feature' as const,
          geometry: { type: 'LineString' as const, coordinates: a.preview },
          properties: { id: a.id, color: PALETTE[i % PALETTE.length] },
        })),
      },
      dots: {
        type: 'FeatureCollection' as const,
        features: coordinates.map((c) => ({
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: c },
          properties: {},
        })),
      },
      bounds: coordinates.length ? boundsOf(coordinates) : undefined,
    };
  }, [activities, dateFilter]);

  const selected = activities.find((a) => a.id === selectedId);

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
        <Text style={styles.title} accessibilityRole="header">Carte</Text>
        <DateFilterBar />
        <View style={styles.toggles}>
          {toggle('Carte de chaleur', heatmap, () => setHeatmap(!heatmap))}
          {toggle('Vue inclinée', tilted, () => setTilted(!tilted))}
        </View>
      </View>
      <View style={styles.map} accessible accessibilityLabel={`Carte de ${lines.features.length} parcours`}>
        <MapLibreGL.MapView style={{ flex: 1 }} mapStyle={MAP_STYLE_URL}>
          <MapLibreGL.Camera bounds={bounds} pitch={tilted ? 60 : 0} animationMode="flyTo" animationDuration={900} />
          {heatmap ? (
            // Des clés distinctes : sans elles, la source native des traces serait réutilisée.
            <MapLibreGL.ShapeSource key="heat" id="heat-source" shape={dots}>
              <MapLibreGL.HeatmapLayer id="heat-layer" style={{ heatmapRadius: 14, heatmapOpacity: 0.8 }} />
            </MapLibreGL.ShapeSource>
          ) : (
            <MapLibreGL.ShapeSource
              key="lines"
              id="all-traces-source"
              shape={lines}
              onPress={(event) => setSelectedId(event.features[0]?.properties?.id ?? null)}
            >
              <MapLibreGL.LineLayer
                id="all-traces-layer"
                style={{ lineColor: ['get', 'color'], lineWidth: 4, lineCap: 'round', lineJoin: 'round' }}
              />
            </MapLibreGL.ShapeSource>
          )}
        </MapLibreGL.MapView>
        {lines.features.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Aucun parcours sur la période</Text>
          </View>
        )}
        {selected && (
          <TouchableOpacity
            style={styles.card}
            accessibilityRole="button"
            onPress={() => router.push(`/activity/${selected.id}`)}
          >
            <Text style={styles.cardTitle}>{selected.title}</Text>
            <Text style={styles.cardText}>{formatDistance(selected.stats.distance_m, speedUnit)} · Ouvrir</Text>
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
