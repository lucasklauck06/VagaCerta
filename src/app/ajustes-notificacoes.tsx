import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { SettingsGroup, SettingsRow } from '@/components/settings-row';
import { Button } from '@/components/ui/button';
import { NOTIFICATION_OPTIONS } from '@/constants/notification-options';
import { Brand } from '@/constants/theme';
import { getNotificationPrefs, setNotificationPrefs, type NotificationPrefs } from '@/lib/onboarding';

// Perfil > Notificações: liga/desliga cada tipo de alerta (salvo no aparelho).
export default function NotificationSettingsScreen() {
  const [prefs, setPrefs] = useState(getNotificationPrefs);
  const [perm, setPerm] = useState<Notifications.NotificationPermissionsStatus | null>(null);

  useFocusEffect(
    useCallback(() => {
      Notifications.getPermissionsAsync().then(setPerm, () => setPerm(null));
    }, []),
  );

  const toggle = (key: keyof NotificationPrefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setNotificationPrefs(next);
  };

  // Sem permissão do sistema os switches não têm efeito: pede de novo ou manda para os ajustes.
  const allow = async () => {
    if (perm?.canAskAgain) setPerm(await Notifications.requestPermissionsAsync());
    else Linking.openSettings();
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={styles.screen} contentContainerStyle={styles.content}>
      {perm && !perm.granted && (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>Notificações bloqueadas</Text>
          <Text style={styles.bannerText}>
            Permita notificações para receber os alertas que você escolher abaixo.
          </Text>
          <Button title="Permitir notificações" onPress={allow} />
        </View>
      )}

      <SettingsGroup>
        {NOTIFICATION_OPTIONS.map((option, index) => (
          <SettingsRow
            key={option.key}
            first={index === 0}
            icon={option.icon}
            title={option.title}
            subtitle={option.description}
            right={
              <Switch
                value={prefs[option.key]}
                onValueChange={(value) => toggle(option.key, value)}
                trackColor={{ true: Brand.primary, false: Brand.border }}
                thumbColor={Brand.white}
                accessibilityLabel={option.title}
              />
            }
          />
        ))}
      </SettingsGroup>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  content: { padding: 20, gap: 16 },
  banner: { backgroundColor: Brand.warningLight, borderRadius: 16, padding: 16, gap: 8 },
  bannerTitle: { fontSize: 16, fontWeight: '700', color: Brand.text },
  bannerText: { fontSize: 14, lineHeight: 20, color: Brand.textSecondary, marginBottom: 4 },
});
