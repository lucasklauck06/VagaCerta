import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Platform } from 'react-native';

import { useMicPermission } from '@/hooks/use-mic-permission';
import { getSpeechRecognitionModule, speechErrorMessage } from '@/lib/speech-recognition';

export type VoiceFeedback = {
  message: string;
  showSettingsAction?: boolean;
};

type UseVoiceSearchOptions = {
  /** Recebe o texto reconhecido (`isFinal = false` enquanto fala; `isFinal = true` ao concluir). */
  onTranscript: (text: string, isFinal: boolean) => void;
};

export function useVoiceSearch({ onTranscript }: UseVoiceSearchOptions) {
  const [listening, setListening] = useState(false);
  const [feedback, setFeedback] = useState<VoiceFeedback | null>(null);
  const micPermission = useMicPermission();

  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const latestTextRef = useRef('');
  const hadFinalRef = useRef(false);
  const hadErrorRef = useRef(false);
  const userAbortedRef = useRef(false);

  const cancelListening = useCallback(() => {
    userAbortedRef.current = true;
    setListening(false);
    try {
      getSpeechRecognitionModule()?.abort();
    } catch {
      // ignora caso já esteja inativo
    }
  }, []);

  const stopListening = useCallback(() => {
    try {
      getSpeechRecognitionModule()?.stop();
    } catch {
      setListening(false);
    }
  }, []);

  // Registra os eventos nativos/web do reconhecedor apenas quando o módulo existe.
  useEffect(() => {
    const mod = getSpeechRecognitionModule();
    if (!mod) return;

    const subs = [
      mod.addListener('start', () => {
        latestTextRef.current = '';
        hadFinalRef.current = false;
        hadErrorRef.current = false;
        setListening(true);
        setFeedback(null);
      }),
      mod.addListener('result', (event) => {
        const text = event.results?.[0]?.transcript?.trim() ?? '';
        if (!text) return;
        latestTextRef.current = text;
        if (event.isFinal) {
          hadFinalRef.current = true;
        }
        onTranscriptRef.current(text, Boolean(event.isFinal));
      }),
      mod.addListener('nomatch', () => {
        hadErrorRef.current = true;
        setFeedback({
          message: 'Não identificamos nenhum endereço na fala. Tente novamente ou digite.',
        });
      }),
      mod.addListener('error', (event) => {
        setListening(false);
        if (userAbortedRef.current || event.error === 'aborted') return;
        hadErrorRef.current = true;
        const msg = speechErrorMessage(event.error);
        if (msg) {
          setFeedback({
            message: msg,
            showSettingsAction: event.error === 'not-allowed' && Platform.OS !== 'web',
          });
        }
      }),
      mod.addListener('end', () => {
        setListening(false);
        if (userAbortedRef.current || hadFinalRef.current) return;
        if (latestTextRef.current.length > 0) {
          // Alguns motores encerram após resultados parciais sem disparar evento extra com isFinal.
          hadFinalRef.current = true;
          onTranscriptRef.current(latestTextRef.current, true);
        } else if (!hadErrorRef.current) {
          setFeedback({
            message: 'Não ouvimos nenhum endereço. Tente novamente ou digite.',
          });
        }
      }),
    ];

    return () => {
      subs.forEach((s) => s.remove());
      try {
        mod.abort();
      } catch {
        // sem ação
      }
    };
  }, []);

  // Para de ouvir imediatamente ao sair da tela (RF16).
  useFocusEffect(
    useCallback(
      () => () => {
        cancelListening();
      },
      [cancelListening],
    ),
  );

  // Para de ouvir se o aplicativo for para segundo plano (RF16).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        cancelListening();
      }
    });
    return () => sub.remove();
  }, [cancelListening]);

  const toggleListening = useCallback(async () => {
    Keyboard.dismiss();

    if (listening) {
      stopListening();
      return;
    }

    setFeedback(null);

    // Permissão de microfone compartilhada com o onboarding (hook do Lucas, RF17).
    if (Platform.OS !== 'web' && micPermission.status !== 'granted') {
      if (micPermission.status === 'denied' && !micPermission.canAskAgain) {
        setFeedback({
          message: 'Permissão de microfone bloqueada. Habilite nas configurações ou digite.',
          showSettingsAction: true,
        });
        return;
      }
      try {
        const granted = await micPermission.request();
        if (!granted) {
          setFeedback({
            message: 'Sem acesso ao microfone. A busca por texto continua disponível.',
            showSettingsAction: !micPermission.canAskAgain,
          });
          return;
        }
      } catch {
        setFeedback({
          message: 'Não foi possível verificar a permissão do microfone. Busque digitando.',
        });
        return;
      }
    }

    const mod = getSpeechRecognitionModule();

    if (!mod) {
      setFeedback({
        message:
          'A pesquisa por voz exige um development build ou navegador (não disponível no Expo Go). Digite o endereço na barra.',
      });
      return;
    }

    if (!mod.isRecognitionAvailable()) {
      setFeedback({
        message: 'Reconhecimento de fala indisponível neste dispositivo. Busque digitando.',
      });
      return;
    }

    if (Platform.OS !== 'web') {
      try {
        const speechPerm = await mod.requestPermissionsAsync();
        if (!speechPerm.granted) {
          setFeedback({
            message: 'Sem acesso ao reconhecimento de voz. A busca por texto continua disponível.',
            showSettingsAction: !speechPerm.canAskAgain,
          });
          return;
        }
      } catch {
        setFeedback({
          message: 'Não foi possível autorizar o reconhecimento de voz. Busque digitando.',
        });
        return;
      }
    }

    try {
      userAbortedRef.current = false;
      latestTextRef.current = '';
      hadFinalRef.current = false;
      hadErrorRef.current = false;
      // RNF06: persist: false garante que nenhum áudio seja gravado em disco nem enviado ao backend.
      mod.start({
        lang: 'pt-BR',
        interimResults: true,
        maxAlternatives: 1,
        continuous: false,
        iosTaskHint: 'search',
        ...(Platform.OS !== 'web' ? { recordingOptions: { persist: false } } : {}),
      });
    } catch {
      setListening(false);
      setFeedback({
        message: 'Não foi possível iniciar o reconhecimento de voz. Busque digitando.',
      });
    }
  }, [listening, micPermission, stopListening]);

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  return {
    listening,
    feedback,
    toggleListening,
    cancelListening,
    dismissFeedback,
  };
}
