import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import type { Message } from '../../hooks/useApp';
import { useApp } from '../../hooks/useApp';
import { useDismiss } from '../../hooks/useDismiss';
import { useSend } from '../../hooks/useSend';
import type { Store } from '../../types/payroll';
import { NEXT_STEP } from '../../utils/focus';
import { formatCurrency } from '../../utils/money';
import { MessageLine } from '../MessageLine';

const buttonClass = 'button h-auto min-h-13 max-w-88 grow basis-[134px] px-2 py-1 text-[clamp(1rem,4.6vw,1.125rem)] leading-tight font-semibold';

interface PhoneBarProps {
  payroll: number;
  isClosed: boolean;
  hint?: Message;
  children?: ReactNode; // o botão da vez
}

/** A barra de baixo do celular: o total, sempre à vista, e a ação da vez. */
export function PhoneBar({ payroll, isClosed, hint, children }: PhoneBarProps) {
  const { message } = useApp();
  return (
    <div className="sticky bottom-0 border-t border-black bg-white px-(--phone-gutter) pb-[max(14px,env(safe-area-inset-bottom))]">
      <MessageLine className={`text-support ${message || hint ? 'pt-2.5' : ''}`} hint={hint} />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 pt-3">
        <div>
          <span className="block text-support leading-5 text-muted">Total a pagar</span>
          <span
            className={`inline-block border-b-4 border-double pb-[3px] font-serif text-total leading-[26px] font-bold whitespace-nowrap tabular-nums ${
              isClosed ? 'border-black' : 'border-transparent'
            }`}
          >
            {formatCurrency(payroll)}
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

interface PhoneActionProps {
  children: ReactNode;
  onClick: () => void;
}

export const PhoneAction = ({ children, onClick }: PhoneActionProps) => (
  <button id={NEXT_STEP} type="button" className={`${buttonClass} button-primary`} onClick={onClick}>
    {children}
  </button>
);

interface PhoneSendProps {
  store: Store | null;
  label: string;
  isPrimary: boolean;
}

/** "Enviar a folha" abre as opções logo acima do botão. */
export function PhoneSend({ store, label, isPrimary }: PhoneSendProps) {
  const options = useSend(store, true);
  const [isOpen, setIsOpen] = useState(false);
  const container = useDismiss<HTMLDivElement>(isOpen, useCallback(() => setIsOpen(false), []));

  return (
    <div ref={container} className="contents">
      <button
        id={NEXT_STEP}
        type="button"
        aria-expanded={isOpen}
        className={`${buttonClass} ${isPrimary ? 'button-primary' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {label}
      </button>
      {isOpen && (
        <div role="group" aria-label="Formas de enviar" className="-order-1 grid basis-full">
          {options.map(({ name, detail, run }) => (
            <button
              key={name}
              type="button"
              className="border-b border-hairline pt-2.5 pb-3 text-left hover:bg-field"
              onClick={() => {
                setIsOpen(false);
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
