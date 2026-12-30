import { useRef } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { useApp } from '../hooks/useApp';
import { downloadBackup } from '../utils/files';
import { fromBackup } from '../utils/storage';

export function useDownloadBackup(): () => void {
  const { months, notify } = useApp();
  return () => {
    downloadBackup(months);
    notify({ text: 'Cópia baixada, com todos os meses. Guarde o arquivo em um lugar seguro.' });
  };
}

/** Abre um arquivo baixado antes, neste ou em outro computador. */
export function OpenBackupButton({ className = '', children }: { className?: string; children: ReactNode }) {
  const { months, replaceAll, notify } = useApp();
  const input = useRef<HTMLInputElement>(null);

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!file) return;

    const copy = fromBackup(await file.text());
    if (!copy) {
      notify({ text: 'Este arquivo não é uma cópia do FechaFolha. Escolha o que começa com “fechafolha”.', pending: true });
      return;
    }
    const hadStores = Object.values(months).some((stores) => stores.length > 0);
    replaceAll(copy);
    notify({
      text: 'Cópia aberta.',
      action: hadStores
        ? {
            label: 'Desfazer',
            run: () => {
              replaceAll(months);
              notify(null);
            },
          }
        : undefined,
    });
  };

  return (
    <>
      <button type="button" className={`link ${className}`} onClick={() => input.current?.click()}>
        {children}
      </button>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={onChange} />
    </>
  );
}

export function BackupLinks({ className = '' }: { className?: string }) {
  const downloadCopy = useDownloadBackup();
  return (
    <p className={`text-support text-muted ${className}`}>
      Dados salvos só neste navegador.{' '}
      <button type="button" className="link min-h-6 text-black" onClick={downloadCopy}>
        Baixar cópia
      </button>{' '}
      ou <OpenBackupButton className="min-h-6 text-black">abrir uma cópia</OpenBackupButton>
    </p>
  );
}
