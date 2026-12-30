import { useEffect, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { useApp } from '../../hooks/useApp';
import { goBackTo, goTo, linkTo } from '../../hooks/usePath';
import { useStoreActions } from '../../hooks/useStoreActions';
import type { Seller, Store } from '../../types/payroll';
import { findDraft, setDraft } from '../../utils/drafts';
import { focusOn, newSellerField, selectOnEntry } from '../../utils/focus';
import { formatAmount, parseAmount, parseCommission } from '../../utils/money';
import { commissionOf, missingText, storeTotals } from '../../utils/payroll';
import { EMPTY_DRAFT, joinNotes, readDraft, splitNotes, tidyDraft, toDraft } from '../../utils/sellerDraft';
import type { SellerDraft } from '../../utils/sellerDraft';
import { MAX_NAME_LENGTH, MAX_SELLER_LENGTH } from '../../utils/storage';
import { BackLink } from '../BackLink';
import { remainingText } from '../NewSellerRow';
import { ScreenTitle } from '../ScreenTitle';

/** No celular, a observação tem um campo só dela. */
type Fields = SellerDraft & { notes: string };

const split = (draft: SellerDraft): Fields => ({ ...draft, ...splitNotes(draft.name) });

const join = ({ notes, ...draft }: Fields): SellerDraft => ({
  ...draft,
  name: joinNotes({ name: draft.name, notes: notes.replace(/[()]/g, '').trim() }),
});

const ENTER_ORDER: (keyof SellerDraft)[] = ['name', 'sales', 'commission', 'baseSalary'];

interface PhoneSellerFormProps {
  store: Store;
  seller: Seller | null; // null para um vendedor novo
}

/** Um vendedor por tela, com a conta dele inteira à vista. */
export function PhoneSellerForm({ store, seller }: PhoneSellerFormProps) {
  const { month, message, addSeller, updateSeller, notify } = useApp();
  const { removeSeller } = useStoreActions(store);
  const [fields, setFields] = useState<Fields>(() =>
    split(findDraft(month, store.id, seller?.id) ?? (seller ? toDraft(seller) : EMPTY_DRAFT))
  );
  const [invalidField, setInvalidField] = useState<keyof SellerDraft | null>(null);
  const storeLink = linkTo(month, store.id);

  useEffect(() => {
    // Vendedor novo: a tela só serve para digitar, então o teclado já abre
    if (!seller) focusOn(newSellerField('name'));
  }, [seller]);

  useUnsavedFields(fields, store, seller);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = readDraft(join(fields), store.sellers, seller?.id);
    if ('problem' in result) {
      setInvalidField(result.field);
      notify({ text: result.problem, pending: true });
      focusOn(newSellerField(result.field));
      return;
    }

    const { name, sales } = result.seller;
    if (seller) {
      updateSeller(month, store.id, seller.id, result.seller);
      setFields(split(toDraft({ ...seller, ...result.seller })));
      await goBackTo(storeLink);
      notify({ text: `Conta de ${name} atualizada.` });
      return;
    }

    addSeller(month, store.id, result.seller);
    setFields(split(EMPTY_DRAFT));
    setInvalidField(null);
    const difference = storeTotals(store).difference - (sales ?? 0);
    if (store.totalSales !== null && difference === 0) {
      await goBackTo(storeLink); // com este a conta bateu: volta para a loja, onde dá para fechar
      notify({ text: `${name} entrou na folha. ${remainingText(0)}` });
      return;
    }
    notify({ text: `${name} entrou na folha.${store.totalSales === null ? '' : ` ${remainingText(difference)}`}` });
    focusOn(newSellerField('name'));
  };

  const fieldProps = (field: keyof SellerDraft) => ({
    id: `campo-${field}`,
    name: `novo-${field}`,
    autoComplete: 'off',
    enterKeyHint: field === 'baseSalary' ? ('done' as const) : ('next' as const),
    value: fields[field],
    'aria-invalid': invalidField === field || undefined,
    'aria-describedby': 'recado',
    onChange: (event: { target: HTMLInputElement }) => {
      setFields({ ...fields, [field]: event.target.value });
      setInvalidField(null);
      notify(null);
    },
    onBlur: () => setFields((prev) => ({ ...prev, ...tidyDraft(prev, field) })),
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      const next = ENTER_ORDER[ENTER_ORDER.indexOf(field) + 1];
      if (event.key !== 'Enter' || !next) return;
      event.preventDefault();
      focusOn(newSellerField(next));
    },
  });

  const amountProps = (field: 'sales' | 'commission' | 'baseSalary') => ({
    ...fieldProps(field),
    ...selectOnEntry,
    inputMode: 'decimal' as const,
    className: 'field h-12',
  });

  const sales = parseAmount(fields.sales) ?? null;
  const commission = commissionOf({ sales, commission: parseCommission(fields.commission) ?? null });
  const total = commission + (parseAmount(fields.baseSalary) ?? 0);
  const remaining = storeTotals(store).difference - (sales ?? 0);
  const hint = seller
    ? 'O total da loja muda quando você salvar.'
    : store.totalSales === null
      ? 'Digite as vendas da loja depois, para conferir.'
      : remaining === 0
        ? 'Com este, a conta fecha.'
        : remaining > 0
          ? `Depois deste, ${missingText(remaining).toLowerCase()}.`
          : `Este passa ${formatAmount(-remaining)} das vendas da loja.`;

  return (
    <form className="flex grow flex-col" onSubmit={onSubmit}>
      <main className="grow px-(--phone-gutter) pt-1.5 pb-2">
        <BackLink href={storeLink}>{store.name}</BackLink>
        <ScreenTitle>{seller ? 'Editar vendedor' : 'Novo vendedor'}</ScreenTitle>
        <label className="mt-4.5 grid gap-1.5">
          Nome
          <input
            {...fieldProps('name')}
            spellCheck={false}
            maxLength={MAX_NAME_LENGTH}
            className="field h-12 px-3 pb-0 text-left text-action"
          />
        </label>
        <table aria-label="Conta do vendedor" className="mt-4 w-full border-separate border-spacing-0">
          <tbody>
            <AccountLine label="Vendas" htmlFor="campo-sales">
              <input {...amountProps('sales')} placeholder="0,00" />
            </AccountLine>
            <AccountLine label="Taxa" sign="(×) " htmlFor="campo-commission">
              <input {...amountProps('commission')} placeholder="% ou R$" />
            </AccountLine>
            <AccountLine label="(=) Comissão" className="h-11.5 border-t border-black">
              <span className="figure">{formatAmount(commission)}</span>
            </AccountLine>
            <AccountLine label="Salário base" sign="(+) " htmlFor="campo-baseSalary">
              <input {...amountProps('baseSalary')} placeholder="0,00" />
            </AccountLine>
            <tr>
              <th scope="row" className="h-15 border-t border-black p-0 text-left font-semibold">
                (=) A receber
              </th>
              <td className="h-15 border-t border-black px-(--field-padding) py-0 text-right font-serif text-result-phone font-bold whitespace-nowrap tabular-nums">
                {formatAmount(total)}
              </td>
            </tr>
          </tbody>
        </table>
        <label className="mt-3 grid gap-1.5">
          Observação (opcional)
          <input
            name="observacao"
            autoComplete="off"
            maxLength={MAX_SELLER_LENGTH - MAX_NAME_LENGTH}
            className="field h-12 px-3 pb-0 text-left text-action"
            value={fields.notes}
            onChange={(event) => setFields({ ...fields, notes: event.target.value })}
          />
        </label>
        {seller && (
          <button
            type="button"
            className="link mt-2.5 min-h-11"
            onClick={async () => {
              setFields(split(toDraft(seller)));
              await goBackTo(storeLink);
              removeSeller(seller);
            }}
          >
            Tirar da folha
          </button>
        )}
      </main>
      <div className="sticky bottom-0 grid gap-3 border-t border-black bg-white px-(--phone-gutter) pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
        <p id="recado" className="text-support text-pretty">
          <span role="status" className={message?.pending ? 'pending' : ''}>
            {message?.text}
          </span>
          {!message && hint}
        </p>
        <button type="submit" className="button button-primary h-13 text-action">
          {seller ? 'Salvar' : 'Lançar'}
        </button>
      </div>
    </form>
  );
}

