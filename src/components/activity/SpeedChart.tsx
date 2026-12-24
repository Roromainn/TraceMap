import React, { useMemo } from 'react';
import { LineChart } from './LineChart';
import { AnalysisPoint, speedProfile } from '../../utils/activityAnalysis';
import { isImperial, toDistance } from '../../utils/units';
import { useSettingsStore } from '../../stores/settingsStore';
import { useI18n } from '../../i18n';

/** Vitesse en fonction de la distance. Une allure en courbe serait illisible : km/h ou mph. */
export function SpeedChart({ points }: { points: AnalysisPoint[] }) {
  const { speedUnit } = useSettingsStore();
  const { t } = useI18n();
  const unit = isImperial(speedUnit) ? 'mph' : 'km/h';
  const data = useMemo(
    () =>
      speedProfile(points).map((s) => ({
        x: toDistance(s.distance_m, speedUnit),
        y: toDistance(s.speed_ms * 3600, speedUnit),
      })),
    [points, speedUnit]
  );
  if (data.length === 0) return null;
  const speeds = data.map((d) => d.y);

  return (
    <LineChart
      testID="speed-chart"
      data={data}
      label={t.charts.speed(Math.min(...speeds).toFixed(1), Math.max(...speeds).toFixed(1), unit)}
    />
  );
}
