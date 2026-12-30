import type { Seller, Store } from '../types/payroll';
import { focusAfterRender, focusOn, newSellerField, NEXT_STEP } from '../utils/focus';
import { formatAmount } from '../utils/money';
import { missingText, sameName, storeTotals } from '../utils/payroll';
import { getDraft } from '../utils/drafts';
import { isEmptyDraft } from '../utils/sellerDraft';
import { useApp } from './useApp';
import { ALL_STORES, goTo, linkTo, NEW_SELLER } from './usePath';

const UNASSIGNED = 'Venda sem vendedor';

/** O que dá para fazer com a folha de uma loja, com o recado e o "Desfazer" de cada ação. */
export function useStoreActions(store: Store) {
  const app = useApp();
  const { month, stores, notify } = app;

  return {
    removeSeller(seller: Seller) {
      const position = store.sellers.indexOf(seller);
      app.removeSeller(month, store.id, seller.id);
      notify({
        text: `${seller.name} saiu da folha.`,
        action: {
          label: 'Desfazer',
          run: () => {
            app.restoreSeller(month, store.id, seller, position);
            notify(null);
          },
        },
      });
    },

    /** Registra a sobra como uma linha própria, para a conta poder bater. */
    addUnassignedSale() {
      const { difference } = storeTotals(store);
      const current = store.sellers.find((seller) => seller.unassigned);
      if (current) {
        app.updateSeller(month, store.id, current.id, { sales: (current.sales ?? 0) + difference });
      } else {
        app.addSeller(month, store.id, {
          name: store.sellers.some((seller) => sameName(seller.name, UNASSIGNED)) ? `${UNASSIGNED} 2` : UNASSIGNED,
          notes: 'sem comissão',
          sales: difference,
          commission: { type: 'percentage', value: 0 },
          baseSalary: 0,
          unassigned: true,
        });
      }
      notify({ text: 'Diferença registrada como venda sem vendedor. A folha pode ser fechada.' });
    },

    /** Fecha a folha. Se ainda não der, explica por quê e leva até o campo. Devolve se fechou. */
    close(): boolean {
      const warn = (text: string, field: string) => {
        notify({ text, pending: true });
        focusOn(field);
        return false;
      };

      if (document.querySelector('input[aria-invalid="true"]')) {
        return warn('Corrija o campo em amarelo antes de fechar.', 'input[aria-invalid="true"]');
      }
      const draft = getDraft(month, store.id);
      if (!isEmptyDraft(draft)) {
        const who = draft.name.trim() || 'Um vendedor sem nome';
        notify({
          text: `${who} ainda não entrou na folha. Lance ou apague antes de fechar.`,
          pending: true,
          // No celular, o que foi digitado está em outra tela
          action: document.querySelector(newSellerField('name'))
            ? undefined
            : { label: 'Abrir', run: () => goTo(linkTo(month, store.id, NEW_SELLER)) },
        });
        focusOn(newSellerField('name'));
        return false;
      }
      const { sales, difference } = storeTotals(store);
      if (sales === null) return warn('Digite as vendas da loja para conferir.', '#vendas-loja');
      if (difference > 0) {
        return warn(
          `${missingText(difference)}. Lance os vendedores que faltam ou registre a diferença sem vendedor.`,
          newSellerField('name')
        );
      }
      if (difference < 0) {
        return warn(`Há ${formatAmount(-difference)} a mais. Confira as vendas da loja e dos vendedores.`, '#vendas-loja');
      }

      app.updateStore(month, store.id, { closedAt: new Date().toISOString() });
      notify(null);
      focusAfterRender(`#${NEXT_STEP}`);
      return true;
    },

    reopen() {
      app.updateStore(month, store.id, { closedAt: null });
      notify(null);
      focusAfterRender(`#${NEXT_STEP}`);
    },

    remove(monthName: string) {
      const position = stores.indexOf(store);
      app.removeStore(month, store.id);
      goTo(linkTo(month, ALL_STORES));
      notify({
        text: `${store.name} saiu de ${monthName}.`,
        action: {
          label: 'Desfazer',
          run: () => {
            app.restoreStore(month, store, position);
            goTo(linkTo(month, store.id));
            notify(null);
          },
        },
      });
    },
  };
}
