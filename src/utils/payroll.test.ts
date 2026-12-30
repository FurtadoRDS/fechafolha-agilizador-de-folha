import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Seller, Store } from '../types/payroll.ts';
import { parseAmount, parseCommission } from './money.ts';
import { commissionOf, networkTotals, sameName, sellerTotal, storeStatus, storeTotals } from './payroll.ts';

const seller = (name: string, sales: string, rate: string, base: string): Seller => ({
  id: name,
  name,
  notes: '',
  sales: parseAmount(sales) ?? null,
  commission: parseCommission(rate) ?? null,
  baseSalary: parseAmount(base) ?? 0,
});

const store = (totalSales: string, sellers: Seller[], closedAt: string | null = null): Store => ({
  id: 'matriz',
  name: 'Matriz',
  totalSales: parseAmount(totalSales) ?? null,
  closedAt,
  sellers,
});

test('vendas × taxa + salário base', () => {
  const ana = seller('Ana', '38.450', '3%', '1.850');
  assert.equal(commissionOf(ana), 115350);
  assert.equal(sellerTotal(ana), 300350);
});

test('comissão fixa não depende das vendas', () => {
  assert.equal(sellerTotal(seller('Gerente', '', 'R$ 800', '2.600')), 340000);
});

test('arredonda a comissão em centavos, igual para venda e devolução', () => {
  assert.equal(commissionOf(seller('A', '12,50', '3%', '0')), 38); // 0,375
  assert.equal(commissionOf(seller('A', '-12,50', '3%', '0')), -38);
});

test('a soma das linhas bate com o total', () => {
  const team = [seller('A', '33,33', '1,5%', '0,01'), seller('B', '66,67', '1,5%', '0,01'), seller('C', '0,35', '1,5%', '0')];
  const totals = storeTotals(store('100,35', team));
  assert.equal(totals.payroll, team.reduce((sum, item) => sum + sellerTotal(item), 0));
  assert.equal(totals.difference, 0);
});

test('diz o que falta para a loja fechar', () => {
  const ana = seller('Ana', '100', '3%', '0');
  assert.equal(storeStatus(store('', [])).label, 'Sem lançamentos');
  assert.equal(storeStatus(store('', [ana])).label, 'Faltam as vendas da loja');
  assert.equal(storeStatus(store('130', [ana])).label, 'Faltam 30,00');
  assert.equal(storeStatus(store('101', [ana])).label, 'Falta 1,00');
  assert.equal(storeStatus(store('90', [ana])).label, '10,00 a mais');
  assert.equal(storeStatus(store('100', [ana])).kind, 'ready');
  assert.equal(storeStatus(store('100', [ana], '2026-12-30')).kind, 'closed');
});

test('soma a rede e compara nomes', () => {
  const one = store('100', [seller('Ana', '100', '3%', '10')]);
  assert.equal(networkTotals([one, one]).payroll, 2600);
  assert.equal(sameName(' Ana  Beatriz', 'ana beatriz'), true);
});
