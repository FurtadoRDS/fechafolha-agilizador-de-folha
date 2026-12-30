import { createContext, useContext } from 'react';
import type { MonthId, Store } from '../types/payroll';
import type { Closing } from './useClosing';

/** O recado da barra de baixo. */
export interface Message {
  text: string;
  pending?: boolean; // falta ou precisa de correção: aparece em amarelo
  action?: { label: string; run: () => void };
}

interface AppValue extends Closing {
  month: MonthId;
  stores: Store[]; // as lojas do mês
  message: Message | null;
  notify: (message: Message | null) => void;
}

export const AppContext = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp precisa estar dentro do AppContext');
  return value;
}
