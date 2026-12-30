import { useSyncExternalStore } from 'react';

/**
 * Cada tela tem endereço próprio, depois do #. Assim o botão voltar funciona,
 * e uma loja pode ser aberta em outra aba.
 *
 *   #/2026-12/todas              todas as lojas do mês
 *   #/2026-12/<loja>             a folha de uma loja
 *   #/2026-12/<loja>/novo        novo vendedor, no celular
 *   #/2026-12/<loja>/<vendedor>  editar vendedor, no celular
 *   #/2026-12/<loja>/recibos     recibos dos vendedores
 */
export const ALL_STORES = 'todas';
export const NEW_SELLER = 'novo';
export const RECEIPTS = 'recibos';

export const linkTo = (...parts: string[]): string => `#/${parts.join('/')}`;

/** As telas por onde a pessoa passou, para saber se "voltar" pode ser o voltar do navegador. */
const visited: string[] = [window.location.hash];

window.addEventListener('hashchange', () => {
  const { hash } = window.location;
  if (visited.at(-2) === hash) visited.pop();
  else if (visited.at(-1) !== hash) visited.push(hash);
});

export function goTo(link: string, { replace = false } = {}): void {
  if (!replace) {
    window.location.hash = link;
    return;
  }
  window.history.replaceState(null, '', link);
  visited[visited.length - 1] = link;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Volta para a tela de onde esta veio, sem empilhar endereços repetidos. */
export async function goBackTo(link: string): Promise<void> {
  if (visited.at(-2) !== link) {
    goTo(link, { replace: true });
    return;
  }
  const arrived = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
  window.history.back();
  await arrived;
  if (window.location.hash !== link) goTo(link, { replace: true });
}

export function usePath(): string[] {
  const hash = useSyncExternalStore(
    (onChange) => {
      window.addEventListener('hashchange', onChange);
      return () => window.removeEventListener('hashchange', onChange);
    },
    () => window.location.hash
  );
  return hash.replace(/^#\/?/, '').split('/');
}
