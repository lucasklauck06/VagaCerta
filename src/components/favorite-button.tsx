import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { Brand } from '@/constants/theme';
import { useFavorites } from '@/hooks/use-favorites';

// Coração de favoritar (RF10/RF11). Uso: <FavoriteButton parkingId={parking.id} />
// Atualiza na hora e desfaz se a API falhar (ver `toggle` em use-favorites).
export function FavoriteButton({ parkingId }: { parkingId: string }) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(parkingId);

  return (
    <Pressable
      onPress={() => toggle(parkingId).catch((e: Error) => Alert.alert('Favoritos', e.message))}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <SymbolView
        name={{ ios: active ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }}
        size={24}
        tintColor={active ? Brand.danger : Brand.textMuted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.9 }] },
});
