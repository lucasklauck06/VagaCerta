import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ParkingCard } from '@/components/parking-card';
import { Button } from '@/components/ui/button';
import { BottomTabInset, Brand } from '@/constants/theme';
import { useFavorites } from '@/hooks/use-favorites';
import { useUserLocation } from '@/hooks/use-user-location';
import { getFavorites } from '@/lib/favorites-api';
import { SEED_CENTER, type ParkingSummary } from '@/lib/parking-api';

export default function FavoritesScreen() {
  const location = useUserLocation();
  const { ids, version } = useFavorites();
  const [items, setItems] = useState<ParkingSummary[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  // Recarrega quando a localização resolve, quando um favorito muda (`version`) e no "Tentar de novo".
  useEffect(() => {
    if (location.status === 'loading') return;
    let active = true;
    getFavorites(location.coords ?? SEED_CENTER).then(
      (list) => {
        if (!active) return;
        setItems(list);
        setState('ok');
      },
      () => active && setState('error'),
    );
    return () => {
      active = false;
    };
  }, [location.status, location.coords, version, attempt]);

  const retry = () => {
    setState('loading');
    setAttempt((n) => n + 1);
  };

  // Remover pelo coração tira o card da lista na hora, sem esperar a API.
  const visible = items.filter((p) => ids.has(p.id));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Favoritos</Text>
        <Text style={styles.subtitle}>Seus estacionamentos salvos</Text>
      </View>

      {state === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Brand.primary} />
          <Text style={styles.muted}>Carregando favoritos…</Text>
        </View>
      ) : state === 'error' ? (
        <View style={styles.center}>
          <Text style={styles.message}>Não foi possível carregar seus favoritos.</Text>
          <Text style={styles.muted}>Verifique sua conexão e tente de novo.</Text>
          <Button title="Tentar de novo" onPress={retry} style={styles.action} />
        </View>
      ) : visible.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.message}>Você ainda não salvou nenhum estacionamento</Text>
          <Text style={styles.muted}>Toque no coração de um estacionamento para encontrá-lo aqui.</Text>
          <Button title="Ir para a Home" onPress={() => router.navigate('/home')} style={styles.action} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => (
            <ParkingCard
              parking={item}
              onPress={() => router.push({ pathname: '/parking/[id]', params: { id: item.id } })}
            />
          )}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 4 },
  title: { fontSize: 26, fontWeight: '800', color: Brand.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: Brand.textSecondary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  message: { fontSize: 17, fontWeight: '700', color: Brand.text, textAlign: 'center' },
  muted: { fontSize: 14, color: Brand.textSecondary, textAlign: 'center' },
  action: { marginTop: 16, alignSelf: 'stretch' },
  list: { padding: 16, gap: 12, paddingBottom: BottomTabInset + 16, flexGrow: 1 },
});
