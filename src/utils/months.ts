import type { MonthId } from '../types/payroll.ts';

const NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const FIXED_HOLIDAYS = ['1/1', '21/4', '1/5', '7/9', '12/10', '2/11', '15/11', '20/11', '25/12'];

const split = (id: MonthId): [year: number, month: number] => {
  const [year, month] = id.split('-').map(Number);
  return [year, month];
};

export const monthId = (year: number, month: number): MonthId => `${year}-${String(month).padStart(2, '0')}`;

export const isMonthId = (text: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(text);

export function addMonths(id: MonthId, amount: number): MonthId {
  const [year, month] = split(id);
  const date = new Date(year, month - 1 + amount, 1);
  return monthId(date.getFullYear(), date.getMonth() + 1);
}

/** "Dezembro" */
export const monthName = (id: MonthId): string => NAMES[split(id)[1] - 1];

/** "Dezembro de 2026" */
export const monthLabel = (id: MonthId): string => `${monthName(id)} de ${split(id)[0]}`;

/** Até o dia 10 ainda se fecha a folha do mês anterior. */
export function closingMonth(today = new Date()): MonthId {
  const current = monthId(today.getFullYear(), today.getMonth() + 1);
  return today.getDate() <= 10 ? addMonths(current, -1) : current;
}

/** "1º de dezembro de 2026" */
export function longDate(date: Date, { year = true } = {}): string {
  const day = date.getDate() === 1 ? '1º' : date.getDate();
  const text = `${day}\u00a0de\u00a0${NAMES[date.getMonth()].toLowerCase()}`;
  return year ? `${text} de ${date.getFullYear()}` : text;
}

/** Sexta-feira Santa, dois dias antes da Páscoa (algoritmo de Meeus). */
function goodFriday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return new Date(year, Math.floor(f / 31) - 1, (f % 31) + 1 - 2);
}

/**
 * Prazo do salário: quinto dia útil do mês seguinte.
 * Sábado conta. Domingo e feriado nacional, não.
 */
export function paymentDeadline(id: MonthId): Date {
  const [year, month] = split(addMonths(id, 1));
  const friday = goodFriday(year);
  const holidays = [...FIXED_HOLIDAYS, `${friday.getDate()}/${friday.getMonth() + 1}`];

  const day = new Date(year, month - 1, 1);
  let workingDays = 0;
  for (;;) {
    const isHoliday = holidays.includes(`${day.getDate()}/${day.getMonth() + 1}`);
    if (day.getDay() !== 0 && !isHoliday) workingDays++;
    if (workingDays === 5) return day;
    day.setDate(day.getDate() + 1);
  }
}

/**
 * Entende o período que a versão antiga guardava como texto livre:
 * "Outubro/2026", "out/26", "10/2026", "2026-10" ou só "Outubro".
 */
export function parsePeriod(period: string | undefined, savedAt: Date): MonthId | null {
  const text = (period ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const iso = text.match(/\b(\d{4})\s*[-/.]\s*(\d{1,2})\b/);
  const numeric = text.match(/\b(\d{1,2})\s*[-/.]\s*(\d{4}|\d{2})\b/);
  const byName = NAMES.findIndex((name) =>
    new RegExp(`\\b${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().slice(0, 3)}`).test(text)
  );

  const month = byName >= 0 ? byName + 1 : Number(iso?.[2] ?? numeric?.[1] ?? 0);
  if (month < 1 || month > 12) return null;

  const written = text.match(/\b(\d{4})\b/)?.[1] ?? (byName >= 0 ? text.match(/\b(\d{2})\b/)?.[1] : numeric?.[2]);
  if (written) return monthId(Number(written.length === 2 ? `20${written}` : written), month);

  // Só o nome do mês: o mais recente até a data em que a loja foi salva
  const year = savedAt.getFullYear();
  return monthId(month > savedAt.getMonth() + 1 ? year - 1 : year, month);
}
