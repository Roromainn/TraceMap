import { render } from '@testing-library/react-native';
import { RoutePreview } from '../components/activity/RoutePreview';
import { fitTrace, LngLat } from '../utils/track';

describe('fitTrace', () => {
  it('centres the route, keeps its proportions and puts north up', () => {
    // Un segment plein nord : centré en largeur, le départ (au sud) en bas.
    expect(fitTrace([[2, 0], [2, 1]], 320, 192, 40)).toEqual([[160, 152], [160, 40]]);
    // Un segment plein est : limité par la largeur.
    expect(fitTrace([[0, 0], [1, 0]], 320, 192, 40)).toEqual([[40, 96], [280, 96]]);
  });

  it('draws nothing without movement', () => {
    expect(fitTrace([], 320, 192, 40)).toBeNull();
    expect(fitTrace([[2, 45]], 320, 192, 40)).toBeNull();
    expect(fitTrace([[2, 45], [2, 45]], 320, 192, 40)).toBeNull();
  });
});

describe('RoutePreview', () => {
  const trace: LngLat[] = [[2.35, 48.85], [2.36, 48.86], [2.37, 48.855]];

  it('draws the route when there is one', () => {
    expect(render(<RoutePreview trace={trace} type="run" />).getByTestId('route-preview')).toBeTruthy();
  });

  it('falls back to the sport icon without a route', () => {
    expect(render(<RoutePreview trace={[]} type="run" />).queryByTestId('route-preview')).toBeNull();
  });
});
