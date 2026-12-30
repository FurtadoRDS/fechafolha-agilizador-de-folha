import type { FormEvent } from 'react';
import { useApp } from '../hooks/useApp';
import { goTo, linkTo } from '../hooks/usePath';
import { useStoreName } from '../hooks/useStoreName';
import { focusAfterRender } from '../utils/focus';

interface StoreFormProps {
  className?: string;
  fieldClassName?: string;
  buttonClassName?: string;
  placeholder?: string;
  onDone?: () => void; // sem isto, não há "Cancelar"
}

/** Cria uma loja e já abre a folha dela, com o cursor nas vendas. */
export function StoreForm({ className = '', fieldClassName = '', buttonClassName = '', placeholder, onDone }: StoreFormProps) {
  const { month, addStore } = useApp();
  const { read, forgive, fieldProps } = useStoreName();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = read();
    if (!name) return;
    const id = addStore(month, name);
    onDone?.();
    goTo(linkTo(month, id));
    focusAfterRender('#vendas-loja');
  };

  const cancel = () => {
    forgive();
    onDone?.();
  };

  return (
    <form className={className} onSubmit={onSubmit}>
      <label className="grid grow gap-1.5">
        Nome da loja
        <input
          {...fieldProps}
          autoFocus={Boolean(onDone)}
          placeholder={placeholder}
          className={`field text-left ${fieldClassName}`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') cancel();
          }}
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" className={`button button-primary ${buttonClassName}`}>
          Criar loja
        </button>
        {onDone && (
          <button type="button" className={`button ${buttonClassName}`} onClick={cancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
