import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAmount, formatCommission, parseAmount, parseCommission } from './money.ts';

test('lê valores do jeito que se escreve no Brasil', () => {
  assert.equal(parseAmount('1.850'), 185000);
  assert.equal(parseAmount('38.450'), 3845000);
  assert.equal(parseAmount('1.234.567,89'), 123456789);
  assert.equal(parseAmount('1850'), 185000);
  assert.equal(parseAmount('1850,5'), 185050);
  assert.equal(parseAmount('R$ 1.850,00'), 185000);
  assert.equal(parseAmount('0'), 0);
});

test('lê valores colados de outros sistemas', () => {
  assert.equal(parseAmount('1850.50'), 185050);
  assert.equal(parseAmount('1,850.00'), 185000);
});

test('soma e subtrai no próprio campo', () => {
  assert.equal(parseAmount('12.000+8.350'), 2035000);
  assert.equal(parseAmount('10.000 - 250,50'), 974950);
  assert.equal(parseAmount('-1.250,00'), -125000);
  assert.equal(parseAmount('\u22121.250,00'), -125000);
});

test('separa o vazio do que não dá para entender', () => {
  assert.equal(parseAmount('  '), null);
  for (const text of ['abc', '38.45O', '12000+', '1.23.456', '1850.555', '10%']) {
    assert.equal(parseAmount(text), undefined, text);
  }
});

test('separa taxa em porcentagem de valor fixo', () => {
  assert.deepEqual(parseCommission('3'), { type: 'percentage', value: 30000 });
  assert.deepEqual(parseCommission('2,75%'), { type: 'percentage', value: 27500 });
  assert.deepEqual(parseCommission('2.5'), { type: 'percentage', value: 25000 });
  assert.deepEqual(parseCommission('1,125'), { type: 'percentage', value: 11250 });
  assert.deepEqual(parseCommission('800'), { type: 'fixed', value: 80000 });
  assert.deepEqual(parseCommission('R$ 50'), { type: 'fixed', value: 5000 });
  assert.deepEqual(parseCommission('1.850'), { type: 'fixed', value: 185000 });
  assert.equal(parseCommission(''), null);
  for (const text of ['-1', '150%', 'x', '1.125%']) assert.equal(parseCommission(text), undefined, text);
});

test('mostra o valor de volta no mesmo formato', () => {
  assert.equal(formatAmount(185000), '1.850,00');
  assert.equal(formatAmount(-125000), '\u22121.250,00');
  assert.equal(formatCommission({ type: 'percentage', value: 27500 }), '2,75%');
  assert.equal(formatCommission({ type: 'fixed', value: 80000 }), 'R$\u00a0800,00');
});
