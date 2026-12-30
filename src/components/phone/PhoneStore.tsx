import { useState } from 'react';
import { useApp } from '../../hooks/useApp';
import { ALL_STORES, goTo, linkTo, NEW_SELLER } from '../../hooks/usePath';
import { useStoreActions } from '../../hooks/useStoreActions';
import type { Seller, Store } from '../../types/payroll';
import { sellerAccount } from '../../utils/account';
import { focusAfterRender } from '../../utils/focus';
import { formatAmount } from '../../utils/money';
import { longDate, monthLabel, monthName, paymentDeadline } from '../../utils/months';
import { sameName, sellerTotal, storeStatus, storeTotals } from '../../utils/payroll';
import { Reconciliation } from '../Accounts';
import { BackLink } from '../BackLink';
import { EditStoreForm } from '../EditStoreForm';
import { ScreenTitle } from '../ScreenTitle';
import { SellerName } from '../SellersTable';
import { PhoneAction, PhoneBar, PhoneSend } from './PhoneBar';

/** A folha de uma loja, no celular. Cada vendedor abre numa tela própria. */
export function PhoneStore({ store }: { store: Store }) {
  const { month } = useApp();
  const { addUnassignedSale, close, reopen } = useStoreActions(store);
  const [isEditing, setIsEditing] = useState(false);
  const totals = storeTotals(store);
  const isReady = storeStatus(store, totals).kind === 'ready';
  const isOpen = store.closedAt === null;
  const newSellerLink = linkTo(month, store.id, NEW_SELLER);

  return (
    <>
      <main className="grow px-(--phone-gutter) pt-1.5 pb-2">
        <div className="flex items-center justify-between gap-4">
          <BackLink href={linkTo(month, ALL_STORES)}>Todas as lojas</BackLink>
          {!isEditing && (
            <button id="editar-loja" type="button" className="link min-h-11 shrink-0" onClick={() => setIsEditing(true)}>
              Editar loja
            </button>
          )}
        </div>
        {isEditing ? (
          <EditStoreForm
            isPhone
            store={store}
            onDone={() => {
              setIsEditing(false);
              focusAfterRender('#editar-loja');
            }}
          />
        ) : (
          <ScreenTitle detail={<PhoneDeadline />}>{store.name}</ScreenTitle>
        )}
        <Reconciliation isPhone totals={totals} store={store} />
        {store.sellers.length === 0 ? (
          <p className="mt-3 text-muted">Digite as vendas da loja e depois lance cada vendedor.</p>
        ) : (
          <ul aria-label="Vendedores" className="mt-2 border-t border-black">
            {store.sellers.map((seller) => (
              <SellerItem key={seller.id} seller={seller} store={store} />
            ))}
          </ul>
        )}
        {isOpen && totals.sales !== null && totals.difference > 0 && (
          <button type="button" className="link mt-0.5 min-h-11 text-left" onClick={addUnassignedSale}>
            Lançar {formatAmount(totals.difference)} sem vendedor
          </button>
        )}
        {isReady && (
          <a href={newSellerLink} className="link mt-0.5 inline-flex min-h-11 items-center">
            Lançar outro vendedor
          </a>
        )}
      </main>
      <PhoneBar
        payroll={totals.payroll}
        isClosed={!isOpen}
        hint={
          store.closedAt
            ? { text: `Fechada em ${longDate(new Date(store.closedAt))}.`, action: { label: 'Reabrir', run: reopen } }
            : undefined
        }
      >
        {!isOpen ? (
          <PhoneSend store={store} label="Enviar a folha" isPrimary />
        ) : isReady ? (
          <PhoneAction onClick={close}>Fechar {monthName(month).toLowerCase()}</PhoneAction>
        ) : (
          <PhoneAction onClick={() => goTo(newSellerLink)}>Lançar vendedor</PhoneAction>
        )}
      </PhoneBar>
    </>
  );
}

export function PhoneDeadline() {
  const { month } = useApp();
  return (
    <>
      {monthLabel(month)}, para pagar até {longDate(paymentDeadline(month), { year: false })}.
    </>
  );
}

function SellerItem({ seller, store }: { seller: Seller; store: Store }) {
  const { month } = useApp();
  const isOpen = store.closedAt === null;
  const isRepeated =
    isOpen && store.sellers.some((other) => other.id !== seller.id && sameName(other.name, seller.name));

  const content = (
    <>
      <span className="font-semibold">
        <SellerName seller={seller} />
        {isRepeated && (
          <>
            {' '}
            <span className="bg-pending px-1 text-support font-normal whitespace-nowrap">nome repetido</span>
          </>
        )}
      </span>
      <span className="font-serif font-bold tabular-nums">{formatAmount(sellerTotal(seller))}</span>
      <span className="col-span-full font-serif text-support leading-[21px] text-muted tabular-nums">
        {sellerAccount(seller)}
      </span>
    </>
  );
  const className = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 pt-[7px] pb-2';

  return (
    <li className="border-b border-hairline">
      {isOpen ? (
        <a href={linkTo(month, store.id, seller.id)} className={`${className} hover:bg-field`}>
          {content}
        </a>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}
