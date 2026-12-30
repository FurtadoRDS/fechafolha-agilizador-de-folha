import { useState } from 'react';
import { useApp } from '../../hooks/useApp';
import { linkTo } from '../../hooks/usePath';
import { focusAfterRender } from '../../utils/focus';
import { formatAmount } from '../../utils/money';
import { networkTotals, storeStatus, storeTotals } from '../../utils/payroll';
import { Reconciliation } from '../Accounts';
import { useNetworkHint } from '../ActionBar';
import { BackupLinks } from '../BackupLinks';
import { ScreenTitle } from '../ScreenTitle';
import { StoreForm } from '../StoreForm';
import { StoreStatusLabel } from '../StoreStatusLabel';
import { PhoneBar, PhoneSend } from './PhoneBar';
import { PhoneDeadline } from './PhoneStore';

/** Todas as lojas do mês, no celular. */
export function PhoneNetwork() {
  const { month, stores } = useApp();
  const [isAdding, setIsAdding] = useState(false);
  const hint = useNetworkHint();
  const totals = networkTotals(stores);
  const closed = stores.filter((store) => store.closedAt).length;
  const allClosed = closed === stores.length;

  return (
    <>
      <main className="grow px-(--phone-gutter) pt-5 pb-2">
        <ScreenTitle detail={<PhoneDeadline />}>Todas as lojas</ScreenTitle>
        <Reconciliation isPhone totals={totals} store={null} />
        <ul aria-label="Lojas" className="mt-2 border-t border-black">
          {stores.map((store) => {
            const storeSums = storeTotals(store);
            return (
              <li key={store.id} className="border-b border-hairline">
                <a
                  href={linkTo(month, store.id)}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-[5px] pt-3 pb-[13px] hover:bg-field"
                >
                  <span className="font-semibold wrap-anywhere">{store.name}</span>
                  <span
                    className={`border-b-3 border-double font-serif font-bold tabular-nums ${
                      store.closedAt ? 'border-black' : 'border-transparent'
                    }`}
                  >
                    {formatAmount(storeSums.payroll)}
                  </span>
                  <span className="col-span-full text-support">
                    <StoreStatusLabel status={storeStatus(store, storeSums)} className="text-muted" />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
        {isAdding ? (
          <StoreForm
            className="mt-4.5 grid gap-3"
            fieldClassName="h-12 px-3 pb-0 text-action"
            buttonClassName="h-12 flex-1"
            onDone={() => {
              setIsAdding(false);
              focusAfterRender('#adicionar-loja');
            }}
          />
        ) : (
          <button id="adicionar-loja" type="button" className="link mt-0.5 min-h-11" onClick={() => setIsAdding(true)}>
            Adicionar loja
          </button>
        )}
        <BackupLinks className="mt-3.5 mb-2" />
      </main>
      <PhoneBar payroll={totals.payroll} isClosed={allClosed} hint={allClosed ? hint : undefined}>
        {closed > 0 && (
          <PhoneSend store={null} label={allClosed ? 'Enviar a folha' : 'Enviar lojas fechadas'} isPrimary={allClosed} />
        )}
      </PhoneBar>
    </>
  );
}
