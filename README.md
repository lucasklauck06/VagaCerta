# VagaCerta

App Expo (SDK 58) + backend Node/Express. O backend tem o próprio guia em [backend/README.md](backend/README.md).

## Como rodar o app

1. `npm install`
2. Copie `.env.example` para `.env` e preencha:
   ```
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=   # Clerk: API Keys (pk_test_...)
   EXPO_PUBLIC_API_URL=                 # http://IP-DO-PC-NA-WIFI:3000 (não use localhost no celular)
   ```
3. `npx expo start` e abra no Expo Go.

Antes de abrir PR: `npx expo lint` e `npx tsc --noEmit` sem erros.

## Fluxo de entrada

Login / Criar conta / Esqueci senha → (1ª vez no aparelho) Localização → Notificações → Microfone → Home.
Negar qualquer permissão não trava o fluxo. A flag "já viu o onboarding" fica salva só no aparelho (`src/lib/onboarding.ts`).

Decisão do grupo: a tela de **Microfone** fica no onboarding, depois de Notificações. Na busca, use o hook antes de gravar:

```ts
const { status, canAskAgain, request } = useMicPermission(); // status: 'undetermined' | 'granted' | 'denied'
if (status !== 'granted') {
  // negada de vez (canAskAgain === false): Linking.openSettings(); senão: await request()
  // sem permissão, a busca por texto continua normal
}
```

## Limitações do Expo Go

- **Notificações:** pedir a permissão e notificações **locais** funcionam no Expo Go. **Push remoto não funciona** no Expo Go (no Android desde o SDK 53) e exige *development build*. Como push está fora do escopo inicial (seção 5.9), o app só pede a permissão e guarda as preferências dos switches localmente (`getNotificationPrefs` / `setNotificationPrefs`). No Android 13+ o aviso do sistema só aparece depois que existe um canal de notificação; a tela já cria o canal `default`.
- **Microfone:** a permissão (`expo-audio`, `requestRecordingPermissionsAsync`) funciona no Expo Go. Os textos de uso definidos no `app.json` (`microphonePermission`, `locationWhenInUsePermission`) só aparecem em build nativo; no Expo Go aparece o texto do próprio Expo Go.
- **Pesquisa por voz (RF16):** o Expo não tem módulo próprio de reconhecimento de fala (`expo-speech` é só texto→voz). Bibliotecas de fala→texto usam módulo nativo que o Expo Go não traz, então exigem *development build* (`npx expo run:ios|android` ou `eas build --profile development`). Se a demonstração precisar ser só no Expo Go, a busca por voz fica de fora ou precisa de outra abordagem (ex.: gravar com `expo-audio` e transcrever no backend).
- **Login com Google/Apple:** usa o fluxo OAuth pelo navegador (`useSSO`), que funciona no Expo Go.
