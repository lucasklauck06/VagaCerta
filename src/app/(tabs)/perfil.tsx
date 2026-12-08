import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { BottomTabInset, Brand } from '@/constants/theme';
import { useCurrentUser } from '@/hooks/use-current-user';

type PermissionLabel = { text: string; ok: boolean };

function locationLabel(status: Location.PermissionStatus): PermissionLabel {
  if (status === Location.PermissionStatus.GRANTED) return { text: 'Permitida', ok: true };
  if (status === Location.PermissionStatus.DENIED) return { text: 'Negada', ok: false };
  return { text: 'Não solicitada', ok: false };
}

const openSettings = () =>
  Linking.openSettings().catch(() =>
    Alert.alert('Não foi possível abrir', 'Abra as configurações do sistema manualmente.'),
  );

export default function ProfileScreen() {
  const { user, signOut } = useCurrentUser();
  const [location, setLocation] = useState<PermissionLabel | null>(null);

  // Relê ao focar: o usuário pode ter mudado a permissão nas configurações do sistema.
  useFocusEffect(
    useCallback(() => {
      Location.getForegroundPermissionsAsync().then(
        (p) => setLocation(locationLabel(p.status)),
        () => setLocation(null),
      );
    }, []),
  );

  const confirmSignOut = () =>
    Alert.alert('Sair da conta', 'Você precisará entrar novamente para ver seus favoritos.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: signOut },
    ]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Perfil</Text>

        <View style={styles.card}>
          {user.imageUrl ? (
            <Image source={user.imageUrl} style={styles.avatar} accessibilityLabel="Foto do perfil" />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>{user.name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.name} numberOfLines={1}>
              {user.name}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {user.email}
            </Text>
          </View>
        </View>

        <Text style={styles.section}>Privacidade e localização</Text>
        <View style={styles.card}>
          <View style={styles.privacy}>
            <Text style={styles.body}>
              Usamos sua localização apenas para buscar estacionamentos perto de você. Ela não é armazenada de forma
              permanente: fica só na memória do app enquanto você o usa.
            </Text>
            <View style={styles.permissionRow}>
              <Text style={styles.permissionName}>Localização</Text>
              <Text style={[styles.permissionValue, location?.ok && styles.permissionOk]}>
                {location?.text ?? '—'}
              </Text>
            </View>
            {/* Notificações e microfone (useMicPermission do Lucas) entram aqui quando estiverem na develop. */}
            <Button title="Abrir configurações do sistema" variant="secondary" onPress={openSettings} />
          </View>
        </View>

        <Button title="Sair" variant="secondary" icon="rectangle.portrait.and.arrow.right" onPress={confirmSignOut} />

        <Text style={styles.version}>VagaCerta v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  content: { padding: 20, gap: 16, paddingBottom: BottomTabInset + 24 },
  title: { fontSize: 26, fontWeight: '800', color: Brand.text, letterSpacing: -0.5 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 16,
    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
  },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarFallback: { backgroundColor: Brand.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 26, fontWeight: '800', color: Brand.primary },
  userInfo: { flex: 1, gap: 2 },
  name: { fontSize: 18, fontWeight: '800', color: Brand.text },
  email: { fontSize: 14, color: Brand.textSecondary },
  section: { fontSize: 14, fontWeight: '800', color: Brand.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  privacy: { flex: 1, gap: 14 },
  body: { fontSize: 14, lineHeight: 21, color: Brand.textSecondary },
  permissionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  permissionName: { fontSize: 15, fontWeight: '700', color: Brand.text },
  permissionValue: { fontSize: 14, fontWeight: '700', color: Brand.warning },
  permissionOk: { color: Brand.success },
  version: { textAlign: 'center', fontSize: 13, color: Brand.textMuted, marginTop: 8 },
});
