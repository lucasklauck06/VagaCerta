import type { SymbolViewProps } from 'expo-symbols';

import { Brand } from '@/constants/theme';

// Tipos de alerta (onboarding de Notificações e Perfil > Notificações).
export type NotificationOption = {
  key: 'vagas' | 'lembretes' | 'ofertas';
  title: string;
  description: string;
  icon: SymbolViewProps['name'];
  color: string;
  background: string;
};

export const NOTIFICATION_OPTIONS: NotificationOption[] = [
  {
    key: 'vagas',
    title: 'Vagas disponíveis',
    description: 'Avise quando surgir uma vaga nos locais salvos',
    icon: { ios: 'car', android: 'directions_car', web: 'directions_car' },
    color: Brand.success,
    background: Brand.successLight,
  },
  {
    key: 'lembretes',
    title: 'Lembretes de estacionamento',
    description: 'Receba alertas antes do tempo contratado acabar',
    icon: { ios: 'clock', android: 'schedule', web: 'schedule' },
    color: Brand.primary,
    background: Brand.primaryLight,
  },
  {
    key: 'ofertas',
    title: 'Ofertas e novidades',
    description: 'Promoções de estacionamentos perto de você',
    icon: { ios: 'bell', android: 'notifications', web: 'notifications' },
    color: Brand.warning,
    background: Brand.warningLight,
  },
];
