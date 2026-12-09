import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import { useColorScheme } from 'react-native';

import { SplashOverlay } from '@/components/splash-overlay';
import { FavoritesProvider, useFavorites } from '@/hooks/use-favorites';
import { ParkingSearchProvider } from '@/hooks/use-parking-search';
import { hasOnboarded, shouldRemember } from '@/lib/onboarding';

SplashScreen.preventAutoHideAsync();

const publishableKey: string =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ??
  (() => {
    throw new Error('Defina EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY no .env do app (veja .env.example).');
  })();

// Telas abertas a partir do Perfil: cabeçalho nativo com botão voltar.
const pushHeader = { headerShown: true, headerBackTitle: 'Perfil', headerShadowVisible: false } as const;

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <FavoritesProvider>
          <ParkingSearchProvider>
            <SplashOverlay />
            <RootStack />
          </ParkingSearchProvider>
        </FavoritesProvider>
      </ThemeProvider>
    </ClerkProvider>
  );
}

function RootStack() {
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const { reload, reset } = useFavorites();

  // Só na abertura do app: sem "Lembrar de mim", encerra a sessão salva.
  const checked = useRef(false);
  useEffect(() => {
    if (!isLoaded || checked.current) return;
    checked.current = true;
    if (isSignedIn && !shouldRemember()) signOut();
  }, [isLoaded, isSignedIn, signOut]);

  // Favoritos seguem a sessão: carrega ao entrar, limpa ao sair (não vaza para outra conta).
  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) reload();
    else reset();
  }, [isLoaded, isSignedIn, reload, reset]);

  if (!isLoaded) return null;

  // Ao logar, o Router manda para a primeira tela liberada: onboarding (se nunca viu) ou Home.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* "/" sempre existe: se já logado, o próprio index redireciona (ver index.tsx). */}
      <Stack.Screen name="index" />
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="cadastro" />
        <Stack.Screen name="esqueci-senha" />
      </Stack.Protected>
      <Stack.Protected guard={!!isSignedIn && !hasOnboarded()}>
        <Stack.Screen name="localizacao" />
        <Stack.Screen name="notificacoes" />
        <Stack.Screen name="microfone" />
      </Stack.Protected>
      <Stack.Protected guard={!!isSignedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="editar-perfil" options={{ ...pushHeader, title: 'Editar perfil' }} />
        <Stack.Screen name="ajustes-notificacoes" options={{ ...pushHeader, title: 'Notificações' }} />
        <Stack.Screen name="preferencias" options={{ ...pushHeader, title: 'Preferências' }} />
      </Stack.Protected>
    </Stack>
  );
}
