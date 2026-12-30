import { useState } from 'react';
import { useApp } from '../hooks/useApp';
import type { Store } from '../types/payroll';
import { focusAfterRender } from '../utils/focus';
import { longDate, monthLabel, paymentDeadline } from '../utils/months';
import { networkTotals, storeTotals } from '../utils/payroll';
import { PayrollTotal, Reconciliation } from './Accounts';
import { NetworkActionBar, StoreActionBar } from './ActionBar';
import { EditStoreForm } from './EditStoreForm';
import { ScreenTitle } from './ScreenTitle';
import { SellersTable } from './SellersTable';
import { StoresTable } from './StoresTable';

const accountsClass = 'mt-6.5 flex flex-wrap gap-x-[clamp(32px,5vw,72px)] gap-y-6';

const useSubtitle = (): string => {
  const { month } = useApp();
  return `Folha de ${monthLabel(month).toLowerCase()}, para pagar até ${longDate(paymentDeadline(month))}.`;
};

/** A folha de uma loja. */
export function StoreScreen({ store }: { store: Store }) {
  const subtitle = useSubtitle();
  const [isEditing, setIsEditing] = useState(false);
  const [justClosed, setJustClosed] = useState(false); // só anima no momento de fechar
  const [isNaming, setIsNaming] = useState(false);
  const totals = storeTotals(store);
  const isClosed = store.closedAt !== null;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        {isEditing ? (
          <EditStoreForm
            store={store}
            onDone={() => {
              setIsEditing(false);
              focusAfterRender('#editar-loja');
            }}
          />
        ) : (
          <>
            <ScreenTitle detail={subtitle}>{store.name}</ScreenTitle>
            <button id="editar-loja" type="button" className="button h-9.5 px-4" onClick={() => setIsEditing(true)}>
              Editar loja
            </button>
          </>
        )}
      </div>
      <div className={accountsClass}>
        <Reconciliation totals={totals} store={store} justClosed={justClosed} />
        <PayrollTotal totals={totals} isClosed={isClosed} justClosed={justClosed} />
      </div>
      <div
        onFocus={(event) => setIsNaming(event.target.matches('[data-column="name"]'))}
        onBlur={() => setIsNaming(false)}
      >
        <SellersTable store={store} justClosed={justClosed} />
      </div>
      <StoreActionBar store={store} isNaming={isNaming} onClosed={() => setJustClosed(true)} />
    </>
  );
}

/** Todas as lojas do mês. */
export function NetworkScreen() {
  const { stores } = useApp();
  const subtitle = useSubtitle();
  const totals = networkTotals(stores);

  return (
    <>
      <ScreenTitle detail={subtitle}>Todas as lojas</ScreenTitle>
      <div className={accountsClass}>
        <Reconciliation totals={totals} store={null} />
        <PayrollTotal totals={totals} isClosed={stores.every((store) => store.closedAt)} />
      </div>
      <StoresTable />
      <NetworkActionBar />
    </>
  );
}
