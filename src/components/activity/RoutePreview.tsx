import { MaterialIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { ACTIVITY_TYPES, ActivityType } from '../../utils/activity';
import { colors } from '../../utils/colors';
import { fitTrace, LngLat } from '../../utils/track';

const WIDTH = 320;
const HEIGHT = 192;
/** Laisse la place du badge posé en bas de la vignette. */
const PADDING = 40;

/** Forme du parcours, ou l'icône du sport quand il n'y a pas de trace. */
export function RoutePreview({ trace, type }: { trace: LngLat[]; type: ActivityType }) {
  const points = fitTrace(trace, WIDTH, HEIGHT, PADDING);

  if (!points) {
    return (
      <View style={styles.fill}>
        <MaterialIcons name={ACTIVITY_TYPES[type].icon} size={48} color={colors.white} style={styles.icon} />
      </View>
    );
  }

  const [start, end] = [points[0], points[points.length - 1]];
  return (
    <View style={styles.fill} testID="route-preview">
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <Polyline
          points={points.map((p) => p.join(',')).join(' ')}
          fill="none"
          stroke={colors.white}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Départ plein, arrivée cerclée. */}
        <Circle cx={start[0]} cy={start[1]} r={6} fill={colors.white} />
        <Circle cx={end[0]} cy={end[1]} r={5} fill={ACTIVITY_TYPES[type].color} stroke={colors.white} strokeWidth={3} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  icon: { opacity: 0.3 },
});
