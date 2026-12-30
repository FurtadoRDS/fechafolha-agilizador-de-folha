import type { Store } from '../types/payroll';
import { deliverImages, download } from '../utils/files';
import { useApp } from './useApp';
import { ALL_STORES, goTo, linkTo, RECEIPTS } from './usePath';

export interface SendOption {
  name: string;
  detail: string;
  run: () => void;
}

/** As formas de enviar a folha de uma loja, ou de todas as lojas já fechadas. */
export function useSend(store: Store | null, isPhone: boolean): SendOption[] {
  const { month, stores, notify } = useApp();
  const closed = store ? [store] : stores.filter((item) => item.closedAt);

  // O desenho e a planilha só são carregados quando alguém pede
  const attempt = async (task: () => Promise<void>) => {
    notify(null);
    try {
      await task();
    } catch (error) {
      console.error('Falha ao preparar o envio:', error);
      notify({ text: 'Não deu para preparar o arquivo. Recarregue a página e tente de novo.', pending: true });
    }
  };

  const sendImage = () =>
    attempt(async () => {
      const { drawNetwork, drawStore } = await import('../utils/images');
      const images = store ? await drawStore(store, month) : await drawNetwork(closed, month, stores.length);
      const delivery = await deliverImages(images);
      if (delivery === 'copied') {
        notify({
          text: 'Imagem copiada. Agora é só colar na conversa.',
          action: { label: 'Baixar', run: () => images.forEach(download) },
        });
      }
      if (delivery === 'downloaded') {
        notify({ text: images.length === 1 ? 'Imagem baixada.' : `Folha baixada em ${images.length} imagens.` });
      }
    });

  const exportSheet = () =>
    attempt(async () => {
      const { exportToExcel } = await import('../utils/excelExport');
      exportToExcel(closed, month, { isNetwork: !store, isCompact: isPhone });
      notify({ text: 'Planilha baixada.' });
    });

  return [
    {
      name: 'Imagem para o WhatsApp',
      detail: isPhone ? 'Vai direto para a conversa' : 'Copia, e você cola na conversa',
      run: sendImage,
    },
    {
      name: 'Recibo de cada vendedor',
      detail: 'Cada um recebe só a própria conta',
      run: () => goTo(linkTo(month, store?.id ?? ALL_STORES, RECEIPTS)),
    },
    {
      name: 'Planilha do Excel',
      detail: store ? 'Com as fórmulas desta loja' : 'Com as fórmulas, uma aba por loja',
      run: exportSheet,
    },
  ];
}
