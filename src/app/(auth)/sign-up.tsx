import React from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Link } from 'expo-router';
import { useSessionStore } from '../../stores/sessionStore';
import { colors } from '../../utils/colors';
import { AuthForm } from '../../components/auth/AuthForm';

export default function SignUpScreen() {
  const { signUp } = useSessionStore();

  const handleSignUp = async (email: string, password: string) => {
    const signedIn = await signUp(email, password);
    if (!signedIn) Alert.alert('Check your email', 'Confirm your address, then sign in.');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">Create your account</Text>

      <AuthForm
        submitLabel="Sign Up"
        errorTitle="Sign Up Error"
        passwordPlaceholder="Password (6 characters minimum)"
        onSubmit={handleSignUp}
      />

      <View style={styles.footer}>
        <Text>Already have an account? </Text>
        <Link href="/(auth)/sign-in" style={styles.link}>
          Sign in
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
