import React from 'react';
import { View, StyleSheet } from 'react-native';
import { VictoryLine, VictoryChart, VictoryAxis } from 'victory-native';
import { colors } from '../../utils/colors';

const axisStyle = {
  axis: { stroke: colors.lightGray },
  tickLabels: { fill: colors.darkGray, fontSize: 10 },
};

interface LineChartProps {
  data: Array<{ x: number; y: number }>;
  testID: string;
  label: string;
}

/**
 * Une courbe presque plate (allure constante, terrain plat) ferait zoomer l'axe sur le bruit
 * des flottants, avec des étiquettes illisibles : on lui garde une unité d'amplitude.
 */
function yDomain(data: Array<{ y: number }>) {
  const [low, high] = data.reduce(([min, max], { y }) => [Math.min(min, y), Math.max(max, y)], [Infinity, -Infinity]);
  return high - low < 1 ? { y: [low - 0.5, high + 0.5] as [number, number] } : undefined;
}

export function LineChart({ data, testID, label }: LineChartProps) {
  return (
    <View style={styles.container} testID={testID} accessible accessibilityRole="image" accessibilityLabel={label}>
      <VictoryChart height={200} width={350} padding={{ top: 20, bottom: 40, left: 50, right: 20 }}
        domain={yDomain(data)}
      >
        <VictoryAxis style={axisStyle} />
        <VictoryAxis dependentAxis style={axisStyle} />
        <VictoryLine data={data} style={{ data: { stroke: colors.primary, strokeWidth: 2 } }} />
      </VictoryChart>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    paddingVertical: 16,
  },
});
