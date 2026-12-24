import React, { useMemo } from 'react';
import { LineChart } from './LineChart';
import { distancesAlong } from '../../utils/activityAnalysis';
import { elevationUnit, toDistance, toElevation } from '../../utils/units';
import { downsample } from '../../utils/track';
import { useSettingsStore } from '../../stores/settingsStore';
import { useI18n } from '../../i18n';

interface ElevationChartProps {
  points: Array<{ lat: number; lng: number; altitude_m: number }>;
}

/** Altitude en fonction de la distance parcourue. */
export function ElevationChart({ points }: ElevationChartProps) {
  const { speedUnit } = useSettingsStore();
  const { t } = useI18n();
  const data = useMemo(() => {
    const distances = distancesAlong(points);
    return downsample(
      points.map((p, i) => ({ x: toDistance(distances[i], speedUnit), y: toElevation(p.altitude_m, speedUnit) })),
      300
    );
  }, [points, speedUnit]);
  const altitudes = data.map((d) => d.y);
  const unit = elevationUnit(speedUnit) === 'm' ? t.charts.meters : t.charts.feet;

  return (
    <LineChart
      testID="elevation-chart"
      data={data}
      label={t.charts.elevation(Math.round(Math.min(...altitudes)), Math.round(Math.max(...altitudes)), unit)}
    />
  );
}
