import { useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches
  );
}

/** Abaixo disso, a folha vira uma coluna, com uma tela para cada tarefa. */
export const useIsWide = (): boolean => useMediaQuery('(width >= 64rem)');
