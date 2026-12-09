import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Brand } from '@/constants/theme';
import { useVoiceSearch } from '@/hooks/use-voice-search';
import { searchAddressSuggestions, type GeocodeSuggestion } from '@/lib/parking-api';

const DEBOUNCE_MS = 500;
const MIN_CHARS = 3;

type AddressSearchBarProps = {
  activeDestination: GeocodeSuggestion | null;
  onSelectSuggestion: (suggestion: GeocodeSuggestion) => void;
  onClearDestination: () => void;
  activeFilterCount: number;
  onOpenFilters: () => void;
};

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'results'; items: GeocodeSuggestion[] }
  | { status: 'error' };

function splitLabel(fullLabel: string): { primary: string; secondary: string } {
  const parts = fullLabel
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return { primary: fullLabel, secondary: '' };
  return {
    primary: parts[0],
    secondary: parts.slice(1, 4).join(', '),
  };
}

const openSystemSettings = () =>
  Linking.openSettings().catch(() =>
    Alert.alert('Não foi possível abrir', 'Abra as configurações do sistema manualmente.'),
  );

export function AddressSearchBar({
  activeDestination,
  onSelectSuggestion,
  onClearDestination,
  activeFilterCount,
  onOpenFilters,
}: AddressSearchBarProps) {
  const [query, setQuery] = useState('');
  const [debouncedTarget, setDebouncedTarget] = useState<string | null>(null);
  const [immediateSeq, setImmediateSeq] = useState(0);
  const [searchState, setSearchState] = useState<SearchState>({ status: 'idle' });

  const handleChangeText = useCallback((text: string, immediate = false) => {
    setQuery(text);
    const trimmed = text.trim();
    if (trimmed.length < MIN_CHARS) {
      setDebouncedTarget(null);
      setSearchState({ status: 'idle' });
      return;
    }
    setSearchState({ status: 'loading' });
    setDebouncedTarget(trimmed);
    if (immediate) setImmediateSeq((n) => n + 1);
  }, []);

  const handleVoiceTranscript = useCallback(
    (text: string, isFinal: boolean) => {
      if (isFinal) {
        // Dispara exatamente o mesmo fluxo de busca por texto (Nominatim).
        handleChangeText(text, true);
      } else {
        // Texto parcial na barra enquanto a pessoa fala, sem consultar a cada sílaba.
        setQuery(text);
        setDebouncedTarget(null);
        setSearchState({ status: 'idle' });
      }
    },
    [handleChangeText],
  );

  const { listening, feedback, toggleListening, cancelListening, dismissFeedback } = useVoiceSearch({
    onTranscript: handleVoiceTranscript,
  });

  useEffect(() => {
    if (!debouncedTarget) return;
    const controller = new AbortController();
    const delay = immediateSeq > 0 ? 50 : DEBOUNCE_MS;

    const timer = setTimeout(() => {
      searchAddressSuggestions(debouncedTarget, controller.signal).then(
        (items) => {
          if (controller.signal.aborted) return;
          setSearchState({ status: 'results', items });
        },
        () => {
          if (controller.signal.aborted) return;
          setSearchState({ status: 'error' });
        },
      );
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [debouncedTarget, immediateSeq]);

  const handleClearInput = () => {
    if (listening) cancelListening();
    setQuery('');
    setDebouncedTarget(null);
    setSearchState({ status: 'idle' });
  };

  const handlePickSuggestion = (item: GeocodeSuggestion) => {
    const { primary } = splitLabel(item.label);
    setQuery(primary);
    setDebouncedTarget(null);
    setSearchState({ status: 'idle' });
    Keyboard.dismiss();
    onSelectSuggestion(item);
  };

  const handleClearDestinationChip = () => {
    setQuery('');
    setDebouncedTarget(null);
    setSearchState({ status: 'idle' });
    onClearDestination();
  };

  const showDropdown = searchState.status !== 'idle';
  const destinationShort = activeDestination ? splitLabel(activeDestination.label).primary : null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <View style={[styles.searchBox, listening && styles.searchBoxListening]}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            size={18}
            tintColor={listening ? Brand.primary : Brand.textSecondary}
          />
          <TextInput
            value={query}
            onChangeText={(t) => {
              if (feedback) dismissFeedback();
              handleChangeText(t, false);
            }}
            placeholder={listening ? 'Fale o endereço…' : 'Buscar endereço ou bairro…'}
            placeholderTextColor={listening ? Brand.primary : Brand.textMuted}
            style={styles.input}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Buscar endereço, bairro ou região"
          />
          {query.length > 0 && (
            <Pressable
              onPress={handleClearInput}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Limpar campo de busca">
              <SymbolView
                name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                size={18}
                tintColor={Brand.textMuted}
              />
            </Pressable>
          )}
          <Pressable
            onPress={toggleListening}
            hitSlop={8}
            style={[styles.micBtn, listening && styles.micBtnActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: listening }}
            accessibilityLabel={
              listening ? 'Parar pesquisa por voz' : 'Pesquisar endereço por voz'
            }>
            <SymbolView
              name={
                listening
                  ? { ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }
                  : { ios: 'mic', android: 'mic', web: 'mic' }
              }
              size={18}
              tintColor={listening ? Brand.white : Brand.primary}
            />
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            if (listening) cancelListening();
            Keyboard.dismiss();
            onOpenFilters();
          }}
          style={({ pressed }) => [
            styles.filterBtn,
            activeFilterCount > 0 && styles.filterBtnActive,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            activeFilterCount > 0
              ? `Filtros de busca, ${activeFilterCount} ativos`
              : 'Abrir filtros de busca'
          }>
          <SymbolView
            name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }}
            size={20}
            tintColor={activeFilterCount > 0 ? Brand.white : Brand.text}
          />
          {activeFilterCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {listening && (
        <View style={styles.listeningBanner} accessibilityLiveRegion="polite">
          <View style={styles.listeningDot} />
          <Text style={styles.listeningText}>Ouvindo… Fale o endereço</Text>
          <Pressable
            onPress={cancelListening}
            hitSlop={8}
            style={styles.cancelVoiceBtn}
            accessibilityRole="button"
            accessibilityLabel="Cancelar pesquisa por voz">
            <Text style={styles.cancelVoiceText}>Cancelar</Text>
          </Pressable>
        </View>
      )}

      {!listening && feedback && (
        <View style={styles.feedbackBanner} accessibilityLiveRegion="polite">
          <Text style={styles.feedbackText}>{feedback.message}</Text>
          <View style={styles.feedbackActions}>
            {feedback.showSettingsAction && (
              <Pressable
                onPress={openSystemSettings}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Abrir configurações do sistema">
                <Text style={styles.feedbackLink}>Configurações</Text>
              </Pressable>
            )}
            <Pressable
              onPress={dismissFeedback}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Fechar aviso">
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={14}
                tintColor={Brand.textSecondary}
              />
            </Pressable>
          </View>
        </View>
      )}

      {activeDestination && destinationShort && (
        <View style={styles.destChip}>
          <SymbolView
            name={{ ios: 'mappin.and.ellipse', android: 'place', web: 'place' }}
            size={15}
            tintColor={Brand.primary}
          />
          <Text style={styles.destChipText} numberOfLines={1}>
            Perto de: <Text style={styles.destChipBold}>{destinationShort}</Text>
          </Text>
          <Pressable
            onPress={handleClearDestinationChip}
            hitSlop={10}
            style={styles.destChipClose}
            accessibilityRole="button"
            accessibilityLabel="Remover destino e voltar para localização atual">
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={14}
              tintColor={Brand.primary}
            />
          </Pressable>
        </View>
      )}

      {showDropdown && (
        <View style={styles.dropdown}>
          {searchState.status === 'loading' ? (
            <View style={styles.stateRow}>
              <ActivityIndicator size="small" color={Brand.primary} />
              <Text style={styles.stateText}>Buscando endereços…</Text>
            </View>
          ) : searchState.status === 'error' ? (
            <View style={styles.stateRow}>
              <Text style={styles.stateText}>
                Não foi possível buscar endereços agora. Tente novamente.
              </Text>
            </View>
          ) : searchState.items.length === 0 ? (
            <View style={styles.stateRow}>
              <Text style={styles.stateText}>Nenhum endereço encontrado.</Text>
            </View>
          ) : (
            searchState.items.map((item, idx) => {
              const { primary, secondary } = splitLabel(item.label);
              return (
                <Pressable
                  key={`${item.lat}:${item.lng}:${idx}`}
                  onPress={() => handlePickSuggestion(item)}
                  style={({ pressed }) => [
                    styles.suggestion,
                    idx > 0 && styles.suggestionBorder,
                    pressed && styles.suggestionPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Buscar estacionamentos perto de ${item.label}`}>
                  <View style={styles.pinCircle}>
                    <SymbolView
                      name={{ ios: 'mappin.and.ellipse', android: 'place', web: 'place' }}
                      size={16}
                      tintColor={Brand.primary}
                    />
                  </View>
                  <View style={styles.suggestionBody}>
                    <Text style={styles.suggestionPrimary} numberOfLines={1}>
                      {primary}
                    </Text>
                    {secondary.length > 0 && (
                      <Text style={styles.suggestionSecondary} numberOfLines={1}>
                        {secondary}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginTop: 10, gap: 8, zIndex: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchBox: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: Brand.white,
    borderWidth: 1,
    borderColor: Brand.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
    gap: 6,
  },
  searchBoxListening: {
    borderColor: Brand.primary,
    backgroundColor: '#F8FBFF',
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: Brand.text,
  },
  iconBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: {
    backgroundColor: Brand.danger,
  },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: Brand.white,
    borderWidth: 1,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: Brand.primary,
    borderColor: Brand.primary,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: Brand.danger,
    borderWidth: 2,
    borderColor: Brand.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: Brand.white },
  listeningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Brand.primaryLight,
    borderWidth: 1,
    borderColor: '#CFE0FC',
  },
  listeningDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Brand.danger,
  },
  listeningText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Brand.primary,
  },
  cancelVoiceBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Brand.white,
  },
  cancelVoiceText: {
    fontSize: 12,
    fontWeight: '800',
    color: Brand.danger,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Brand.warningLight,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: '#92400E',
  },
  feedbackActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  feedbackLink: {
    fontSize: 12,
    fontWeight: '800',
    color: Brand.primary,
  },
  destChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: Brand.primaryLight,
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 8,
  },
  destChipText: { flexShrink: 1, fontSize: 13, color: Brand.primary },
  destChipBold: { fontWeight: '700' },
  destChipClose: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdown: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  stateText: { fontSize: 14, color: Brand.textSecondary, textAlign: 'center' },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  suggestionBorder: { borderTopWidth: 1, borderTopColor: Brand.border },
  suggestionPressed: { backgroundColor: Brand.inputBackground },
  pinCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Brand.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionBody: { flex: 1, gap: 1 },
  suggestionPrimary: { fontSize: 14, fontWeight: '700', color: Brand.text },
  suggestionSecondary: { fontSize: 12, color: Brand.textSecondary },
});
