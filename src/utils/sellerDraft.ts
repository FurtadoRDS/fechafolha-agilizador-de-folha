import type { Seller } from '../types/payroll';
import { formatAmount, formatCommission, parseAmount, parseCommission } from './money';
import { sameName } from './payroll';

/** O que está digitado para um vendedor, antes de entrar na folha. */
export interface SellerDraft {
  name: string;
  sales: string;
  commission: string;
  baseSalary: string;
}

export const EMPTY_DRAFT: SellerDraft = { name: '', sales: '', commission: '', baseSalary: '' };

export const isEmptyDraft = (draft: SellerDraft): boolean => Object.values(draft).every((text) => !text.trim());

export const AMOUNT_PROBLEM = 'Digite o valor em números, como 1.850,00.';
export const COMMISSION_PROBLEM =
  'Digite a taxa: uma porcentagem, como 3%, ou um valor fixo, como R$\u00a0800,00.';

/** "Marcos Lima (gerente)" vira nome e observação. */
export function splitNotes(text: string): { name: string; notes: string } {
  const [, name, notes = ''] = text.trim().match(/^(.*?)\s*(?:\(([^()]*)\))?$/s) ?? ['', text];
  return name ? { name, notes: notes.trim() } : { name: text.trim(), notes: '' };
}

export const joinNotes = ({ name, notes }: Pick<Seller, 'name' | 'notes'>): string =>
  notes ? `${name} (${notes})` : name;

export const toDraft = (seller: Seller): SellerDraft => ({
  name: joinNotes(seller),
  sales: seller.sales === null ? '' : formatAmount(seller.sales),
  commission: seller.commission ? formatCommission(seller.commission) : '',
  baseSalary: formatAmount(seller.baseSalary),
});

/** Arruma o que foi digitado: "1850" vira "1.850,00". O que não dá para entender fica como está. */
export function tidyDraft(draft: SellerDraft, field: keyof SellerDraft): SellerDraft {
  if (field === 'name') return draft;
  if (field === 'commission') {
    const commission = parseCommission(draft.commission);
    return commission ? { ...draft, commission: formatCommission(commission) } : draft;
  }
  const amount = parseAmount(draft[field]);
  return amount == null ? draft : { ...draft, [field]: formatAmount(amount) };
}

export function nameProblem(name: string, sellers: Seller[], currentId?: string): string | null {
  if (!name) return 'Digite o nome do vendedor.';
  const other = sellers.find((seller) => seller.id !== currentId && sameName(seller.name, name));
  return other ? `Já existe ${other.name} nesta loja. Acrescente um sobrenome ou apelido.` : null;
}

type SellerData = Pick<Seller, 'name' | 'notes' | 'sales' | 'commission' | 'baseSalary'>;

/** Confere a linha antes de lançar. Devolve o vendedor, ou o primeiro campo com problema. */
export function readDraft(
  draft: SellerDraft,
  sellers: Seller[],
  currentId?: string
): { seller: SellerData } | { field: keyof SellerDraft; problem: string } {
  const { name, notes } = splitNotes(draft.name);
  const problem = nameProblem(name, sellers, currentId);
  if (problem) return { field: 'name', problem };

  const sales = parseAmount(draft.sales);
  if (sales === undefined) return { field: 'sales', problem: 'Digite as vendas em números, como 38.450,00.' };

  const commission = parseCommission(draft.commission);
  if (!commission) return { field: 'commission', problem: COMMISSION_PROBLEM };

  const baseSalary = parseAmount(draft.baseSalary);
  if (baseSalary === undefined) {
    return { field: 'baseSalary', problem: 'Digite o salário base em números, como 1.850,00.' };
  }
  return { seller: { name, notes, sales, commission, baseSalary: baseSalary ?? 0 } };
}
