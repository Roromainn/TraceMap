import React from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Link } from 'expo-router';
import { useSessionStore } from '../../stores/sessionStore';
import { colors } from '../../utils/colors';
import { AuthForm } from '../../components/auth/AuthForm';
import { useI18n } from '../../i18n';

export default function SignUpScreen() {
  const { signUp } = useSessionStore();
  const { t } = useI18n();

  const handleSignUp = async (email: string, password: string) => {
    const signedIn = await signUp(email, password);
    if (!signedIn) Alert.alert(t.auth.checkEmail, t.auth.confirmAddress);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">{t.auth.create}</Text>

      <AuthForm
        submitLabel={t.auth.signUp}
        errorTitle={t.auth.signUpError}
        passwordPlaceholder={t.auth.newPassword}
        onSubmit={handleSignUp}
      />

      <View style={styles.footer}>
        <Text>{t.auth.haveAccount}</Text>
        <Link href="/(auth)/sign-in" style={styles.link}>
          {t.auth.signInLink}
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
