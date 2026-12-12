import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SignInForm } from '../../components/auth/SignInForm';
import { colors } from '../../utils/colors';
import { Link } from 'expo-router';

export default function SignInScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">Welcome to TraceMap</Text>
      
      <SignInForm />
      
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
