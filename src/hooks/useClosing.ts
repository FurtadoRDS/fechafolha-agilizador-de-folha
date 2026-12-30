import { useEffect, useState } from 'react';
import type { MonthId, Months, Seller, Store } from '../types/payroll';
import { addMonths, closingMonth } from '../utils/months';
import { loadMonths, newId, saveMonths, STORAGE_KEY } from '../utils/storage';

const insertAt = <T>(items: T[], position: number, item: T): T[] => [
  ...items.slice(0, position),
  item,
  ...items.slice(position),
];

/** As folhas salvas no navegador e tudo o que dá para mudar nelas. */
export function useClosing() {
  const [months, setMonths] = useState<Months>(() => {
    const withStores = Object.entries(loadMonths()).filter(([, stores]) => stores.length > 0);
    return withStores.length > 0 ? Object.fromEntries(withStores) : { [closingMonth()]: [] };
  });
  const [isSaved, setIsSaved] = useState(true);

  useEffect(() => {
    setIsSaved(saveMonths(months));
  }, [months]);

  // Outra aba mudou a folha: acompanha, em vez de escrever por cima
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) setMonths(loadMonths());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const changeStores = (month: MonthId, change: (stores: Store[]) => Store[]) =>
    setMonths((prev) => ({ ...prev, [month]: change(prev[month] ?? []) }));

  const changeStore = (month: MonthId, storeId: string, change: (store: Store) => Store) =>
    changeStores(month, (stores) => stores.map((store) => (store.id === storeId ? change(store) : store)));

  const changeSellers = (month: MonthId, storeId: string, change: (sellers: Seller[]) => Seller[]) =>
    changeStore(month, storeId, (store) => ({ ...store, sellers: change(store.sellers) }));

  return {
    months,
    isSaved,

    addStore(month: MonthId, name: string): string {
      const id = newId('store');
      changeStores(month, (stores) => [...stores, { id, name, totalSales: null, closedAt: null, sellers: [] }]);
      return id;
    },

    updateStore(month: MonthId, storeId: string, data: Partial<Omit<Store, 'id' | 'sellers'>>) {
      changeStore(month, storeId, (store) => ({ ...store, ...data }));
    },

    removeStore(month: MonthId, storeId: string) {
      changeStores(month, (stores) => stores.filter((store) => store.id !== storeId));
    },

    /** Desfaz uma exclusão, na mesma posição. */
    restoreStore(month: MonthId, store: Store, position: number) {
      changeStores(month, (stores) => insertAt(stores, position, store));
    },

    addSeller(month: MonthId, storeId: string, data: Omit<Seller, 'id'>) {
      changeSellers(month, storeId, (sellers) => [...sellers, { id: newId('seller'), ...data }]);
    },

    updateSeller(month: MonthId, storeId: string, sellerId: string, data: Partial<Omit<Seller, 'id'>>) {
      changeSellers(month, storeId, (sellers) =>
        sellers.map((seller) => (seller.id === sellerId ? { ...seller, ...data } : seller))
      );
    },

    removeSeller(month: MonthId, storeId: string, sellerId: string) {
      changeSellers(month, storeId, (sellers) => sellers.filter((seller) => seller.id !== sellerId));
    },

    /** Desfaz uma retirada, na mesma linha. */
    restoreSeller(month: MonthId, storeId: string, seller: Seller, position: number) {
      changeSellers(month, storeId, (sellers) => insertAt(sellers, position, seller));
    },

    /** Abre o mês seguinte com as mesmas equipes, taxas e salários. Só as vendas ficam em branco. */
    openNextMonth(last: MonthId): MonthId {
      const next = addMonths(last, 1);
      setMonths((prev) => ({
        ...prev,
        [next]: prev[last].map((store) => ({
          ...store,
          totalSales: null,
          closedAt: null,
          sellers: store.sellers
            .filter((seller) => !seller.unassigned)
            .map((seller) => ({ ...seller, sales: null })),
        })),
      }));
      return next;
    },

    removeMonth(month: MonthId) {
      setMonths(({ [month]: _removed, ...others }) => others);
    },

    /** Troca o mês de uma folha que começou no mês errado. */
    renameMonth(from: MonthId, to: MonthId) {
      setMonths(({ [from]: stores, ...others }) => ({ ...others, [to]: stores }));
    },

    replaceAll(next: Months) {
      setMonths(next);
    },
  };
}

export type Closing = ReturnType<typeof useClosing>;
