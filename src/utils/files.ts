import type { Months } from '../types/payroll';
import { toBackup } from './storage';

/** "Matriz Centro" vira "matriz-centro", para servir de nome de arquivo. */
export const slug = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

export function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Baixa um arquivo com todos os meses, para abrir depois neste ou em outro computador. */
export function downloadBackup(months: Months): void {
  const today = new Date().toLocaleDateString('sv-SE'); // 2026-12-30
  download(new File([toBackup(months)], `fechafolha-${today}.json`, { type: 'application/json' }));
}

export type Delivery = 'shared' | 'copied' | 'downloaded' | 'cancelled';

/**
 * Entrega as imagens do jeito mais curto até a conversa:
 * no celular, abre a lista de aplicativos; no computador, copia para colar.
 * Se o navegador não deixar, baixa os arquivos.
 */
export async function deliverImages(images: File[]): Promise<Delivery> {
  const isPhone = window.matchMedia('(pointer: coarse)').matches;

  if (isPhone && navigator.canShare?.({ files: images })) {
    try {
      await navigator.share({ files: images });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }

  if (!isPhone && images.length === 1 && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ [images[0].type]: images[0] })]);
      return 'copied';
    } catch {
      // Sem permissão para copiar: segue para o download
    }
  }

  images.forEach(download);
  return 'downloaded';
}
