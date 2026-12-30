import type { Seller, Store } from '../types/payroll.ts';
import { formatAmount, PERCENT_SCALE, roundCents } from './money.ts';

/** As contas da folha, sempre em centavos. */

export function commissionOf({ sales, commission }: Pick<Seller, 'sales' | 'commission'>): number {
  if (!commission) return 0;
  if (commission.type === 'fixed') return commission.value;
  return roundCents(((sales ?? 0) * commission.value) / (100 * PERCENT_SCALE));
}

export const sellerTotal = (seller: Seller): number => commissionOf(seller) + seller.baseSalary;

export interface Totals {
  sales: number | null; // vendas da loja; null enquanto ninguém digitou
  launched: number; // vendas já lançadas pelos vendedores
  commissions: number;
  baseSalaries: number;
  payroll: number; // salários base + comissões
  difference: number; // o que falta lançar; negativo quando há vendas a mais
}

const sum = <T>(items: T[], value: (item: T) => number): number =>
  items.reduce((total, item) => total + value(item), 0);

export function storeTotals(store: Store): Totals {
  const launched = sum(store.sellers, (seller) => seller.sales ?? 0);
  const commissions = sum(store.sellers, commissionOf);
  const baseSalaries = sum(store.sellers, (seller) => seller.baseSalary);
  return {
    sales: store.totalSales,
    launched,
    commissions,
    baseSalaries,
    payroll: baseSalaries + commissions,
    difference: (store.totalSales ?? 0) - launched,
  };
}

export function networkTotals(stores: Store[]): Totals {
  const totals = stores.map(storeTotals);
  return {
    sales: sum(totals, (t) => t.sales ?? 0),
    launched: sum(totals, (t) => t.launched),
    commissions: sum(totals, (t) => t.commissions),
    baseSalaries: sum(totals, (t) => t.baseSalaries),
    payroll: sum(totals, (t) => t.payroll),
    difference: sum(totals, (t) => t.difference),
  };
}

/** "Falta 1,00", mas "Faltam 30.900,00". */
export const missingText = (cents: number): string =>
  `${cents < 200 ? 'Falta' : 'Faltam'} ${formatAmount(cents)}`;

export interface StoreStatus {
  kind: 'closed' | 'ready' | 'pending' | 'empty';
  label: string;
}

export function storeStatus(store: Store, totals = storeTotals(store)): StoreStatus {
  if (store.closedAt) return { kind: 'closed', label: 'Fechada' };
  if (store.totalSales === null) {
    return totals.launched
      ? { kind: 'pending', label: 'Faltam as vendas da loja' }
      : { kind: 'empty', label: 'Sem lançamentos' };
  }
  if (totals.difference > 0) return { kind: 'pending', label: missingText(totals.difference) };
  if (totals.difference < 0) return { kind: 'pending', label: `${formatAmount(-totals.difference)} a mais` };
  return { kind: 'ready', label: 'Pronta para fechar' };
}

/** Compara nomes sem ligar para maiúsculas nem espaços sobrando. */
export const sameName = (a: string, b: string): boolean => normalizeName(a) === normalizeName(b);

export const normalizeName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
