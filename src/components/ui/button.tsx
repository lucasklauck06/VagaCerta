import { Image } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';

import { Brand } from '@/constants/theme';

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  /** primary = azul, secondary = cinza, danger = vermelho (ações destrutivas) */
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: SymbolViewProps['name'];
  /** Logo colorido de marca (require de assets/images), num selo branco. */
  logo?: number;
};

export function Button({ title, variant = 'primary', icon, logo, style, ...rest }: ButtonProps) {
  const textColor = { primary: Brand.white, secondary: Brand.textMuted, danger: Brand.dangerDark }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      style={(state) => [
        styles.base,
        styles[variant],
        state.pressed && styles.pressed,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {icon && <SymbolView name={icon} size={20} tintColor={textColor} />}
      {logo !== undefined && (
        <View style={styles.logoBadge}>
          <Image source={logo} style={styles.logo} contentFit="contain" accessible={false} />
        </View>
      )}
      <Text style={[styles.title, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  primary: {
    backgroundColor: Brand.primary,
    boxShadow: '0 10px 20px rgba(47, 123, 246, 0.3)',
  },
  secondary: {
    backgroundColor: Brand.inputBackground,
  },
  danger: {
    backgroundColor: Brand.dangerLight,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 22, height: 22 },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
});
