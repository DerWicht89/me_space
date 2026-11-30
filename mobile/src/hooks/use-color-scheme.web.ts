import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import type { ColorSchemeName } from 'react-native';

const noopSubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme(): NonNullable<ColorSchemeName> {
  const colorScheme = useRNColorScheme();

  return useSyncExternalStore(
    noopSubscribe,
    () => colorScheme ?? 'light',
    () => 'light',
  );
}
