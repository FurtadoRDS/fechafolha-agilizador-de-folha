import { useState } from 'react';
import type { ComponentProps, KeyboardEvent } from 'react';
import { useApp } from '../hooks/useApp';
import { focusNextRow, rowStep, selectOnEntry } from '../utils/focus';

interface AmountFieldProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange'> {
  /** O valor salvo, já formatado. */
  text: string;
  /** Grava o que foi digitado. Devolve a explicação se não der para entender. */
  onCommit: (text: string) => string | null;
  /** A coluna em que o Enter anda. */
  column?: string;
  /** Para onde vai o Enter, se não for a próxima linha da coluna. */
  onEnter?: () => void;
}

/** Campo de valor: grava ao sair ou no Enter, e o Esc desfaz o que foi digitado. */
export function AmountField({ text, onCommit, column, onEnter, className = '', ...props }: AmountFieldProps) {
  const { notify } = useApp();
  const [typed, setTyped] = useState<string | null>(null);
  const [isInvalid, setIsInvalid] = useState(false);

  const reset = () => {
    setTyped(null);
    setIsInvalid(false);
  };

  /** Devolve false se o campo ficou com erro. */
  const commit = (): boolean => {
    if (typed === null) return true;
    const problem = onCommit(typed);
    if (problem) {
      setIsInvalid(true);
      notify({ text: problem, pending: true });
      return false;
    }
    reset();
    notify(null);
    return true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    if (event.key === 'Escape') {
      reset();
      notify(null);
      requestAnimationFrame(() => input.select());
      return;
    }
    const step = rowStep(event);
    if (!step) return;
    event.preventDefault();
    if (!commit()) input.select();
    else if (step === 1 && onEnter) onEnter();
    else focusNextRow(input, step);
  };

  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      placeholder="0,00"
      {...selectOnEntry}
      {...props}
      className={`field ${className}`}
      data-column={column}
      value={typed ?? text}
      aria-invalid={isInvalid || undefined}
      aria-describedby={isInvalid ? 'recado' : undefined}
      onChange={(event) => {
        setTyped(event.target.value);
        setIsInvalid(false);
      }}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}
