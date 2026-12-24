import React, { useMemo } from 'react';
import { Camera, GeoJSONSource, Layer, Map as MapLibreMap } from '@maplibre/maplibre-react-native';
import { boundsOf, MAP_PADDING, MAP_STYLE_URL } from './mapStyle';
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

  // « texture » : la carte vit dans un défilement et dans une fenêtre aux coins arrondis.
  return (
    <MapLibreMap style={{ flex: 1 }} mapStyle={MAP_STYLE_URL} androidView="texture">
      <Camera bounds={bounds} padding={MAP_PADDING} pitch={tilted ? 60 : 0} easing="fly" duration={900} />
      {points.length >= 2 && (
        <GeoJSONSource
          id="trace-source"
          data={{
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: points.map((p) => [p.lng, p.lat, p.altitude_m]),
            },
            properties: {},
          }}
        >
          <Layer
            id="trace-layer"
            type="line"
            paint={{ 'line-color': '#F97316', 'line-width': 4 }}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          />
        </GeoJSONSource>
      )}
      {marker && (
        <GeoJSONSource
          id="marker-source"
          data={{ type: 'Feature', geometry: { type: 'Point', coordinates: [marker.lng, marker.lat] }, properties: {} }}
        >
          <Layer
            id="marker-layer"
            type="circle"
            paint={{ 'circle-radius': 8, 'circle-color': '#1F2937', 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 3 }}
          />
        </GeoJSONSource>
      )}
    </MapLibreMap>
  );
}
