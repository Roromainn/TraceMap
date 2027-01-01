import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useMapStore } from '../../stores/mapStore';
import { DatePreset, DATE_PRESETS, parseDate } from '../../utils/dateFilter';
import { colors } from '../../utils/colors';
import { useI18n } from '../../i18n';

/** Choix de la période affichée, partagé par le fil et la carte. */
export function DateFilterBar() {
  const { dateFilter, setDateFilter, customRange } = useMapStore();
  const { t } = useI18n();
  const [from, setFrom] = useState(dateFilter.from?.toLocaleDateString('fr-FR') ?? '');
  const [to, setTo] = useState(dateFilter.to?.toLocaleDateString('fr-FR') ?? '');

  // Le fil et la carte ont chacun leur barre : une date saisie sur l'une doit apparaître sur l'autre.
  // Une saisie incomplète (aucune date) est laissée telle quelle.
  useEffect(() => {
    // Un autre préréglage n'a pas de dates : la saisie reste pour le retour à « Dates ».
    if (dateFilter.preset !== 'custom') return;
    const follow = (date: Date | null | undefined) => (text: string) =>
      parseDate(text)?.getTime() === date?.getTime() ? text : date?.toLocaleDateString('fr-FR') ?? '';
    setFrom(follow(dateFilter.from));
    setTo(follow(dateFilter.to));
  }, [dateFilter.preset, dateFilter.from, dateFilter.to]);

  const choose = (preset: DatePreset) =>
    setDateFilter(preset === 'custom' ? { preset, ...customRange } : { preset });

  const field = (label: string, value: string, onChange: (text: string) => void) => (
    <TextInput
      style={[styles.input, value !== '' && !parseDate(value) && styles.inputInvalid]}
      value={value}
      onChangeText={onChange}
      placeholder={`${label} ${t.filter.placeholder}`}
      placeholderTextColor={colors.onSurfaceVariant}
      accessibilityLabel={t.filter.hint(label)}
      keyboardType="numbers-and-punctuation"
    />
  );

  return (
    <View>
      <View style={styles.row}>
        {DATE_PRESETS.map((preset) => {
          const selected = dateFilter.preset === preset;
          return (
            <TouchableOpacity
              key={preset}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => choose(preset)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t.filter[preset]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {dateFilter.preset === 'custom' && (
        <View style={styles.row}>
          {field(t.filter.from, from, (text) => {
            setFrom(text);
            setDateFilter({ preset: 'custom', from: parseDate(text), to: parseDate(to) });
          })}
          {field(t.filter.to, to, (text) => {
            setTo(text);
            setDateFilter({ preset: 'custom', from: parseDate(from), to: parseDate(text) });
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  chip: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.onSurface },
  chipTextSelected: { color: colors.onPrimary },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.white,
    color: colors.onSurface,
  },
  inputInvalid: { borderColor: colors.error },
});
