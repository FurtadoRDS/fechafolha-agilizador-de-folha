import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, closingMonth, longDate, monthLabel, parsePeriod, paymentDeadline } from './months.ts';

const plain = (date: Date) => longDate(date).replace(/\u00a0/g, ' ');

test('passa de um mês ao outro na virada do ano', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(monthLabel('2026-03'), 'Março de 2026');
});

test('até o dia 10, a folha ainda é a do mês anterior', () => {
  assert.equal(closingMonth(new Date(2027, 0, 5)), '2026-12');
  assert.equal(closingMonth(new Date(2026, 11, 30)), '2026-12');
});

test('calcula o quinto dia útil, com sábado e sem feriado', () => {
  assert.equal(plain(paymentDeadline('2026-12')), '7 de janeiro de 2027'); // 1º é feriado, 2 é sábado
  assert.equal(plain(paymentDeadline('2026-10')), '7 de novembro de 2026'); // Finados numa segunda
  assert.equal(plain(paymentDeadline('2026-03')), '7 de abril de 2026'); // Sexta-feira Santa no dia 3
  assert.equal(plain(paymentDeadline('2026-04')), '7 de maio de 2026'); // Dia do Trabalho
  assert.equal(plain(paymentDeadline('2027-02')), '5 de março de 2027');
});

test('entende o período escrito à mão na versão antiga', () => {
  const savedAt = new Date(2026, 11, 3);
  for (const text of ['Outubro/2026', 'Outubro / 2026', 'OUTUBRO DE 2026', 'out/26', '10/2026', '10-26', '2026-10', 'Outubro']) {
    assert.equal(parsePeriod(text, savedAt), '2026-10', text);
  }
  assert.equal(parsePeriod('março 2026', savedAt), '2026-03');
  assert.equal(parsePeriod('Dezembro', new Date(2027, 0, 4)), '2026-12');
  assert.equal(parsePeriod('', savedAt), null);
  assert.equal(parsePeriod('fechamento', savedAt), null);
});
