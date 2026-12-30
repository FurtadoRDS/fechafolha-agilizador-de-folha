import { useApp } from '../hooks/useApp';
import { linkTo } from '../hooks/usePath';
import { formatAmount } from '../utils/money';
import { storeStatus, storeTotals } from '../utils/payroll';
import { StoreStatusLabel } from './StoreStatusLabel';

const COLUMNS = [
  { label: 'Loja', className: 'w-[24%] pr-3 text-left' },
  { label: 'Situação', className: 'w-[22%] pr-3 text-left' },
  { label: 'Vendas', className: 'w-[14%] text-right' },
  { label: 'Comissões', className: 'w-[13%] text-right' },
  { label: 'Salários', className: 'w-[13%] text-right' },
  { label: 'A pagar', className: 'w-[14%] text-right' },
];

/** Todas as lojas do mês, uma por linha. */
export function StoresTable() {
  const { month, stores } = useApp();
  const amountCell = 'pt-[9px] pb-2.5 text-right font-serif tabular-nums';

  return (
    <table aria-label="Lojas do mês" className="ledger mt-8.5">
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
        {stores.map((store) => {
          const totals = storeTotals(store);
          return (
            <tr key={store.id}>
              <th scope="row" className="pt-[9px] pr-3 pb-2.5 text-left">
                <a href={linkTo(month, store.id)} className="link inline-flex min-h-7 min-w-11 items-center font-semibold wrap-anywhere">
                  {store.name}
                </a>
              </th>
              <td className="pt-[9px] pr-3 pb-2.5">
                <StoreStatusLabel status={storeStatus(store, totals)} className="text-muted" />
              </td>
              <td className={amountCell}>{totals.sales !== null && formatAmount(totals.sales)}</td>
              <td className={amountCell}>{formatAmount(totals.commissions)}</td>
              <td className={amountCell}>{formatAmount(totals.baseSalaries)}</td>
              <td className={amountCell}>
                <span
                  className={`border-b-3 border-double font-bold ${store.closedAt ? 'border-black' : 'border-transparent'}`}
                >
                  {formatAmount(totals.payroll)}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
