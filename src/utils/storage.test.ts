import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sellerTotal, storeTotals } from './payroll.ts';
import { fromBackup, fromOldVersion, readMonths, toBackup } from './storage.ts';

const oldSeller = {
  id: 'seller_1',
  name: 'Ana Beatriz Ramos',
  salesAmount: 38450,
  baseSalary: 1850,
  commissionType: 'percentage',
  commissionRate: 2.75,
  commissionAmount: 1057.375,
  totalSalary: 2907.375,
  notes: 'férias',
  createdAt: '2026-11-03T12:00:00.000Z',
};
const oldStore = {
  id: 'store_1',
  name: 'Matriz',
  totalSales: 38450,
  period: 'Outubro/2026',
  sellers: [oldSeller],
  updatedAt: '2026-11-03T12:00:00.000Z',
};

test('traz a folha da versão antiga para o mês certo, em centavos', () => {
  const months = fromOldVersion([
    oldStore,
    { ...oldStore, id: 'store_2', name: 'matriz ', period: 'nov/26', totalSales: 0 },
    { ...oldStore, id: 'store_3', name: 'Praia', period: undefined },
  ]);
  assert.deepEqual(Object.keys(months).sort(), ['2026-10', '2026-11']);

  const [matriz, praia] = months['2026-10'];
  assert.equal(praia.name, 'Praia'); // sem período, vale a data em que foi salva: começo de novembro
  assert.equal(matriz.sellers[0].notes, 'férias');
  assert.equal(sellerTotal(matriz.sellers[0]), 290738);
  assert.equal(storeTotals(matriz).difference, 0);

  assert.equal(months['2026-11'][0].id, 'store_1'); // a mesma loja, em outro mês
  assert.equal(months['2026-11'][0].totalSales, null);
});

test('não quebra com dados tortos', () => {
  assert.deepEqual(fromOldVersion(null), {});
  assert.deepEqual(fromOldVersion([null, 3, 'x']), {});
  assert.equal(readMonths({ dezembro: [] }), null);
  assert.equal(readMonths([]), null);

  const [store] = readMonths({ '2026-12': [{ name: 7, totalSales: 'x', sellers: [{ sales: 1.5, commission: { type: 'x' } }] }] })!['2026-12'];
  assert.equal(store.name, 'Loja sem nome');
  assert.equal(store.totalSales, null);
  assert.deepEqual([store.sellers[0].sales, store.sellers[0].commission, store.sellers[0].baseSalary], [null, null, 0]);
});

test('a cópia abre igual ao que foi salvo', () => {
  const months = fromOldVersion([oldStore]);
  assert.deepEqual(fromBackup(toBackup(months)), months);
  assert.equal(fromBackup('{"lojas":[]}'), null);
  assert.equal(fromBackup('isto não é uma cópia'), null);
});
