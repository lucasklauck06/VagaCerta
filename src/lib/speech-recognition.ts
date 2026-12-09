import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionErrorCode } from 'expo-speech-recognition';
import { Platform } from 'react-native';

export type SpeechRecognitionModule =
  (typeof import('expo-speech-recognition'))['ExpoSpeechRecognitionModule'];

let cachedModule: SpeechRecognitionModule | null | undefined;

/**
 * Retorna o módulo de reconhecimento de fala apenas quando disponível no binário atual
 * (Web ou Development Build). No Expo Go retorna `null` sem disparar erro de módulo nativo ausente.
 */
export function getSpeechRecognitionModule(): SpeechRecognitionModule | null {
  if (cachedModule !== undefined) return cachedModule;

  if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoSpeechRecognition')) {
    cachedModule = null;
    return null;
  }

  try {
    // Carregamento condicional para impedir falha de `requireNativeModule` dentro do Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('expo-speech-recognition') as typeof import('expo-speech-recognition');
    cachedModule = pkg.ExpoSpeechRecognitionModule ?? null;
  } catch {
    cachedModule = null;
  }

  return cachedModule;
}

export function speechErrorMessage(code: ExpoSpeechRecognitionErrorCode | 'nomatch'): string | null {
  switch (code) {
    case 'aborted':
      return null;
    case 'no-speech':
    case 'speech-timeout':
    case 'nomatch':
      return 'Não identificamos nenhum endereço na fala. Tente novamente ou digite.';
    case 'network':
      return 'Sem conexão para reconhecer a fala. A busca por texto continua disponível.';
    case 'not-allowed':
      return 'Permissão de microfone negada. Você pode buscar digitando.';
    case 'service-not-allowed':
    case 'language-not-supported':
      return 'Reconhecimento de voz indisponível neste aparelho. Busque digitando.';
    case 'busy':
    case 'too-many-requests':
      return 'O reconhecimento de voz está ocupado. Aguarde um instante ou digite.';
    default:
      return 'Não foi possível reconhecer a fala agora. A busca por texto continua disponível.';
  }
}
