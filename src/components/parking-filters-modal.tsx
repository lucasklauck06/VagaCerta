import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Brand } from '@/constants/theme';
import {
  DEFAULT_PARKING_FILTERS,
  type ParkingFilters,
  type ParkingSort,
  type ParkingStatus,
} from '@/lib/parking-api';

type ParkingFiltersModalProps = {
  visible: boolean;
  initialFilters: ParkingFilters;
  onApply: (next: ParkingFilters) => void;
  onClose: () => void;
};

const DISTANCE_OPTIONS: { label: string; meters: number }[] = [
  { label: '500 m', meters: 500 },
  { label: '1 km', meters: 1000 },
  { label: '2 km', meters: 2000 },
  { label: '5 km', meters: 5000 },
];

const QUICK_PRICES = [15, 20, 25];

const STATUS_OPTIONS: { label: string; value: ParkingStatus }[] = [
  { label: 'Disponível', value: 'disponivel' },
  { label: 'Poucas vagas', value: 'poucas_vagas' },
];

const SORT_OPTIONS: { label: string; value: ParkingSort }[] = [
  { label: 'Menor distância', value: 'distance' },
  { label: 'Menor preço', value: 'price' },
];

function formatPriceInput(value: number | null): string {
  if (value === null) return '';
  return String(value).replace('.', ',');
}

function parsePriceInput(raw: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, value: null };
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return { ok: false };
  return { ok: true, value: Math.round(num * 100) / 100 };
}

export function ParkingFiltersModal({
  visible,
  initialFilters,
  onApply,
  onClose,
}: ParkingFiltersModalProps) {
  const [radius, setRadius] = useState<number>(initialFilters.radius);
  const [priceText, setPriceText] = useState<string>(() => formatPriceInput(initialFilters.maxPrice));
  const [priceError, setPriceError] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<ParkingStatus[]>(initialFilters.statuses);
  const [openNow, setOpenNow] = useState<boolean>(initialFilters.openNow);
  const [sort, setSort] = useState<ParkingSort>(initialFilters.sort);

  const toggleStatus = (status: ParkingStatus) => {
    setStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status],
    );
  };

  const handleApply = () => {
    const parsed = parsePriceInput(priceText);
    if (!parsed.ok) {
      setPriceError('Informe um valor válido (ex.: 15 ou 15,50).');
      return;
    }
    setPriceError(null);
    onApply({
      radius,
      maxPrice: parsed.value,
      statuses,
      openNow,
      sort,
    });
    onClose();
  };

  const handleClear = () => {
    setRadius(DEFAULT_PARKING_FILTERS.radius);
    setPriceText('');
    setPriceError(null);
    setStatuses([]);
    setOpenNow(false);
    setSort('distance');
    onApply(DEFAULT_PARKING_FILTERS);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar filtros"
        />

        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Filtros de busca</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Fechar">
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={18}
                tintColor={Brand.textSecondary}
              />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Distância */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Distância máxima</Text>
              <View style={styles.chipRow}>
                {DISTANCE_OPTIONS.map((opt) => {
                  const selected = radius === opt.meters;
                  return (
                    <Pressable
                      key={opt.meters}
                      onPress={() => setRadius(opt.meters)}
                      style={[styles.chip, selected && styles.chipSelected]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Raio de até ${opt.label}`}>
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Preço máximo */}
            <View style={styles.section}>
              <Input
                label="Preço máximo por hora (R$)"
                placeholder="Sem limite (ex.: 18,00)"
                value={priceText}
                onChangeText={(t) => {
                  setPriceText(t);
                  if (priceError) setPriceError(null);
                }}
                keyboardType="decimal-pad"
              />
              {priceError && <Text style={styles.errorText}>{priceError}</Text>}
              <View style={styles.chipRow}>
                {QUICK_PRICES.map((val) => {
                  const selected = priceText.trim() === String(val);
                  return (
                    <Pressable
                      key={val}
                      onPress={() => {
                        setPriceText(selected ? '' : String(val));
                        setPriceError(null);
                      }}
                      style={[styles.quickChip, selected && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Preço até ${val} reais por hora`}>
                      <Text style={[styles.quickChipText, selected && styles.chipTextSelected]}>
                        Até R$ {val}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Disponibilidade */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Disponibilidade</Text>
              <View style={styles.checkboxGroup}>
                {STATUS_OPTIONS.map((opt) => (
                  <Checkbox
                    key={opt.value}
                    label={opt.label}
                    checked={statuses.includes(opt.value)}
                    onChange={() => toggleStatus(opt.value)}
                  />
                ))}
              </View>
            </View>

            {/* Aberto agora */}
            <View style={styles.switchCard}>
              <View style={styles.switchTextBox}>
                <Text style={styles.sectionTitle}>Aberto agora</Text>
                <Text style={styles.switchSubtitle}>
                  Mostrar apenas estacionamentos em funcionamento neste horário
                </Text>
              </View>
              <Switch
                value={openNow}
                onValueChange={setOpenNow}
                trackColor={{ true: Brand.primary, false: Brand.border }}
                thumbColor={Brand.white}
                accessibilityLabel="Mostrar apenas estacionamentos abertos agora"
              />
            </View>

            {/* Ordenação */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Ordenar resultados por</Text>
              <View style={styles.chipRow}>
                {SORT_OPTIONS.map((opt) => {
                  const selected = sort === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setSort(opt.value)}
                      style={[styles.chip, styles.chipFlex, selected && styles.chipSelected]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}>
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              title="Limpar filtros"
              variant="secondary"
              onPress={handleClear}
              style={styles.footerSecondary}
            />
            <Button
              title="Aplicar"
              onPress={handleApply}
              style={styles.footerPrimary}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: Brand.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Brand.border,
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Brand.text },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Brand.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingVertical: 12, gap: 20 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Brand.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipFlex: { flex: 1 },
  chipSelected: {
    backgroundColor: Brand.primary,
    borderColor: Brand.primary,
  },
  chipText: { fontSize: 14, fontWeight: '700', color: Brand.textSecondary },
  chipTextSelected: { color: Brand.white },
  quickChip: {
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipText: { fontSize: 13, fontWeight: '600', color: Brand.textSecondary },
  checkboxGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    paddingVertical: 2,
  },
  errorText: { fontSize: 13, fontWeight: '600', color: Brand.danger },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Brand.background,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  switchTextBox: { flex: 1, gap: 2 },
  switchSubtitle: { fontSize: 12, lineHeight: 17, color: Brand.textSecondary },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
  },
  footerSecondary: { flex: 1 },
  footerPrimary: { flex: 1 },
});
