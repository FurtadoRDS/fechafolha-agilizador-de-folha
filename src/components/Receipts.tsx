import { useEffect, useState } from 'react';
import { useApp } from '../hooks/useApp';
import { ALL_STORES, linkTo } from '../hooks/usePath';
import type { MonthId, Seller, Store } from '../types/payroll';
import { deliverImages, download } from '../utils/files';
import type { Delivery } from '../utils/files';
import { formatAmount, formatCurrency } from '../utils/money';
import { sellerTotal } from '../utils/payroll';
import { BackLink } from './BackLink';
import { BottomBar } from './BottomBar';
import { MessageLine } from './MessageLine';
import { ScreenTitle } from './ScreenTitle';

interface Receipt {
  seller: Seller;
  store: Store;
}

const DONE_LABEL: Record<Delivery, string> = {
  shared: 'Enviado',
  copied: 'Copiado',
  downloaded: 'Baixado',
  cancelled: '',
};

const drawReceipt = async ({ seller, store }: Receipt, month: MonthId): Promise<File> => {
  const images = await import('../utils/images');
  return images.drawReceipt(seller, store, month);
};

interface ReceiptsProps {
  store: Store | null; // null para os recibos de todas as lojas fechadas
  isPhone: boolean;
}

/** Um recibo para cada vendedor, para mandar um por um. */
export function Receipts({ store, isPhone }: ReceiptsProps) {
  const { month, stores, notify } = useApp();
  const closedStores = store ? [store] : stores.filter((item) => item.closedAt);
  const receipts = closedStores.flatMap((item) =>
    item.sellers.filter((seller) => !seller.unassigned).map((seller): Receipt => ({ seller, store: item }))
  );

  const [selectedKey, setSelectedKey] = useState('');
  const [done, setDone] = useState<Record<string, string>>({});
  const keyOf = (receipt: Receipt) => `${receipt.store.id}/${receipt.seller.id}`;
  const selected = receipts.find((receipt) => keyOf(receipt) === selectedKey) ?? receipts[0];

  const attempt = async (task: () => Promise<void>) => {
    try {
      await task();
    } catch (error) {
      console.error('Falha ao gerar o recibo:', error);
      notify({ text: 'Não deu para gerar o recibo. Recarregue a página e tente de novo.', pending: true });
    }
  };

  const mark = (receipt: Receipt, delivery: Delivery) =>
    setDone((prev) => ({ ...prev, [keyOf(receipt)]: DONE_LABEL[delivery] }));

  const send = (receipt: Receipt) =>
    attempt(async () => {
      const delivery = await deliverImages([await drawReceipt(receipt, month)]);
      if (delivery === 'cancelled') return;
      mark(receipt, delivery);
      if (delivery === 'copied') {
        notify({ text: `Recibo de ${receipt.seller.name} copiado. Agora é só colar na conversa.` });
      }
      if (delivery === 'downloaded') notify({ text: `Recibo de ${receipt.seller.name} baixado.` });
    });

  const downloadReceipts = (chosen: Receipt[]) =>
    attempt(async () => {
      for (const receipt of chosen) {
        download(await drawReceipt(receipt, month));
        mark(receipt, 'downloaded');
      }
      notify({
        text: chosen.length === 1 ? `Recibo de ${chosen[0].seller.name} baixado.` : `${chosen.length} recibos baixados.`,
      });
    });

  const rows = closedStores.map((item) => (
    <section key={item.id} className="mt-5">
      {!store && <h2 className="pb-2 font-serif text-amount font-bold wrap-anywhere">{item.name}</h2>}
      <ul className="border-t border-black">
        {receipts
          .filter((receipt) => receipt.store === item)
          .map((receipt) => {
            const { seller } = receipt;
            const key = keyOf(receipt);
            const name = <span className="font-semibold wrap-anywhere">{seller.name}</span>;
            const amount = <span className="font-serif font-bold tabular-nums">{formatAmount(sellerTotal(seller))}</span>;
            const isSelected = receipt === selected;

            return isPhone ? (
              <li key={key} className="flex items-center justify-between gap-3 border-b border-hairline py-2.5">
                <div className="grid min-w-0">
                  {name}
                  <span className="text-support">
                    {amount} {done[key] && <span className="text-muted">{done[key].toLowerCase()}</span>}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Enviar recibo de ${seller.name}`}
                  className="button shrink-0"
                  onClick={() => send(receipt)}
                >
                  Enviar
                </button>
              </li>
            ) : (
              <li key={key} className="border-b border-hairline">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  className={`grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-x-4 px-3 py-2.5 text-left ${
                    isSelected ? 'bg-black text-white' : 'hover:bg-field'
                  }`}
                  onClick={() => setSelectedKey(key)}
                >
                  {name}
                  <span className={isSelected ? '' : 'text-muted'}>{done[key]}</span>
                  {amount}
                </button>
              </li>
            );
          })}
      </ul>
    </section>
  ));

  return (
    <>
      <BackLink href={linkTo(month, store?.id ?? ALL_STORES)}>{store?.name ?? 'Todas as lojas'}</BackLink>
      <ScreenTitle detail="Cada vendedor recebe só a própria conta.">Recibos</ScreenTitle>
      {receipts.length === 0 ? (
        <p className="mt-6">Nenhum vendedor nesta folha.</p>
      ) : isPhone ? (
        rows
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-x-[clamp(32px,5vw,72px)]">
          <div>{rows}</div>
          <div className="sticky top-6 mt-5 pb-6">
            <Preview receipt={selected} month={month} />
            <div className="mt-4 flex gap-3">
              <button type="button" className="button button-primary grow" onClick={() => send(selected)}>
                Copiar imagem
              </button>
              <button type="button" className="button" onClick={() => downloadReceipts([selected])}>
                Baixar
              </button>
            </div>
          </div>
        </div>
      )}
      <BottomBar>
        <MessageLine
          className="grow basis-[220px] max-lg:text-support"
          hint={{ text: isPhone ? 'Enviar abre a lista de conversas.' : 'Escolha um vendedor para ver o recibo.' }}
        />
        {!isPhone && receipts.length > 1 && (
          <button type="button" className="button" onClick={() => downloadReceipts(receipts)}>
            Baixar os {receipts.length} recibos
          </button>
        )}
      </BottomBar>
    </>
  );
}

/** O recibo como o vendedor vai ver. */
function Preview({ receipt, month }: { receipt: Receipt; month: MonthId }) {
  const [url, setUrl] = useState<string | null>(null);
  const { seller, store } = receipt;

  useEffect(() => {
    let current = '';
    let isGone = false;
    drawReceipt({ seller, store }, month)
      .then((image) => {
        if (isGone) return;
        current = URL.createObjectURL(image);
        setUrl(current);
      })
      .catch((error) => console.error('Falha ao gerar o recibo:', error));
    return () => {
      isGone = true;
      URL.revokeObjectURL(current);
    };
  }, [seller, store, month]);

  return (
    <div className="aspect-[4/5] border border-black">
      {url && (
        <img
          src={url}
          alt={`Recibo de ${seller.name}, ${store.name}: a receber ${formatCurrency(sellerTotal(seller))}`}
          width={540}
          height={675}
          className="size-full"
        />
      )}
    </div>
  );
}
