import type { Commission, MonthId, Months, Seller, Store } from '../types/payroll.ts';
import { PERCENT_SCALE } from './money.ts';
import { closingMonth, isMonthId, parsePeriod } from './months.ts';
import { normalizeName } from './payroll.ts';

export const STORAGE_KEY = 'fechafolha_months_v2';

/** Chaves da versão antiga, que guardava uma folha só. Ficam no navegador como reserva. */
const OLD_KEYS = ['fechafolha_stores_v1', 'otica_folha_stores_v1'];

export const MAX_NAME_LENGTH = 80;

/** O nome do vendedor leva a observação junto, entre parênteses. */
export const MAX_SELLER_LENGTH = 160;

export const newId = (prefix: 'store' | 'seller'): string =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function loadMonths(): Months {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const months = readMonths(parseJson(saved));
      if (months) return months;
      // Não dá para ler: guarda o texto à parte, para o próximo salvamento não apagar
      localStorage.setItem(`${STORAGE_KEY}_ilegivel`, saved);
      return {};
    }
    const old = OLD_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
    return old ? fromOldVersion(parseJson(old)) : {};
  } catch (error) {
    console.error('Falha ao carregar a folha do localStorage:', error);
    return {};
  }
}

/** Devolve false se o navegador não deixou salvar. */
export function saveMonths(months: Months): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(months));
    return true;
  } catch (error) {
    console.error('Falha ao salvar a folha no localStorage:', error);
    return false;
  }
}

// ---------- cópia em arquivo

export const toBackup = (months: Months): string =>
  JSON.stringify({ app: 'fechafolha', version: 2, savedAt: new Date().toISOString(), months }, null, 2);

/** Devolve null se o arquivo não for uma cópia do FechaFolha. */
export function fromBackup(text: string): Months | null {
  const raw = parseJson(text);
  if (!isRecord(raw) || raw.app !== 'fechafolha') return null;
  const months = readMonths(raw.months);
  return months && Object.keys(months).length > 0 ? months : null;
}

// ---------- leitura com conferência: o que vier torto vira vazio, e nunca quebra a tela

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const text = (value: unknown, limit = MAX_NAME_LENGTH): string =>
  typeof value === 'string' ? value.trim().slice(0, limit) : '';

const cents = (value: unknown): number | null => (Number.isSafeInteger(value) ? (value as number) : null);

export function readMonths(raw: unknown): Months | null {
  if (!isRecord(raw)) return null;
  const months: Months = {};
  for (const [id, stores] of Object.entries(raw)) {
    if (!isMonthId(id) || !Array.isArray(stores)) return null;
    months[id] = stores.filter(isRecord).map(readStore);
  }
  return months;
}

const readStore = (raw: Raw): Store => ({
  id: text(raw.id) || newId('store'),
  name: text(raw.name) || 'Loja sem nome',
  totalSales: cents(raw.totalSales),
  closedAt: typeof raw.closedAt === 'string' && !Number.isNaN(Date.parse(raw.closedAt)) ? raw.closedAt : null,
  sellers: (Array.isArray(raw.sellers) ? raw.sellers : []).filter(isRecord).map(readSeller),
});

const readSeller = (raw: Raw): Seller => ({
  id: text(raw.id) || newId('seller'),
  name: text(raw.name, MAX_SELLER_LENGTH) || 'Sem nome',
  notes: text(raw.notes, MAX_SELLER_LENGTH),
  sales: cents(raw.sales),
  commission: readCommission(raw.commission),
  baseSalary: cents(raw.baseSalary) ?? 0,
  ...(raw.unassigned === true && { unassigned: true }),
});

function readCommission(raw: unknown): Commission | null {
  if (!isRecord(raw)) return null;
  const value = cents(raw.value);
  if (value === null || value < 0) return null;
  return raw.type === 'percentage' || raw.type === 'fixed' ? { type: raw.type, value } : null;
}

// ---------- dados da versão antiga, em reais e sem mês

const fromReais = (value: unknown): number => Math.round((Number(value) || 0) * 100);

export function fromOldVersion(raw: unknown): Months {
  const months: Months = {};
  const idByName = new Map<string, string>();

  for (const old of (Array.isArray(raw) ? raw : []).filter(isRecord)) {
    const store = fromOldStore(old);
    const month = monthOfOldStore(old);
    const stores = (months[month] ??= []);

    // A mesma loja em dois meses fica com o mesmo id, para dar para passar de um mês ao outro
    const name = normalizeName(store.name);
    const id = idByName.get(name) ?? store.id;
    idByName.set(name, id);
    stores.push({ ...store, id: stores.some((other) => other.id === id) ? store.id : id });
  }
  return months;
}

function monthOfOldStore(old: Raw): MonthId {
  const updatedAt = new Date(String(old.updatedAt));
  const savedAt = Number.isNaN(updatedAt.getTime()) ? new Date() : updatedAt;
  return parsePeriod(text(old.period), savedAt) ?? closingMonth(savedAt);
}

const fromOldStore = (old: Raw): Store => ({
  id: text(old.id) || newId('store'),
  name: text(old.name) || 'Loja sem nome',
  totalSales: fromReais(old.totalSales) || null, // campo em branco era salvo como zero
  closedAt: null,
  sellers: (Array.isArray(old.sellers) ? old.sellers : []).filter(isRecord).map(
    (seller): Seller => ({
      id: text(seller.id) || newId('seller'),
      name: text(seller.name, MAX_SELLER_LENGTH) || 'Sem nome',
      notes: text(seller.notes, MAX_SELLER_LENGTH).replace(/[()]/g, ''),
      sales: fromReais(seller.salesAmount) || null,
      commission:
        seller.commissionType === 'fixed'
          ? { type: 'fixed', value: fromReais(seller.commissionRate) }
          : { type: 'percentage', value: Math.round((Number(seller.commissionRate) || 0) * PERCENT_SCALE) },
      baseSalary: fromReais(seller.baseSalary),
    })
  ),
});
