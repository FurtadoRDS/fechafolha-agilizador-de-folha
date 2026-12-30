/** Mês da folha, no formato "2026-12". */
export type MonthId = string;

export interface Commission {
  type: 'percentage' | 'fixed';
  value: number; // porcentagem com quatro casas (3% = 30000) ou centavos
}

export interface Seller {
  id: string;
  name: string;
  notes: string; // aparece entre parênteses ao lado do nome
  sales: number | null; // centavos; null enquanto ninguém digitou
  commission: Commission | null;
  baseSalary: number; // centavos
  unassigned?: boolean; // "Venda sem vendedor": entra na conta e não gera recibo
}

export interface Store {
  id: string;
  name: string;
  totalSales: number | null; // centavos; null enquanto ninguém digitou
  closedAt: string | null; // data em que a folha foi fechada, ou null se está aberta
  sellers: Seller[];
}

/** Uma lista de lojas para cada mês. */
export type Months = Record<MonthId, Store[]>;
