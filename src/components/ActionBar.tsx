import { useCallback, useState } from 'react';
import { useApp } from '../hooks/useApp';
import type { Message } from '../hooks/useApp';
import { useDismiss } from '../hooks/useDismiss';
import { useSend } from '../hooks/useSend';
import { useStoreActions } from '../hooks/useStoreActions';
import type { Store } from '../types/payroll';
import { focusOn, NEXT_STEP } from '../utils/focus';
import { formatAmount } from '../utils/money';
import { longDate, monthName } from '../utils/months';
import { storeStatus, storeTotals } from '../utils/payroll';
import { useDownloadBackup } from './BackupLinks';
import { BottomBar } from './BottomBar';
import { MessageLine } from './MessageLine';

interface StoreActionBarProps {
  store: Store;
  isNaming: boolean; // o cursor está no nome de um vendedor
  onClosed: () => void;
}

/** A barra de baixo da folha de uma loja: o recado e o próximo passo. */
export function StoreActionBar({ store, isNaming, onClosed }: StoreActionBarProps) {
  const { month } = useApp();
  const { addUnassignedSale, close, reopen } = useStoreActions(store);

  if (store.closedAt) {
    return (
      <BottomBar>
        <MessageLine
          className="grow basis-[220px]"
          hint={{
            text: `Fechada em ${longDate(new Date(store.closedAt))}.`,
            action: { label: 'Reabrir', run: reopen },
          }}
        />
        <SendMenu store={store} label="Enviar a folha" isPrimary />
      </BottomBar>
    );
  }

  const { difference, sales } = storeTotals(store);
  const isReady = storeStatus(store).kind === 'ready';
  const hint = isNaming
    ? 'Uma observação vai entre parênteses, depois do nome: Marcos Lima (gerente).'
    : store.sellers.length > 0
      ? 'Enter desce uma linha. Nos valores, dá para digitar uma soma: 12.000+8.350.'
      : sales === null
        ? 'Digite as vendas da loja e depois cada vendedor.'
        : 'Digite o primeiro vendedor: nome, vendas, taxa e salário base.';

  return (
    <BottomBar>
      <MessageLine className="grow basis-[220px]" hint={{ text: hint }} />
      <div className="flex flex-wrap gap-3">
        {sales !== null && difference > 0 && (
          <button type="button" className="button" onClick={addUnassignedSale}>
            Lançar {formatAmount(difference)} sem vendedor
          </button>
        )}
        <button
          id={NEXT_STEP}
          type="button"
          className={`button px-6 font-semibold ${isReady ? 'button-primary' : ''}`}
          onClick={() => {
            if (close()) onClosed();
          }}
        >
          Fechar {monthName(month).toLowerCase()}
        </button>
      </div>
    </BottomBar>
  );
}

/** A barra de baixo de todas as lojas. */
export function NetworkActionBar() {
  const { stores } = useApp();
  const hint = useNetworkHint();
  const closed = stores.filter((store) => store.closedAt).length;
  const allClosed = closed === stores.length;

  return (
    <BottomBar>
      <MessageLine className="grow basis-[220px]" hint={hint} />
      {closed > 0 && (
        <SendMenu store={null} label={allClosed ? 'Enviar a folha' : 'Enviar lojas fechadas'} isPrimary={allClosed} />
      )}
    </BottomBar>
  );
}

/** Com o mês todo fechado, é a hora de guardar uma cópia. */
export function useNetworkHint(): Message {
  const { stores } = useApp();
  const downloadBackup = useDownloadBackup();
  const closed = stores.filter((store) => store.closedAt).length;
  if (closed === stores.length) {
    return { text: 'Todas as lojas fechadas.', action: { label: 'Baixar cópia', run: downloadBackup } };
  }
  return { text: `${closed} de ${stores.length} ${stores.length === 1 ? 'loja fechada' : 'lojas fechadas'}.` };
}

interface SendMenuProps {
  store: Store | null;
  label: string;
  isPrimary: boolean;
}

function SendMenu({ store, label, isPrimary }: SendMenuProps) {
  const options = useSend(store, false);
  const [isOpen, setIsOpen] = useState(false);
  const container = useDismiss<HTMLDivElement>(isOpen, useCallback(() => setIsOpen(false), []));

  return (
    <div ref={container} className="relative">
      <button
        id={NEXT_STEP}
        type="button"
        aria-expanded={isOpen}
        className={`button px-6 font-semibold ${isPrimary ? 'button-primary' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {label}
      </button>
      {isOpen && (
        <div
          role="group"
          aria-label="Formas de enviar"
          className="absolute right-0 bottom-13.5 z-3 grid w-85 rounded-control border border-black bg-white p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.14)]"
        >
          {options.map(({ name, detail, run }) => (
            <button
              key={name}
              type="button"
              className="rounded-control px-3 py-2.5 text-left hover:bg-field"
              onClick={() => {
                setIsOpen(false);
                focusOn(`#${NEXT_STEP}`);
                run();
              }}
            >
              <span className="block font-semibold">{name}</span>
              <span className="block text-support text-muted">{detail}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
