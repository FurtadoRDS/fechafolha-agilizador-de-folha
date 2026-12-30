import type { Seller } from '../types/payroll';
import { formatAmount, formatCommission } from './money';

/** A conta de um vendedor por extenso: "38.450,00 × 3% + 1.850,00". */
export function sellerAccount({ sales, commission, baseSalary, unassigned }: Seller): string {
  if (unassigned) return `${formatAmount(sales ?? 0)}, sem comissão`;
  const earned =
    commission?.type === 'fixed'
      ? `Comissão fixa de ${formatAmount(commission.value)}`
      : `${formatAmount(sales ?? 0)} × ${commission ? formatCommission(commission) : '0%'}`;
  return `${earned} + ${formatAmount(baseSalary)}`;
}
