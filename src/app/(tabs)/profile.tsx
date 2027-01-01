import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useMapStore } from '../../stores/mapStore';
import { useRecordingStore } from '../../stores/recordingStore';
import { useToast } from '../../contexts/ToastContext';
import { colors } from '../../utils/colors';
import { distanceUnit, SPEED_UNITS, toDistance } from '../../utils/units';
import { LANGUAGE_NAMES, LanguageChoice, useI18n } from '../../i18n';

const LANGUAGE_CHOICES: LanguageChoice[] = ['auto', 'en', 'fr'];

export default function ProfileScreen() {
  const { user, signOut } = useSessionStore();
  const { speedUnit, setSpeedUnit, language, setLanguage } = useSettingsStore();
  const { t, locale } = useI18n();
  const [showLanguages, setShowLanguages] = useState(false);
  const { getMonthlyDistance } = useMapStore();
  const { status: recordingStatus, cancelRecording } = useRecordingStore();
  const { showError } = useToast();
  const [showUnitSelector, setShowUnitSelector] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      t.profile.logOutTitle,
      recordingStatus === 'idle' ? t.profile.logOutText : t.profile.logOutRecording,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.profile.logOut,
          style: 'destructive',
          onPress: async () => {
            setShowUnitSelector(false);
            // La redirection est faite par le garde d'authentification (app/_layout).
            try {
              await signOut();
              cancelRecording();
            } catch {
              showError(t.profile.logOutFailed);
            }
          },
        },
      ]
    );
  };

  const languageName = (choice: LanguageChoice) =>
    choice === 'auto' ? t.profile.automatic : LANGUAGE_NAMES[choice];

  // Calculate monthly distance
  const monthlyDistance = getMonthlyDistance();
  const now = new Date();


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
          <Text style={styles.name} accessibilityRole="header">{user?.email?.split('@')[0].toUpperCase() || t.profile.athlete}</Text>
        </View>
      </View>

      {/* Monthly Goal */}
      <View style={styles.goalCard}>
        <View style={styles.goalHeader}>
          <View>
            <Text style={styles.goalTitle}>{t.profile.monthly}</Text>
            <Text style={styles.goalSubtitle}>{now.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</Text>
          </View>
          <View style={styles.goalValue}>
            <Text style={styles.goalNumber}>{toDistance(monthlyDistance * 1000, speedUnit).toFixed(1)}</Text>
            <Text style={styles.goalUnit}>{distanceUnit(speedUnit).toUpperCase()}</Text>
          </View>
        </View>
      </View>

      {/* Settings */}
      <View style={styles.settingsSection}>
        <Text style={styles.sectionTitle}>{t.profile.settings}</Text>
        <View style={styles.settingsList}>
          <TouchableOpacity 
            style={styles.settingItem} 
            onPress={() => setShowUnitSelector(!showUnitSelector)}
            accessibilityRole="button"
          >
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.surfaceContainerLowest }]}>
                <MaterialIcons name="speed" size={20} color={colors.onSurfaceVariant} />
              </View>
              <View>
                <Text style={styles.settingLabel}>{t.profile.display}</Text>
                <Text style={styles.settingValue}>{t.profile.speed(SPEED_UNITS[speedUnit].long)}</Text>
              </View>
            </View>
            <MaterialIcons 
              name={showUnitSelector ? 'expand-less' : 'expand-more'} 
              size={24} 
              color={colors.outline} 
            />
          </TouchableOpacity>

          {/* Unit Selector */}
          {showUnitSelector && (
            <View style={styles.unitSelector}>
              {(Object.keys(SPEED_UNITS) as (keyof typeof SPEED_UNITS)[]).map((unit) => (
                <TouchableOpacity
                  key={unit}
                  style={[
                    styles.unitOption,
                    speedUnit === unit && styles.unitOptionSelected,
                  ]}
                  onPress={() => setSpeedUnit(unit)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: speedUnit === unit }}
                >
                  <Text style={[
                    styles.unitOptionText,
                    speedUnit === unit && styles.unitOptionTextSelected,
                  ]}>
                    {SPEED_UNITS[unit].long}
                  </Text>
                  {speedUnit === unit && (
                    <MaterialIcons name="check" size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={styles.settingDivider} />

          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => setShowLanguages(!showLanguages)}
            accessibilityRole="button"
          >
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.surfaceContainerLowest }]}>
                <MaterialIcons name="language" size={20} color={colors.onSurfaceVariant} />
              </View>
              <View>
                <Text style={styles.settingLabel}>{t.profile.language}</Text>
                <Text style={styles.settingValue}>{languageName(language)}</Text>
              </View>
            </View>
            <MaterialIcons name={showLanguages ? 'expand-less' : 'expand-more'} size={24} color={colors.outline} />
          </TouchableOpacity>

          {showLanguages && (
            <View style={styles.unitSelector}>
              {LANGUAGE_CHOICES.map((choice) => (
                <TouchableOpacity
                  key={choice}
                  style={[styles.unitOption, language === choice && styles.unitOptionSelected]}
                  onPress={() => setLanguage(choice)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: language === choice }}
                >
                  <Text style={[styles.unitOptionText, language === choice && styles.unitOptionTextSelected]}>
                    {languageName(choice)}
                  </Text>
                  {language === choice && <MaterialIcons name="check" size={20} color={colors.primary} />}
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
              <Text style={[styles.settingLabel, { color: colors.error }]}>{t.profile.logOut}</Text>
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
