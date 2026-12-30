import { useRef } from 'react';
import { useApp } from '../hooks/useApp';
import { ALL_STORES, linkTo, RECEIPTS } from '../hooks/usePath';
import type { Store } from '../types/payroll';
import { NetworkScreen, StoreScreen } from './DesktopScreens';
import { FirstStore } from './FirstStore';
import { Logo } from './Logo';
import { MonthNav } from './MonthNav';
import { Receipts } from './Receipts';
import { StoreNav } from './StoreNav';

interface LayoutProps {
  store: Store | null; // null em todas as lojas
  detail: string;
}

export function DesktopLayout({ store, detail }: LayoutProps) {
  const { month, stores } = useApp();
  const main = useRef<HTMLElement>(null);
  const hasStores = stores.length > 0;
  const hasReceipts = detail === RECEIPTS && (store ? store.closedAt : stores.some((item) => item.closedAt));

  return (
    <div className="flex min-h-dvh flex-col">
      <button
        type="button"
        className="absolute top-2 left-2 z-9 -translate-y-20 rounded-control bg-black px-4 py-2.5 text-white focus:translate-y-0"
        onClick={() => main.current?.focus()}
      >
        Ir para a folha
      </button>
      <header className="flex flex-wrap items-stretch border-b border-black px-(--gutter)">
        <div className="flex h-17 w-[calc(var(--sidebar)+var(--main-gutter)-var(--gutter))] shrink-0 items-center">
          <a href={linkTo(month, ALL_STORES)}>
            <Logo />
          </a>
        </div>
        <MonthNav />
      </header>
      <div className="flex grow">
        {hasStores && <StoreNav currentId={store?.id ?? null} />}
        <main
          ref={main}
          tabIndex={-1}
          className={`flex max-w-[1320px] min-w-0 grow flex-col pt-7 pr-(--gutter) ${hasStores ? 'pl-(--main-gutter)' : 'pl-(--gutter)'}`}
        >
          {!hasStores ? (
            <FirstStore isPhone={false} />
          ) : hasReceipts ? (
            <Receipts key={`${month}/${store?.id}`} store={store} isPhone={false} />
          ) : store ? (
            <StoreScreen key={`${month}/${store.id}`} store={store} />
          ) : (
            <NetworkScreen key={month} />
          )}
        </main>
      </div>
    </div>
  );
}
