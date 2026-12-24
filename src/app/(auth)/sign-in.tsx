import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AuthForm } from '../../components/auth/AuthForm';
import { useSessionStore } from '../../stores/sessionStore';
import { colors } from '../../utils/colors';
import { Link } from 'expo-router';
import { useI18n } from '../../i18n';

export default function SignInScreen() {
  const { t } = useI18n();
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">{t.auth.welcome}</Text>
      
      <AuthForm
        submitLabel={t.auth.signIn}
        errorTitle={t.auth.signInError}
        onSubmit={useSessionStore((state) => state.signIn)}
      />
      
      <View style={styles.footer}>
        <Text>{t.auth.noAccount}</Text>
        <Link href="/(auth)/sign-up" style={styles.link}>
          {t.auth.signUpLink}
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: colors.offWhite,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 32,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  link: {
    paddingVertical: 14,
    color: colors.primary,
    fontWeight: '600',
  },
});
