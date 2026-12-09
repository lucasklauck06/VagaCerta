import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';

type SettingsRowProps = {
  icon: SymbolViewProps['name'];
  title: string;
  subtitle?: string;
  /** Sem onPress a linha é só informativa (sem chevron). */
  onPress?: () => void;
  /** Substitui o chevron (ex.: um Switch). */
  right?: ReactNode;
  first?: boolean;
};

// Linha de lista agrupada (Perfil, Preferências): ícone em quadrado, título, subtítulo e chevron.
export function SettingsRow({ icon, title, subtitle, onPress, right, first }: SettingsRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      // Com um controle à direita (Switch), o leitor de tela foca o controle, não a linha.
      accessible={!right}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={right ? undefined : subtitle ? `${title}, ${subtitle}` : title}
      style={({ pressed }) => [styles.row, !first && styles.border, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <SymbolView name={icon} size={22} tintColor={Brand.textSecondary} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ??
        (onPress && (
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={14}
            tintColor={Brand.textMuted}
          />
        ))}
    </Pressable>
  );
}

// Cartão branco que agrupa as linhas.
export function SettingsGroup({ children }: { children: ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 72,
  },
  border: { borderTopWidth: 1, borderTopColor: Brand.border },
  pressed: { backgroundColor: Brand.inputBackground },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Brand.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 3 },
  title: { fontSize: 16, fontWeight: '700', color: Brand.text },
  subtitle: { fontSize: 14, color: Brand.textMuted },
});