/** Guarda o que foi digitado e, se a pessoa sair sem salvar uma alteração, avisa na tela seguinte. */
function useUnsavedFields(fields: Fields, store: Store, seller: Seller | null) {
  const { month, notify } = useApp();
  const draft = join(fields);
  const isChanged = JSON.stringify(draft) !== JSON.stringify(seller ? toDraft(seller) : EMPTY_DRAFT);

  useEffect(() => {
    setDraft(month, store.id, isChanged ? draft : null, seller?.id);
  });

  useEffect(() => {
    if (!seller) return; // o vendedor novo não some: fechar a folha confere se ele ficou pela metade
    const link = linkTo(month, store.id, seller.id);
    return () => {
      if (!findDraft(month, store.id, seller.id) || window.location.hash === link) return;
      notify({
        text: `A alteração em ${seller.name} não foi salva.`,
        pending: true,
        action: { label: 'Abrir', run: () => goTo(link) },
      });
    };
  }, []);
}

interface AccountLineProps {
  label: string;
  sign?: string; // o sinal da conta, que o leitor de tela não precisa ler
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

const AccountLine = ({ label, sign, htmlFor, className = 'h-13.5', children }: AccountLineProps) => (
  <tr>
    <th scope="row" className={`w-1/2 p-0 text-left font-normal ${className}`}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="block py-3">
          {sign && <span aria-hidden>{sign}</span>}
          {label}
        </label>
      ) : (
        label
      )}
    </th>
    <td className={`w-1/2 p-0 font-serif text-amount ${className}`}>{children}</td>
  </tr>
);
