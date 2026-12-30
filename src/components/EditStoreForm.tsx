import type { FormEvent } from 'react';
import { useApp } from '../hooks/useApp';
import { useStoreActions } from '../hooks/useStoreActions';
import { useStoreName } from '../hooks/useStoreName';
import type { Store } from '../types/payroll';
import { monthName } from '../utils/months';

interface EditStoreFormProps {
  store: Store;
  onDone: () => void;
  isPhone?: boolean;
}

/** Muda o nome da loja ou tira a loja do mês. */
export function EditStoreForm({ store, onDone, isPhone = false }: EditStoreFormProps) {
  const { month, updateStore } = useApp();
  const { remove } = useStoreActions(store);
  const { read, forgive, fieldProps } = useStoreName(store);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = read();
    if (!name) return;
    updateStore(month, store.id, { name });
    onDone();
  };

  const cancel = () => {
    forgive();
    onDone();
  };

  const button = isPhone ? 'button h-12 flex-1' : 'button h-10 px-4';

  return (
    <form className={isPhone ? 'grid gap-3 pt-1 pb-2.5' : 'flex grow flex-wrap items-end gap-2.5'} onSubmit={onSubmit}>
      <label className={`grid gap-1.5 ${isPhone ? '' : 'grow basis-70'}`}>
        Nome da loja
        <input
          {...fieldProps}
          autoFocus
          className={`field px-3 pb-0 text-left ${isPhone ? 'h-12 text-action' : 'h-10 font-serif text-total font-bold'}`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') cancel();
          }}
        />
      </label>
      <div className="flex gap-2.5">
        <button type="submit" className={`${button} button-primary`}>
          Salvar
        </button>
        <button type="button" className={button} onClick={cancel}>
          Cancelar
        </button>
      </div>
      <button
        type="button"
        className={isPhone ? 'link min-h-11 justify-self-start' : button}
        onClick={() => remove(monthName(month).toLowerCase())}
      >
        Excluir loja
      </button>
    </form>
  );
}
