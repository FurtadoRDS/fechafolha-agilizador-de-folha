import type { ReactNode } from 'react';
import { useApp } from '../hooks/useApp';
import type { Store } from '../types/payroll';
import { focusOn, newSellerField } from '../utils/focus';
import { formatAmount, formatCurrency, parseAmount } from '../utils/money';
import type { Totals } from '../utils/payroll';
import { AMOUNT_PROBLEM } from '../utils/sellerDraft';
import { AmountField } from './AmountField';

interface LineProps {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}

const Line = ({ label, children, className = 'h-9.5' }: LineProps) => (
  <tr>
    <th scope="row" className={`w-1/2 p-0 text-left font-normal ${className}`}>
      {label}
    </th>
    <td className={`w-1/2 p-0 font-serif text-amount ${className}`}>{children}</td>
  </tr>
);

const ResultLine = ({ label, children, className = 'h-15' }: LineProps) => (
  <tr>
    <th scope="row" className={`border-t border-black p-0 text-left font-semibold ${className}`}>
      {label}
    </th>
    <td
      className={`border-t border-black p-0 text-right font-serif text-result-phone leading-none font-bold whitespace-nowrap tabular-nums lg:text-result ${className}`}
    >
      {children}
    </td>
  </tr>
);

const tableClass = 'border-separate border-spacing-0';

interface ReconciliationProps {
  totals: Totals;
  store: Store | null; // null na visão de todas as lojas
  justClosed?: boolean;
  isPhone?: boolean;
}

/** A conta que decide se a folha fecha: vendas da loja menos vendas lançadas precisa dar zero. */
export function Reconciliation({ totals, store, justClosed = false, isPhone = false }: ReconciliationProps) {
  const { month, updateStore } = useApp();
  const { difference, launched, sales } = totals;
  const differs = sales !== null && difference !== 0;
  const isOpen = store !== null && !store.closedAt;

  const focusFirstSeller = () => {
    if (isPhone) (document.activeElement as HTMLElement).blur();
    else if (store?.sellers.length) focusOn('input[data-column="sales"]');
    else focusOn(newSellerField('name'));
  };

  return (
    <table aria-label="Conferência das vendas" className={`${tableClass} ${isPhone ? 'mt-2.5 w-full' : 'grow basis-[270px]'}`}>
      <tbody>
        <Line
          className={isPhone ? 'h-12' : undefined}
          label={isOpen ? <label htmlFor="vendas-loja">Vendas da loja</label> : store ? 'Vendas da loja' : 'Vendas das lojas'}
        >
          {isOpen ? (
            <AmountField
              id="vendas-loja"
              name="vendas-loja"
              className={isPhone ? 'h-11' : ''}
              text={sales === null ? '' : formatAmount(sales)}
              onEnter={focusFirstSeller}
              onCommit={(text) => {
                const totalSales = parseAmount(text);
                if (totalSales === undefined) return AMOUNT_PROBLEM;
                updateStore(month, store.id, { totalSales });
                return null;
              }}
            />
          ) : (
            <span className={`figure ${justClosed ? 'animate-settle' : ''}`}>{formatAmount(sales ?? 0)}</span>
          )}
        </Line>
        <Line label="(−) Vendas lançadas">
          <span className="figure">{formatAmount(launched)}</span>
        </Line>
        <ResultLine
          className={isPhone ? 'h-14.5' : undefined}
          label={!differs ? '(=) Diferença' : difference > 0 ? '(=) Diferença a lançar' : '(=) Lançado a mais'}
        >
          <span className={`inline-block px-(--field-padding) pt-1 pb-1.5 ${differs ? 'bg-pending' : ''}`}>
            {formatAmount(sales === null ? 0 : Math.abs(difference))}
          </span>
        </ResultLine>
      </tbody>
    </table>
  );
}

interface PayrollTotalProps {
  totals: Totals;
  isClosed: boolean;
  justClosed?: boolean;
}

export const PayrollTotal = ({ totals, isClosed, justClosed = false }: PayrollTotalProps) => (
  <table aria-label="Total da folha" className={`${tableClass} grow basis-[270px]`}>
    <tbody>
      <Line label="Salários base">
        <span className="figure pr-0">{formatAmount(totals.baseSalaries)}</span>
      </Line>
      <Line label="(+) Comissões">
        <span className="figure pr-0">{formatAmount(totals.commissions)}</span>
      </Line>
      <ResultLine label="(=) Total a pagar">
        <span className="relative inline-block pt-1 pb-1.5">
          {formatCurrency(totals.payroll)}
          {isClosed && <DoubleRule animate={justClosed} />}
        </span>
      </ResultLine>
    </tbody>
  </table>
);

/** Dois traços embaixo do total: a folha está fechada. */
const DoubleRule = ({ animate }: { animate: boolean }) => (
  <>
    <span aria-hidden className={`absolute inset-x-0 -bottom-1 h-0.5 origin-left bg-black ${animate ? 'animate-rule-first' : ''}`} />
    <span aria-hidden className={`absolute inset-x-0 -bottom-[9px] h-0.5 origin-left bg-black ${animate ? 'animate-rule-second' : ''}`} />
  </>
);
