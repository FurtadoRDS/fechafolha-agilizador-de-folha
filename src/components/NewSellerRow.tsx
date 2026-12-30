import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useApp } from '../hooks/useApp';
import type { Store } from '../types/payroll';
import { getDraft, setDraft } from '../utils/drafts';
import { focusNextRow, focusOn, newSellerField, rowStep, selectOnEntry } from '../utils/focus';
import { formatAmount, parseAmount, parseCommission } from '../utils/money';
import { commissionOf, missingText, storeTotals } from '../utils/payroll';
import { EMPTY_DRAFT, readDraft, tidyDraft } from '../utils/sellerDraft';
import type { SellerDraft } from '../utils/sellerDraft';
import { MAX_SELLER_LENGTH } from '../utils/storage';

/** O que falta para fechar, depois que um vendedor entrou na folha. */
export const remainingText = (difference: number): string => {
  if (difference > 0) return `${missingText(difference)}.`;
  return difference < 0 ? `Há ${formatAmount(-difference)} a mais.` : 'Sem diferença: a folha pode ser fechada.';
};

/** A última linha da tabela: digitou, apertou Enter, entrou na folha. */
export function NewSellerRow({ store }: { store: Store }) {
  const { month, addSeller, notify } = useApp();
  const [draft, setDraftState] = useState(() => getDraft(month, store.id));
  const [invalidField, setInvalidField] = useState<keyof SellerDraft | null>(null);

  const update = (next: SellerDraft) => {
    setDraft(month, store.id, next);
    setDraftState(next);
  };

  const submit = () => {
    const result = readDraft(draft, store.sellers);
    if ('problem' in result) {
      setInvalidField(result.field);
      notify({ text: result.problem, pending: true });
      focusOn(newSellerField(result.field));
      return;
    }
    addSeller(month, store.id, result.seller);
    update(EMPTY_DRAFT);
    setInvalidField(null);
    const difference = storeTotals(store).difference - (result.seller.sales ?? 0);
    const remaining = store.totalSales === null ? 'Falta digitar as vendas da loja.' : remainingText(difference);
    notify({ text: `${result.seller.name} entrou na folha. ${remaining}` });
    focusOn(newSellerField('name'));
  };

  const fieldProps = (field: keyof SellerDraft) => ({
    name: `novo-${field}`,
    autoComplete: 'off',
    value: draft[field],
    'aria-invalid': invalidField === field || undefined,
    'aria-describedby': 'recado',
    onChange: (event: { target: HTMLInputElement }) => {
      update({ ...draft, [field]: event.target.value });
      setInvalidField(null);
      notify(null);
    },
    onBlur: () => update(tidyDraft(getDraft(month, store.id), field)),
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      const step = rowStep(event);
      if (!step) return;
      event.preventDefault();
      if (event.key === 'Enter' && step === 1) submit();
      else if (step === -1) focusNextRow(event.currentTarget, step);
    },
  });

  const amountProps = (field: 'sales' | 'commission' | 'baseSalary') => ({
    ...fieldProps(field),
    ...selectOnEntry,
    inputMode: 'decimal' as const,
    className: 'field',
    'data-column': field,
  });

  const commission = parseCommission(draft.commission);
  const sales = parseAmount(draft.sales);
  const preview = commission && (sales || commission.type === 'fixed') ? commissionOf({ sales: sales ?? 0, commission }) : null;
  const cell = 'py-2 pl-(--column-gap) font-serif';

  return (
    <tr>
      <td className="py-2">
        <input
          {...fieldProps('name')}
          aria-label="Nome do novo vendedor"
          placeholder="Nome do vendedor…"
          spellCheck={false}
          maxLength={MAX_SELLER_LENGTH}
          data-column="name"
          className="field pb-0 text-left"
        />
      </td>
      <td className={cell}>
        <input {...amountProps('sales')} aria-label="Vendas do novo vendedor" placeholder="0,00" />
      </td>
      <td className={cell}>
        <input
          {...amountProps('commission')}
          aria-label="Taxa do novo vendedor, em porcentagem ou valor fixo"
          placeholder="% ou R$"
        />
      </td>
      <td className="py-2 font-serif">
        <span className="figure px-0">{preview !== null && formatAmount(preview)}</span>
      </td>
      <td className={cell}>
        <input {...amountProps('baseSalary')} aria-label="Salário base do novo vendedor" placeholder="0,00" />
      </td>
      <td className="py-2 text-right">
        <button
          type="button"
          className={`button h-8 px-3.5 ${draft.name.trim() ? 'button-primary' : ''}`}
          onClick={submit}
        >
          Lançar
        </button>
      </td>
    </tr>
  );
}
