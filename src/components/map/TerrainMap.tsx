import React, { useMemo } from 'react';
import MapLibreGL from '@maplibre/maplibre-react-native';
import { boundsOf, MAP_STYLE_URL } from './mapStyle';
import type { TrackPoint } from '../../utils/activity';

type Position = Pick<TrackPoint, 'lat' | 'lng' | 'altitude_m'>;

interface TerrainMapProps {
  points: Position[];
  /** Position mise en évidence, par exemple celle du replay. */
  marker?: Position;
  /** Vue inclinée. */
  tilted?: boolean;
}

/** Carte cadrée sur une trace d'au moins un point ; la ligne apparaît dès deux points. */
export function TerrainMap({ points, marker, tilted = false }: TerrainMapProps) {
  // Mémorisé : un cadrage recalculé à chaque rendu relancerait l'animation de la caméra.
  const bounds = useMemo(() => boundsOf(points.map((p) => [p.lng, p.lat])), [points]);

  return (
    <MapLibreGL.MapView style={{ flex: 1 }} mapStyle={MAP_STYLE_URL}>
      <MapLibreGL.Camera bounds={bounds} pitch={tilted ? 60 : 0} animationMode="flyTo" animationDuration={900} />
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
      {marker && (
        <MapLibreGL.ShapeSource
          id="marker-source"
          shape={{ type: 'Feature', geometry: { type: 'Point', coordinates: [marker.lng, marker.lat] }, properties: {} }}
        >
          <MapLibreGL.CircleLayer
            id="marker-layer"
            style={{ circleRadius: 8, circleColor: '#1F2937', circleStrokeColor: '#FFFFFF', circleStrokeWidth: 3 }}
          />
        </MapLibreGL.ShapeSource>
      )}
    </MapLibreGL.MapView>
  );
}
