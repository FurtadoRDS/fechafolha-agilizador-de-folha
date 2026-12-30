import { MessageLine } from './MessageLine';
import { OpenBackupButton } from './BackupLinks';
import { ScreenTitle } from './ScreenTitle';
import { StoreForm } from './StoreForm';

/** O primeiro uso, ou um mês que ficou sem lojas. */
export function FirstStore({ isPhone }: { isPhone: boolean }) {
  return (
    <div className={isPhone ? 'pt-5.5' : 'max-w-140 pt-10 pb-12'}>
      <ScreenTitle>Comece pela primeira loja</ScreenTitle>
      <p className="mt-3.5">
        Você digita quanto a loja vendeu no mês e quanto cada vendedor vendeu. O FechaFolha calcula a comissão, soma o
        salário base e mostra o que falta lançar para a folha fechar.
      </p>
      <StoreForm
        className={isPhone ? 'mt-6 grid gap-3.5' : 'mt-6.5 flex items-end gap-3'}
        fieldClassName={isPhone ? 'h-12 px-3 pb-0 text-action' : 'h-11 px-3 pb-0'}
        buttonClassName={isPhone ? 'h-13 grow text-action' : ''}
        placeholder="Matriz Centro…"
      />
      <p className="mt-4.5 text-muted">
        Já usa em outro computador?{' '}
        <OpenBackupButton className="min-h-7 text-black">Abrir uma cópia salva</OpenBackupButton>
      </p>
      <MessageLine className="mt-5.5" />
    </div>
  );
}
