import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AuthForm } from '../../components/auth/AuthForm';
import { useSessionStore } from '../../stores/sessionStore';
import { colors } from '../../utils/colors';
import { Link } from 'expo-router';

export default function SignInScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">Welcome to TraceMap</Text>
      
      <AuthForm
        submitLabel="Sign In"
        errorTitle="Sign In Error"
        onSubmit={useSessionStore((state) => state.signIn)}
      />
      
      <View style={styles.footer}>
        <Text>Don't have an account? </Text>
        <Link href="/(auth)/sign-up" style={styles.link}>
          Sign up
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
