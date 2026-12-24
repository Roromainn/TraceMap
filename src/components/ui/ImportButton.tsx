import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { colors } from '../../utils/colors';
import { useI18n } from '../../i18n';

interface ImportButtonProps {
  onFileSelected: (content: string, fileName: string, error?: string) => void;
  style?: StyleProp<ViewStyle>;
}

export function ImportButton({ onFileSelected, style }: ImportButtonProps) {
  const [isImporting, setIsImporting] = useState(false);
  const { t } = useI18n();

  const handleImport = async () => {
    setIsImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        // '*/*' nécessaire sur Android — le type GPX n'est pas reconnu par le système
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const file = result.assets[0];

      // Vérification de l'extension .gpx
      if (!file.name.toLowerCase().endsWith('.gpx')) {
        onFileSelected('', file.name, t.import.wrongType);
        return;
      }

      // Check file size (50MB limit)
      if (file.size && file.size > 50 * 1024 * 1024) {
        onFileSelected('', file.name, t.import.tooBig);
        return;
      }

      // Read file content
      const content = await new File(file.uri).text();

      onFileSelected(content, file.name);
    } catch (error) {
      console.error('Error importing GPX:', error);
      onFileSelected('', '', t.import.failed);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.button, style]}
      onPress={handleImport}
      disabled={isImporting}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={t.import.label}
      accessibilityState={{ disabled: isImporting, busy: isImporting }}
    >
      {isImporting ? (
        <ActivityIndicator color={colors.white} size="small" />
      ) : (
        <>
          <Ionicons name="download-outline" size={20} color={colors.white} style={styles.icon} />
          <Text style={styles.text}>{t.import.button}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 30,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    marginRight: 4,
  },
  text: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
});
