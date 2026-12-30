import { useState } from 'react';
import { useApp } from '../hooks/useApp';
import { ALL_STORES, linkTo } from '../hooks/usePath';
import { focusAfterRender } from '../utils/focus';
import { formatAmount } from '../utils/money';
import { networkTotals, storeStatus, storeTotals } from '../utils/payroll';
import { BackupLinks } from './BackupLinks';
import { StoreForm } from './StoreForm';
import { StoreStatusLabel } from './StoreStatusLabel';

/** A coluna de lojas, com a situação e o total de cada uma. */
export function StoreNav({ currentId }: { currentId: string | null }) {
  const { month, stores } = useApp();
  const [isAdding, setIsAdding] = useState(false);
  const item = 'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 pr-4 pl-(--gutter)';
  const look = (isCurrent: boolean) => (isCurrent ? 'bg-black text-white' : 'hover:bg-field');

  return (
    <aside className="w-(--sidebar) shrink-0 border-r border-hairline">
      <div className="sticky top-0 flex h-[calc(100dvh-69px)] flex-col overflow-y-auto pt-5.5 pb-6 [scrollbar-color:var(--color-hairline)_transparent] [scrollbar-width:thin]">
        <nav aria-label="Lojas" className="flex flex-col">
          <a
            href={linkTo(month, ALL_STORES)}
            aria-current={currentId === null ? 'page' : undefined}
            className={`${item} py-[11px] font-semibold ${look(currentId === null)}`}
          >
            Todas as lojas
            <span className="font-serif font-normal tabular-nums">{formatAmount(networkTotals(stores).payroll)}</span>
          </a>
          {stores.map((store) => {
            const isCurrent = store.id === currentId;
            const totals = storeTotals(store);
            return (
              <a
                key={store.id}
                href={linkTo(month, store.id)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`${item} gap-y-1 pt-3 pb-[13px] ${look(isCurrent)}`}
              >
                <span className="font-semibold wrap-anywhere">{store.name}</span>
                <span
                  className={`border-b-3 border-double font-serif tabular-nums ${
                    store.closedAt ? 'border-current' : 'border-transparent'
                  }`}
                >
                  {formatAmount(totals.payroll)}
                </span>
                <span className="col-span-full text-support leading-[22px]">
                  <StoreStatusLabel isCompact status={storeStatus(store, totals)} className={isCurrent ? '' : 'text-muted'} />
                </span>
              </a>
            );
          })}
        </nav>
        {isAdding ? (
          <StoreForm
            className="mt-2.5 grid gap-2.5 py-[11px] pr-5 pl-(--gutter)"
            fieldClassName="h-10 pb-0"
            buttonClassName="h-9 px-3.5"
            onDone={() => {
              setIsAdding(false);
              focusAfterRender('#adicionar-loja');
            }}
          />
        ) : (
          <button
            id="adicionar-loja"
            type="button"
            className="mt-2.5 py-[11px] pr-5 pl-(--gutter) text-left hover:bg-field"
            onClick={() => setIsAdding(true)}
          >
            <span className="link">Adicionar loja</span>
          </button>
        )}
        <BackupLinks className="mt-auto pt-7 pr-5 pl-(--gutter)" />
      </div>
    </aside>
  );
}
