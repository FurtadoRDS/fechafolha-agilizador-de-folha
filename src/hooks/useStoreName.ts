import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Store } from '../types/payroll';
import { monthName } from '../utils/months';
import { sameName } from '../utils/payroll';
import { MAX_NAME_LENGTH } from '../utils/storage';
import { useApp } from './useApp';

/** O campo do nome da loja, que não pode ficar vazio nem repetido no mês. */
export function useStoreName(store?: Store) {
  const { month, stores, notify } = useApp();
  const [name, setName] = useState(store?.name ?? '');
  const [isInvalid, setIsInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const findProblem = (): string | null => {
    if (!name.trim()) return 'Digite o nome da loja.';
    const isTaken = stores.some((other) => other.id !== store?.id && sameName(other.name, name));
    return isTaken ? `Já existe uma loja ${name.trim()} em ${monthName(month).toLowerCase()}. Use outro nome.` : null;
  };

  const forgive = () => {
    if (!isInvalid) return;
    setIsInvalid(false);
    notify(null);
  };

  return {
    /** O nome pronto para gravar, ou null se precisa de correção. */
    read(): string | null {
      const problem = findProblem();
      setIsInvalid(problem !== null);
      notify(problem ? { text: problem, pending: true } : null);
      if (!problem) return name.trim();
      input.current?.focus();
      return null;
    },

    /** Apaga o aviso, quando a pessoa desiste ou volta a digitar. */
    forgive,

    fieldProps: {
      ref: input,
      name: 'loja',
      autoComplete: 'off',
      spellCheck: false,
      maxLength: MAX_NAME_LENGTH,
      value: name,
      'aria-invalid': isInvalid || undefined,
      'aria-describedby': isInvalid ? 'recado' : undefined,
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        setName(event.target.value);
        forgive();
      },
    },
  };
}
