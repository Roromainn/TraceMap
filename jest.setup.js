/* eslint-env jest */
// Modules natifs et services distants remplacés pour tous les tests.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('./src/services/supabase', () => require('./src/__tests__/helpers/supabaseMock'));

jest.mock('@maplibre/maplibre-react-native', () => {
  const { View } = require('react-native');
  const React = require('react');
  const stub = (name) => (props) => React.createElement(View, { ...props, testID: name });
  return {
    __esModule: true,
    default: {
      MapView: stub('map-view'),
      Camera: stub('map-camera'),
      ShapeSource: stub('map-source'),
      LineLayer: stub('map-line'),
      CircleLayer: stub('map-circle'),
      HeatmapLayer: stub('map-heat'),
    },
  };
});

jest.mock('victory-native', () => {
  const React = require('react');
  const Pass = ({ children }) => React.createElement(React.Fragment, null, children);
  // Les graphiques ne sont pas dessinés, mais leurs formateurs sont appelés.
  const Axis = ({ tickFormat }) => {
    if (typeof tickFormat === 'function') tickFormat(1);
    return null;
  };
  return { VictoryChart: Pass, VictoryAxis: Axis, VictoryBar: () => null, VictoryLine: () => null, VictoryArea: () => null };
});

jest.mock('expo-file-system', () => ({ cacheDirectory: 'file:///cache/', writeAsStringAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn() }));

// Les journaux de l'application ne doivent pas noyer le résultat des tests.
jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'error').mockImplementation(() => {});
