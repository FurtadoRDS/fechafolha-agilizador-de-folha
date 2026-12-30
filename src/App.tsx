import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DesktopLayout } from './components/DesktopLayout';
import { PhoneLayout } from './components/phone/PhoneLayout';
import { AppContext } from './hooks/useApp';
import type { Message } from './hooks/useApp';
import { useClosing } from './hooks/useClosing';
import { useIsWide } from './hooks/useMediaQuery';
import { ALL_STORES, goTo, linkTo, usePath } from './hooks/usePath';
import { downloadBackup } from './utils/files';
import { monthLabel } from './utils/months';

export default function App() {
  const closing = useClosing();
  const isWide = useIsWide();
  const [monthInPath, place = '', detail = ''] = usePath();

  // Endereço vazio ou antigo: vai para o último mês. Com uma loja só, já abre a folha dela.
  const month = Object.hasOwn(closing.months, monthInPath) ? monthInPath : Object.keys(closing.months).sort().at(-1)!;
  const stores = closing.months[month];
  const isPlaceValid = place === ALL_STORES || stores.some((item) => item.id === place);
  const actualPlace = isPlaceValid ? place : stores.length === 1 ? stores[0].id : ALL_STORES;
  const store = stores.find((item) => item.id === actualPlace) ?? null;
  const link = linkTo(...[month, actualPlace, isPlaceValid ? detail : ''].filter(Boolean));

  // Sem lista de dependências: um endereço errado pode levar ao mesmo link de antes
  useEffect(() => {
    if (window.location.hash !== link) goTo(link, { replace: true });
  });

  useScreenChange(link);
  const { message, notify } = useMessage(link);
  const unsaved: Message | null = closing.isSaved
    ? null
    : {
        text: 'Não foi possível salvar neste navegador. Baixe uma cópia para não perder a folha.',
        pending: true,
        action: { label: 'Baixar cópia', run: () => downloadBackup(closing.months) },
      };

  useEffect(() => {
    const title = store?.name ?? (stores.length > 0 ? 'Todas as lojas' : 'Primeira loja');
    document.title = `${title}, ${monthLabel(month).toLowerCase()} | FechaFolha`;
  }, [store?.name, stores.length, month]);

  const Layout = isWide ? DesktopLayout : PhoneLayout;

  return (
    <AppContext value={{ ...closing, month, stores, message: message?.pending ? message : (unsaved ?? message), notify }}>
      <Layout store={store} detail={isPlaceValid ? detail : ''} />
    </AppContext>
  );
}

/** O recado vale para a tela em que apareceu: trocar de tela apaga. */
function useMessage(link: string) {
  const [state, setState] = useState<{ message: Message; at: string } | null>(null);

  const notify = useCallback((message: Message | null) => {
    setState(message && { message, at: window.location.hash });
  }, []);

  useEffect(() => {
    setState((prev) => (prev && prev.at !== link ? null : prev));
  }, [link]);

  return { message: state && state.at === link ? state.message : null, notify };
}

/** Tela nova começa do topo. Ao voltar para a tela de cima, a rolagem volta para onde estava. */
function useScreenChange(link: string) {
  const positions = useRef(new Map<string, number>());
  const current = useRef(link);

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const remember = () => positions.current.set(current.current, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  useLayoutEffect(() => {
    if (current.current === link) return;
    const isGoingUp = parentOf(current.current) === link || parentOf(parentOf(current.current)) === link;
    current.current = link;
    window.scrollTo(0, isGoingUp ? (positions.current.get(link) ?? 0) : 0);

    // O link clicado sumiu junto com a tela anterior: o foco vai para o título da nova
    if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    }
  }, [link]);
}

/** Vendedor fica dentro da loja, e a loja dentro de todas as lojas. */
function parentOf(link: string): string {
  const [month, place, detail] = link.replace('#/', '').split('/');
  return detail ? linkTo(month, place) : linkTo(month, ALL_STORES);
}
