import type { Commission } from '../types/payroll.ts';

/**
 * Leitura e formatação de valores.
 * Dinheiro fica em centavos inteiros, para a soma das linhas bater com o total.
 */

/** Uma porcentagem é guardada com quatro casas: 2,75% vira 27500. */
export const PERCENT_SCALE = 10_000;

const twoDecimals = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const upToFourDecimals = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 });

/** Arredonda para longe do zero, para uma devolução pesar o mesmo que uma venda. */
export const roundCents = (value: number): number => Math.sign(value) * Math.round(Math.abs(value));

/** Um número só, sem sinal. Devolve undefined se não der para entender. */
function parsePlainAmount(text: string): number | undefined {
  // 1850 | 1850,5 | 1.850 | 1.850,00
  const brazilian = text.match(/^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d*))?$/);
  if (brazilian) return toCents(brazilian[1].replace(/\./g, ''), brazilian[2]);

  // 1850.5 | 1850.50, vindo de outro sistema
  const dotDecimal = text.match(/^(\d+)\.(\d{1,2})$/);
  if (dotDecimal) return toCents(dotDecimal[1], dotDecimal[2]);

  // 1,850.00, no formato americano
  const american = text.match(/^(\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/);
  if (american) return toCents(american[1].replace(/,/g, ''), american[2]);

  return undefined;
}

const toCents = (integer: string, decimals = ''): number =>
  Number(integer) * 100 + Math.round(Number(`0.${decimals || '0'}`) * 100);

/**
 * Lê um valor digitado e devolve centavos.
 * "1.850" é mil oitocentos e cinquenta, e "12.000+8.350" é uma soma.
 * Devolve null se o campo estiver vazio e undefined se não der para entender.
 */
export function parseAmount(input: string): number | null | undefined {
  const text = input.replace(/r\$|\s/gi, '').replace(/\u2212/g, '-');
  if (!text) return null;

  let total = 0;
  for (const part of text.match(/[+-]?[^+-]+|[+-]/g) ?? []) {
    const value = parsePlainAmount(part.replace(/^[+-]/, ''));
    if (value === undefined) return undefined;
    total += part.startsWith('-') ? -value : value;
  }
  return total;
}

/**
 * Lê a taxa: "3" ou "3%" é porcentagem; "R$ 800", ou um número acima de 100, é valor fixo.
 * Devolve null se o campo estiver vazio e undefined se não der para entender.
 */
export function parseCommission(input: string): Commission | null | undefined {
  const text = input.replace(/\s/g, '');
  if (!text) return null;

  const percent = text.match(/^(\d{1,3})(?:,(\d{1,4})|\.(\d{1,2}))?%?$/);
  if (percent) {
    const decimals = percent[2] ?? percent[3] ?? '';
    const value = Number(percent[1]) * PERCENT_SCALE + Number(decimals.padEnd(4, '0'));
    if (value <= 100 * PERCENT_SCALE) return { type: 'percentage', value };
  }
  if (text.includes('%')) return undefined;

  const fixed = parseAmount(text);
  return fixed != null && fixed >= 0 ? { type: 'fixed', value: fixed } : undefined;
}

/** 185000 vira "1.850,00". O negativo usa o sinal de menos de verdade. */
export const formatAmount = (cents: number): string =>
  (cents < 0 ? '\u2212' : '') + twoDecimals.format(Math.abs(cents) / 100);

export const formatCurrency = (cents: number): string => `R$\u00a0${formatAmount(cents)}`;

export const formatCommission = ({ type, value }: Commission): string =>
  type === 'fixed' ? formatCurrency(value) : `${upToFourDecimals.format(value / PERCENT_SCALE)}%`;
