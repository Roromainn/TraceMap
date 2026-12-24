import React, { useState } from 'react';
import { View, TextInput, StyleSheet, Alert, TouchableOpacity, Text } from 'react-native';
import { colors } from '../../utils/colors';
import { errorMessage } from '../../utils/errors';
import { useI18n } from '../../i18n';

interface AuthFormProps {
  submitLabel: string;
  errorTitle: string;
  passwordPlaceholder?: string;
  onSubmit: (email: string, password: string) => Promise<void>;
}

export function AuthForm({ submitLabel, errorTitle, passwordPlaceholder, onSubmit }: AuthFormProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async () => {
    try {
      await onSubmit(email, password);
    } catch (error) {
      Alert.alert(errorTitle, errorMessage(error));
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder={t.auth.email}
        accessibilityLabel={t.auth.email}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput
        style={styles.input}
        placeholder={passwordPlaceholder ?? t.auth.password}
        accessibilityLabel={t.auth.password}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <TouchableOpacity style={styles.button} onPress={handleSubmit} accessibilityRole="button">
        <Text style={styles.buttonText}>{submitLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: colors.white,
  },
  button: {
    minHeight: 48,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});
