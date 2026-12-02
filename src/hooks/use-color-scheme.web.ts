import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const noop = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 * Server/hydration snapshot is false, client snapshot is true (no setState in an effect).
 */
export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(noop, () => true, () => false);
  const colorScheme = useRNColorScheme();
  return hasHydrated ? colorScheme : 'light';
}
