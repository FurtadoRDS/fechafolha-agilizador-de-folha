import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useApp } from '../hooks/useApp';
import { useStoreActions } from '../hooks/useStoreActions';
import type { Seller, Store } from '../types/payroll';
import { formatAmount, formatCommission, parseAmount, parseCommission } from '../utils/money';
import { commissionOf, sameName, sellerTotal } from '../utils/payroll';
import { AMOUNT_PROBLEM, COMMISSION_PROBLEM, joinNotes, nameProblem, splitNotes } from '../utils/sellerDraft';
import { MAX_SELLER_LENGTH } from '../utils/storage';
import { AmountField } from './AmountField';
import { NewSellerRow } from './NewSellerRow';

const COLUMNS = [
  { label: 'Vendedor', className: 'w-1/4 text-left' },
  { label: 'Vendas', className: 'w-[17%] pr-(--field-padding) text-right' },
  { label: '(×) Taxa', className: 'w-[17%] pr-(--field-padding) text-right' },
  { label: '(=)\u00a0Comissão', className: 'w-[13%] text-right' },
  { label: '(+)\u00a0Salário base', className: 'w-[16%] pr-(--field-padding) text-right' },
  { label: '(=)\u00a0A\u00a0receber', className: 'w-[12%] text-right' },
];

