import { useApp } from '../../hooks/useApp';
import { NEW_SELLER, RECEIPTS } from '../../hooks/usePath';
import type { Store } from '../../types/payroll';
import { FirstStore } from '../FirstStore';
import { Receipts } from '../Receipts';
import { PhoneHeader } from './PhoneHeader';
import { PhoneNetwork } from './PhoneNetwork';
import { PhoneSellerForm } from './PhoneSellerForm';
import { PhoneStore } from './PhoneStore';

interface PhoneLayoutProps {
  store: Store | null; // null em todas as lojas
  detail: string;
}

/** Uma coluna, com uma tela para cada tarefa. Vale também para tablet em pé e para zoom alto. */
export function PhoneLayout({ store, detail }: PhoneLayoutProps) {
  const { month, stores } = useApp();
  return (
    <div className="flex min-h-dvh flex-col">
      <PhoneHeader />
      <PhoneScreen key={`${month}/${store?.id}/${detail}`} store={store} detail={detail} hasStores={stores.length > 0} />
    </div>
  );
}

function PhoneScreen({ store, detail, hasStores }: PhoneLayoutProps & { hasStores: boolean }) {
  const { stores } = useApp();

  if (!hasStores) {
    return (
      <main className="px-(--phone-gutter)">
        <FirstStore isPhone />
      </main>
    );
  }
  if (detail === RECEIPTS && (store ? store.closedAt : stores.some((item) => item.closedAt))) {
    return (
      <main className="flex grow flex-col px-(--phone-gutter) pt-1.5">
        <Receipts isPhone store={store} />
      </main>
    );
  }
  if (!store) return <PhoneNetwork />;

  const seller = store.sellers.find((item) => item.id === detail) ?? null;
  if (!store.closedAt && (seller || detail === NEW_SELLER)) return <PhoneSellerForm store={store} seller={seller} />;
  return <PhoneStore store={store} />;
}
