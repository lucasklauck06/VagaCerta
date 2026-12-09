import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SettingsGroup, SettingsRow } from '@/components/settings-row';
import { Button } from '@/components/ui/button';
import { BottomTabInset, Brand } from '@/constants/theme';
import { useCurrentUser } from '@/hooks/use-current-user';
import { getDefaultRadius, getNotificationPrefs, type NotificationPrefs } from '@/lib/onboarding';
import { RADIUS_OPTIONS } from '@/lib/parking-api';

const NOTIFICATION_SHORT: Record<keyof NotificationPrefs, string> = {
  vagas: 'Vagas disponíveis',
  lembretes: 'Lembretes',
  ofertas: 'Promoções',
};

function locationText(status: Location.PermissionStatus) {
  if (status === Location.PermissionStatus.GRANTED) return 'Permitida';
  if (status === Location.PermissionStatus.DENIED) return 'Negada · toque para ativar';
  return 'Não solicitada';
}

const openSettings = () =>
  Linking.openSettings().catch(() =>
    Alert.alert('Não foi possível abrir', 'Abra as configurações do sistema manualmente.'),
  );

const showPrivacy = () =>
  Alert.alert(
    'Privacidade e dados',
    'Usamos sua localização apenas para buscar estacionamentos perto de você. Ela não é armazenada de forma permanente: fica só na memória do app enquanto você o usa.',
  );

export default function ProfileScreen() {
  const { user, signOut } = useCurrentUser();
  const [location, setLocation] = useState('—');
  const [notifications, setNotifications] = useState('');
  const [radius, setRadius] = useState('');

  // Relê ao focar: o usuário pode ter mudado algo nas outras telas ou nas configurações do sistema.
  useFocusEffect(
    useCallback(() => {
      Location.getForegroundPermissionsAsync().then(
        (p) => setLocation(locationText(p.status)),
        () => setLocation('—'),
      );
      const prefs = getNotificationPrefs();
      const on = (Object.keys(prefs) as (keyof NotificationPrefs)[]).filter((k) => prefs[k]);
      setNotifications(on.length ? on.map((k) => NOTIFICATION_SHORT[k]).join(', ') : 'Desativadas');
      const meters = getDefaultRadius();
      setRadius(RADIUS_OPTIONS.find((o) => o.meters === meters)?.label ?? `${meters / 1000} km`);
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
        <Text style={styles.title} accessibilityRole="header">
          Perfil
        </Text>

        <View style={styles.profileCard}>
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
          <Pressable
            onPress={() => router.push('/editar-perfil')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Editar perfil"
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
              size={16}
              tintColor={Brand.primary}
            />
            <Text style={styles.editText}>Editar</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>Configurações</Text>
        <SettingsGroup>
          <SettingsRow
            first
            icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
            title="Notificações"
            subtitle={notifications}
            onPress={() => router.push('/ajustes-notificacoes')}
          />
          <SettingsRow
            icon={{ ios: 'scope', android: 'my_location', web: 'my_location' }}
            title="Localização"
            subtitle={location}
            onPress={openSettings}
          />
          <SettingsRow
            icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
            title="Preferências"
            subtitle={`Idioma, distância padrão: ${radius}`}
            onPress={() => router.push('/preferencias')}
          />
        </SettingsGroup>

        <Text style={styles.section}>Conta</Text>
        <SettingsGroup>
          <SettingsRow
            first
            icon={{ ios: 'person', android: 'person', web: 'person' }}
            title="Dados pessoais"
            subtitle="Nome, senha e exclusão da conta"
            onPress={() => router.push('/editar-perfil')}
          />
          <SettingsRow
            icon={{ ios: 'heart', android: 'favorite', web: 'favorite' }}
            title="Favoritos"
            subtitle="Estacionamentos salvos"
            onPress={() => router.navigate('/favoritos')}
          />
          <SettingsRow
            icon={{ ios: 'hand.raised', android: 'privacy_tip', web: 'privacy_tip' }}
            title="Privacidade e dados"
            subtitle="Como usamos sua localização"
            onPress={showPrivacy}
          />
        </SettingsGroup>

        <Button
          title="Sair"
          variant="danger"
          icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
          onPress={confirmSignOut}
          style={styles.signOut}
        />

        <Text style={styles.version}>VagaCerta v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  content: { padding: 20, gap: 12, paddingBottom: BottomTabInset + 24 },
  title: { fontSize: 26, fontWeight: '800', color: Brand.text, letterSpacing: -0.5, marginBottom: 4 },
  profileCard: {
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
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: Brand.primaryLight,
  },
  editText: { fontSize: 14, fontWeight: '700', color: Brand.primary },
  pressed: { opacity: 0.7 },
  section: {
    fontSize: 13,
    fontWeight: '800',
    color: Brand.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 12,
    marginLeft: 4,
  },
  signOut: { marginTop: 16 },
  version: { textAlign: 'center', fontSize: 13, color: Brand.textMuted, marginTop: 4 },
});
