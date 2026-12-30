import { useEffect, useRef } from 'react';
import { useApp } from '../hooks/useApp';
import type { Message } from '../hooks/useApp';

interface MessageLineProps {
  /** O que aparece quando não há recado. */
  hint?: Message | null;
  className?: string;
}

/** O recado da última ação, lido em voz alta pelo leitor de tela. */
export function MessageLine({ hint = null, className = '' }: MessageLineProps) {
  const { message } = useApp();
  const shown = message ?? hint;
  const action = useRef<HTMLButtonElement>(null);

  // O botão que a pessoa clicou sumiu junto com a linha: o foco vai para "Desfazer"
  useEffect(() => {
    if (message?.action && document.activeElement === document.body) action.current?.focus();
  }, [message]);

  return (
    <p id="recado" role="status" className={`text-pretty ${message ? 'text-black' : 'text-muted'} ${className}`}>
      {shown && <span className={shown.pending ? 'pending' : 'py-[3px]'}>{shown.text}</span>}
      {shown?.action && (
        <>
          {' '}
          <button ref={action} type="button" className="link min-h-7 text-black" onClick={shown.action.run}>
            {shown.action.label}
          </button>
        </>
      )}
    </p>
  );
}
