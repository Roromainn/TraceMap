/** Remplace expo-router : navigation espionnée, onglets et piles rendus à plat. */
import React from 'react';
import { Text, View } from 'react-native';

export const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
export const route = { id: 'a1' as string | undefined, segments: [] as string[] };

export const useRouter = () => router;
export const useLocalSearchParams = () => ({ id: route.id });
export const useSegments = () => route.segments;
export const useRootNavigationState = () => ({ key: 'root' });
export const Link = ({ children }: { children: React.ReactNode }) => <Text>{children}</Text>;

export const Stack = Object.assign(({ children }: any) => <View testID="stack">{children}</View>, {
  Screen: (_props: any) => null,
});

export const tabNavigation = { navigate: jest.fn() };

export const Tabs = Object.assign(
  ({ children, tabBar }: any) => {
    const screens = React.Children.toArray(children) as any[];
    return tabBar({
      state: { index: 0, routes: screens.map((s) => ({ key: s.props.name, name: s.props.name })) },
      descriptors: Object.fromEntries(screens.map((s) => [s.props.name, { options: s.props.options }])),
      navigation: tabNavigation,
    });
  },
  { Screen: (_props: any) => null }
);