/** A tabela é o próprio formulário: cada linha é a conta de um vendedor. */
export function SellersTable({ store, justClosed }: { store: Store; justClosed: boolean }) {
  const { month } = useApp();
  return (
    <table aria-label="Vendedores" className="ledger mt-8.5">
      <thead>
        <tr>
          {COLUMNS.map(({ label, className }) => (
            <th key={label} scope="col" className={className}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {store.sellers.map((seller) =>
          store.closedAt ? (
            <ClosedRow key={seller.id} seller={seller} justClosed={justClosed} />
          ) : (
            <SellerRow key={seller.id} seller={seller} store={store} />
          )
        )}
        {!store.closedAt && <NewSellerRow key={`${month}/${store.id}`} store={store} />}
      </tbody>
    </table>
  );
}

const inputCell = 'py-[5px] pl-(--column-gap) font-serif';
const figureCell = 'py-[5px] font-serif';

function ClosedRow({ seller, justClosed }: { seller: Seller; justClosed: boolean }) {
  const settle = justClosed ? 'animate-settle' : '';
  return (
    <tr>
      <th scope="row" className="py-[5px] text-left">
        <div className="flex min-h-8 items-center pr-9 font-semibold">
          <SellerName seller={seller} />
        </div>
      </th>
      <td className={inputCell}>
        <span className={`figure ${settle}`}>{seller.sales === null ? '' : formatAmount(seller.sales)}</span>
      </td>
      <td className={inputCell}>
        <span className={`figure ${settle}`}>{seller.commission && formatCommission(seller.commission)}</span>
      </td>
      <td className={figureCell}>
        <span className="figure px-0">{formatAmount(commissionOf(seller))}</span>
      </td>
      <td className={inputCell}>
        <span className={`figure ${settle}`}>{formatAmount(seller.baseSalary)}</span>
      </td>
      <td className={figureCell}>
        <span className="figure px-0 font-bold">{formatAmount(sellerTotal(seller))}</span>
      </td>
    </tr>
  );
}

export const SellerName = ({ seller }: { seller: Seller }) => (
  <span className="wrap-anywhere">
    {seller.name}
    {seller.notes && <span className="font-normal text-muted"> ({seller.notes})</span>}
  </span>
);

function SellerRow({ seller, store }: { seller: Seller; store: Store }) {
  const { month, updateSeller } = useApp();
  const { removeSeller } = useStoreActions(store);
  const [isRenaming, setIsRenaming] = useState(false);
  const nameButton = useRef<HTMLButtonElement>(null);
  const isRepeated = store.sellers.some((other) => other.id !== seller.id && sameName(other.name, seller.name));

  const commitAmount = (field: 'sales' | 'baseSalary') => (text: string) => {
    const amount = parseAmount(text);
    if (amount === undefined) return AMOUNT_PROBLEM;
    updateSeller(month, store.id, seller.id, field === 'sales' ? { sales: amount } : { baseSalary: amount ?? 0 });
    return null;
  };

  const commitCommission = (text: string) => {
    const commission = parseCommission(text);
    if (!commission) return COMMISSION_PROBLEM;
    updateSeller(month, store.id, seller.id, { commission });
    return null;
  };

  return (
    <tr className="group">
      <th scope="row" className="py-[5px] text-left">
        <div className="relative flex min-h-8 items-center pr-9">
          {isRenaming ? (
            <NameField
              seller={seller}
              store={store}
              onDone={(byKeyboard) => {
                setIsRenaming(false);
                if (byKeyboard) requestAnimationFrame(() => nameButton.current?.focus());
              }}
            />
          ) : (
            <>
              <button
                ref={nameButton}
                type="button"
                aria-label={`Editar nome de ${seller.name}`}
                className="min-h-8 min-w-11 text-left font-semibold underline-offset-3 hover:underline"
                onClick={() => setIsRenaming(true)}
              >
                <SellerName seller={seller} />
                {isRepeated && (
                  <>
                    {' '}
                    <span className="bg-pending px-1 text-support font-normal whitespace-nowrap">nome repetido</span>
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label={`Tirar ${seller.name} da folha`}
                className="absolute right-1 flex size-7 items-center justify-center rounded-control bg-white hover:bg-field-hover hoverable:opacity-0 hoverable:group-hover:opacity-100 hoverable:focus-visible:opacity-100"
                onClick={() => removeSeller(seller)}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" />
                </svg>
              </button>
            </>
          )}
        </div>
      </th>
      <td className={inputCell}>
        <AmountField
          name="vendas"
          aria-label={`Vendas de ${seller.name}`}
          column="sales"
          text={seller.sales === null ? '' : formatAmount(seller.sales)}
          onCommit={commitAmount('sales')}
        />
      </td>
      <td className={inputCell}>
        <AmountField
          name="taxa"
          aria-label={`Taxa de ${seller.name}`}
          column="commission"
          placeholder="% ou R$"
          text={seller.commission ? formatCommission(seller.commission) : ''}
          onCommit={commitCommission}
        />
      </td>
      <td className={figureCell}>
        <span className="figure px-0">{formatAmount(commissionOf(seller))}</span>
      </td>
      <td className={inputCell}>
        <AmountField
          name="base"
          aria-label={`Salário base de ${seller.name}`}
          column="baseSalary"
          text={formatAmount(seller.baseSalary)}
          onCommit={commitAmount('baseSalary')}
        />
      </td>
      <td className={figureCell}>
        <span className="figure px-0 font-bold">{formatAmount(sellerTotal(seller))}</span>
      </td>
    </tr>
  );
}

interface NameFieldProps {
  seller: Seller;
  store: Store;
  onDone: (byKeyboard: boolean) => void;
}

/** Edita o nome no lugar. A observação vai entre parênteses. */
function NameField({ seller, store, onDone }: NameFieldProps) {
  const { month, updateSeller, notify } = useApp();
  const [text, setText] = useState(joinNotes(seller));
  const [isInvalid, setIsInvalid] = useState(false);

  const commit = (byKeyboard: boolean) => {
    const { name, notes } = splitNotes(text);
    const problem = name ? nameProblem(name, store.sellers, seller.id) : null; // vazio: fica o nome de antes
    if (problem) {
      setIsInvalid(true);
      notify({ text: problem, pending: true });
      return;
    }
    if (name) updateSeller(month, store.id, seller.id, { name, notes });
    onDone(byKeyboard);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') commit(true);
    if (event.key !== 'Escape') return;
    if (isInvalid) notify(null);
    onDone(true);
  };

  return (
    <input
      autoFocus
      name="nome"
      aria-label={`Nome de ${seller.name}`}
      data-column="name"
      autoComplete="off"
      spellCheck={false}
      maxLength={MAX_SELLER_LENGTH}
      className="field pb-0 text-left font-semibold"
      value={text}
      aria-invalid={isInvalid || undefined}
      aria-describedby="recado"
      onChange={(event) => {
        setText(event.target.value);
        setIsInvalid(false);
        notify(null);
      }}
      onBlur={() => commit(false)}
      onKeyDown={onKeyDown}
    />
  );
}
