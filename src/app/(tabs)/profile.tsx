import React, { useReducer, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore, SpeedUnit } from '../../stores/settingsStore';
import { useMapStore } from '../../stores/mapStore';
import { colors } from '../../utils/colors';

// Types
type ProfileState = {
  showUnitSelector: boolean;
  activeTab: 'stats' | 'routes' | 'settings';
};

type ProfileAction =
  | { type: 'TOGGLE_UNIT_SELECTOR' }
  | { type: 'SET_ACTIVE_TAB'; payload: 'stats' | 'routes' | 'settings' }
  | { type: 'RESET' };

// Reducer
const profileReducer = (state: ProfileState, action: ProfileAction): ProfileState => {
  switch (action.type) {
    case 'TOGGLE_UNIT_SELECTOR':
      return { ...state, showUnitSelector: !state.showUnitSelector };
    case 'SET_ACTIVE_TAB':
      return { ...state, activeTab: action.payload };
    case 'RESET':
      return { showUnitSelector: false, activeTab: 'stats' };
    default:
      return state;
  }
};

const initialState: ProfileState = {
  showUnitSelector: false,
  activeTab: 'stats',
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useSessionStore();
  const { speedUnit, setSpeedUnit } = useSettingsStore();
  const { getMonthlyDistance } = useMapStore();
  const [state, dispatch] = useReducer(profileReducer, initialState);

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Se déconnecter',
          style: 'destructive',
          onPress: async () => {
            dispatch({ type: 'RESET' });
            await signOut();
            router.replace('/(auth)/sign-in');
          },
        },
      ]
    );
  };

  // Calculate monthly distance
  const monthlyDistance = getMonthlyDistance();
  const now = new Date();

  const SPEED_UNITS: { value: SpeedUnit; label: string }[] = [
    { value: 'min_km', label: 'min/km' },
    { value: 'km_h', label: 'km/h' },
    { value: 'min_mile', label: 'min/mile' },
    { value: 'mph', label: 'mph' },
  ];

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>KINETIC</Text>
      </View>

      {/* Profile Hero */}
      <View style={styles.profileHero}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.email?.charAt(0).toUpperCase() || 'U'}
            </Text>
          </View>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.name} accessibilityRole="header">{user?.email?.split('@')[0].toUpperCase() || 'ATHLETE'}</Text>
        </View>
      </View>

      {/* Monthly Goal */}
      <View style={styles.goalCard}>
        <View style={styles.goalHeader}>
          <View>
            <Text style={styles.goalTitle}>Monthly Distance</Text>
            <Text style={styles.goalSubtitle}>{now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
          </View>
          <View style={styles.goalValue}>
            <Text style={styles.goalNumber}>{monthlyDistance.toFixed(1)}</Text>
            <Text style={styles.goalUnit}>KM</Text>
          </View>
        </View>
      </View>

      {/* Settings */}
      <View style={styles.settingsSection}>
        <Text style={styles.sectionTitle}>APP SETTINGS</Text>
        <View style={styles.settingsList}>
          <TouchableOpacity 
            style={styles.settingItem} 
            onPress={() => dispatch({ type: 'TOGGLE_UNIT_SELECTOR' })}
            accessibilityRole="button"
          >
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.surfaceContainerLowest }]}>
                <MaterialIcons name="speed" size={20} color={colors.onSurfaceVariant} />
              </View>
              <View>
                <Text style={styles.settingLabel}>Display Preferences</Text>
                <Text style={styles.settingValue}>Speed: {SPEED_UNITS.find(u => u.value === speedUnit)?.label}</Text>
              </View>
            </View>
            <MaterialIcons 
              name={state.showUnitSelector ? 'expand-less' : 'expand-more'} 
              size={24} 
              color={colors.outline} 
            />
          </TouchableOpacity>

          {/* Unit Selector */}
          {state.showUnitSelector && (
            <View style={styles.unitSelector}>
              {SPEED_UNITS.map((unit) => (
                <TouchableOpacity
                  key={unit.value}
                  style={[
                    styles.unitOption,
                    speedUnit === unit.value && styles.unitOptionSelected,
                  ]}
                  onPress={() => setSpeedUnit(unit.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: speedUnit === unit.value }}
                >
                  <Text style={[
                    styles.unitOptionText,
                    speedUnit === unit.value && styles.unitOptionTextSelected,
                  ]}>
                    {unit.label}
                  </Text>
                  {speedUnit === unit.value && (
                    <MaterialIcons name="check" size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={styles.settingDivider} />

          <TouchableOpacity style={styles.settingItem} onPress={handleLogout} accessibilityRole="button">
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.errorContainer }]}>
                <MaterialIcons name="logout" size={20} color={colors.error} />
              </View>
              <Text style={[styles.settingLabel, { color: colors.error }]}>Log Out</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text style={styles.footerText}>KEEP MOVING.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  logo: {
    fontSize: 24,
    fontFamily: 'Lexend',
    fontWeight: '900',
    fontStyle: 'italic',
    color: colors.primary,
    letterSpacing: -1,
  },
  profileHero: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 24,
    gap: 24,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: colors.surfaceContainerLowest,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
  avatarText: {
    fontSize: 40,
    fontFamily: 'Lexend',
    fontWeight: '900',
    color: colors.onPrimaryContainer,
  },
  profileInfo: {
    flex: 1,
    paddingBottom: 8,
  },
  name: {
    fontSize: 32,
    fontFamily: 'Lexend',
    fontWeight: '900',
    color: colors.onSurface,
    letterSpacing: -1,
    lineHeight: 36,
  },
  goalCard: {
    marginHorizontal: 24,
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.03,
    shadowRadius: 24,
    elevation: 2,
    borderBottomWidth: 4,
    borderBottomColor: colors.primary,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  goalTitle: {
    fontSize: 15,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurface,
  },
  goalSubtitle: {
    fontSize: 11,
    fontFamily: 'Lexend',
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 4,
  },
  goalValue: {
    alignItems: 'flex-end',
  },
  goalNumber: {
    fontSize: 28,
    fontFamily: 'Lexend',
    fontWeight: '900',
    color: colors.primary,
  },
  goalUnit: {
    fontSize: 11,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
  },
  settingsSection: {
    marginTop: 32,
    paddingHorizontal: 24,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'Lexend',
    fontWeight: '800',
    color: colors.onSurface,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 16,
    marginLeft: 8,
  },
  settingsList: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: 24,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: 15,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurface,
  },
  settingValue: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '500',
    color: colors.onSurfaceVariant,
    marginTop: 2,
  },
  unitSelector: {
    backgroundColor: colors.surfaceContainer,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  unitOption: {
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginVertical: 2,
  },
  unitOptionSelected: {
    backgroundColor: colors.primaryContainer,
  },
  unitOptionText: {
    fontSize: 14,
    fontFamily: 'Lexend',
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  unitOptionTextSelected: {
    color: colors.onPrimaryContainer,
  },
  settingDivider: {
    height: 1,
    backgroundColor: colors.outlineVariant,
    marginHorizontal: 16,
    opacity: 0.1,
  },
  version: {
    fontSize: 12,
    fontFamily: 'Lexend',
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingRight: 8,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  footerText: {
    fontSize: 32,
    fontFamily: 'Lexend',
    fontWeight: '900',
    fontStyle: 'italic',
    color: colors.surfaceContainerHighest,
    letterSpacing: -1,
    opacity: 0.4,
  },
});
