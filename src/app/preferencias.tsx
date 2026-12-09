import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SettingsGroup, SettingsRow } from '@/components/settings-row';
import { Brand } from '@/constants/theme';
import { useParkingSearch } from '@/hooks/use-parking-search';
import { getDefaultRadius, setDefaultRadius } from '@/lib/onboarding';
import { RADIUS_OPTIONS } from '@/lib/parking-api';

// Perfil > Preferências. A distância padrão vale para a próxima abertura da busca e para "Limpar filtros".
export default function PreferencesScreen() {
  const [radius, setRadius] = useState(getDefaultRadius);
  const { filters, setFilters } = useParkingSearch();

  const choose = (meters: number) => {
    // Se a busca ainda está na distância padrão antiga, acompanha a nova (não vira "filtro ativo").
    if (filters.radius === radius) setFilters({ ...filters, radius: meters });
    setRadius(meters);
    setDefaultRadius(meters);
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.section}>Idioma</Text>
      {/* ponytail: só pt-BR por enquanto; vira seletor quando houver tradução. */}
      <SettingsGroup>
        <SettingsRow
          first
          icon={{ ios: 'globe', android: 'language', web: 'language' }}
          title="Português (Brasil)"
          subtitle="Único idioma disponível no momento"
        />
      </SettingsGroup>

      <Text style={styles.section}>Distância padrão da busca</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {RADIUS_OPTIONS.map((opt) => {
          const selected = radius === opt.meters;
          return (
            <Pressable
              key={opt.meters}
              onPress={() => choose(opt.meters)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.chipSelected]}>
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>Usada ao abrir o app e ao limpar os filtros da busca.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  content: { padding: 20, gap: 12 },
  section: {
    fontSize: 13,
    fontWeight: '800',
    color: Brand.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 8,
    marginLeft: 4,
  },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: Brand.primary, borderColor: Brand.primary },
  chipText: { fontSize: 15, fontWeight: '700', color: Brand.text },
  chipTextSelected: { color: Brand.white },
  hint: { fontSize: 13, color: Brand.textMuted, marginLeft: 4 },
});
