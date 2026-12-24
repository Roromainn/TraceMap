import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../utils/colors';
import { useMapStore } from '../../stores/mapStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useI18n } from '../../i18n';

function KINETICTabBar({ state, descriptors, navigation }: any) {
  // La barre de navigation du téléphone recouvre le bas de l'écran.
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: bottom + 8 }]}>
      {state.routes.map((route: any, index: number) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const color = isFocused ? colors.primary : colors.onSurfaceVariant;
        const icon = options.tabBarIcon;

        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tabItem}
            onPress={() => {
              navigation.navigate(route.name);
            }}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={options.title}
          >
            {icon && icon({ focused: isFocused, color, size: 24 })}
            <Text
              style={[
                styles.tabLabel,
                { color, fontWeight: isFocused ? '700' : '500' },
              ]}
            >
              {options.title}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { loadActivities } = useMapStore();
  const { t } = useI18n();

  const userId = useSessionStore((state) => state.user?.id);

  // Recharge à chaque changement d'utilisateur (connexion, déconnexion).
  useEffect(() => {
    loadActivities();
  }, [userId]);

  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <KINETICTabBar {...props} />}>
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.feed,
          tabBarIcon: ({ focused, color }: any) => (
            <MaterialIcons
              name="explore"
              size={24}
              color={color}
             
            />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: t.tabs.map,
          tabBarIcon: ({ color }: any) => <MaterialIcons name="map" size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="record"
        options={{
          title: t.tabs.record,
          tabBarIcon: ({ focused, color }: any) => (
            <MaterialIcons
              name="radio-button-unchecked"
              size={32}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t.tabs.stats,
          tabBarIcon: ({ color }: any) => <MaterialIcons name="bar-chart" size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ focused, color }: any) => (
            <MaterialIcons
              name="person"
              size={24}
              color={color}
             
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    paddingTop: 12,
    paddingHorizontal: 0,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 8,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 6,
  },
});
