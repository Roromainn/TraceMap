import React from 'react';
import MapLibreGL from '@maplibre/maplibre-react-native';
import type { TrackPoint } from '../../utils/activity';

const MAPTILER_TOKEN = process.env.EXPO_PUBLIC_MAPTILER_TOKEN;
const MAP_STYLE_URL = `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${MAPTILER_TOKEN}`;

/** Marge autour de la trace, en degrés. */
const MARGIN = 0.005;

type Position = Pick<TrackPoint, 'lat' | 'lng' | 'altitude_m'>;

function boundsOf(points: Position[]) {
  const lngs = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  return {
    ne: [Math.max(...lngs) + MARGIN, Math.max(...lats) + MARGIN],
    sw: [Math.min(...lngs) - MARGIN, Math.min(...lats) - MARGIN],
  };
}

/** Carte cadrée sur une trace d'au moins un point ; la ligne apparaît dès deux points. */
export function TerrainMap({ points }: { points: Position[] }) {
  return (
    <MapLibreGL.MapView style={{ flex: 1 }} mapStyle={MAP_STYLE_URL}>
      <MapLibreGL.Camera
        bounds={{
          ...boundsOf(points),
          paddingTop: 80,
          paddingBottom: 80,
          paddingLeft: 40,
          paddingRight: 40,
        }}
        animationMode="flyTo"
        animationDuration={900}
      />
      {points.length >= 2 && (
        <MapLibreGL.ShapeSource
          id="trace-source"
          shape={{
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: points.map((p) => [p.lng, p.lat, p.altitude_m]),
            },
            properties: {},
          }}
        >
          <MapLibreGL.LineLayer
            id="trace-layer"
            style={{ lineColor: '#F97316', lineWidth: 4, lineCap: 'round', lineJoin: 'round' }}
          />
        </MapLibreGL.ShapeSource>
      )}
    </MapLibreGL.MapView>
  );
}
