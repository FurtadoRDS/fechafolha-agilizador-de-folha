import type { MonthId, Seller, Store } from '../types/payroll';
import { sellerAccount } from './account';
import { slug } from './files';
import { formatAmount, formatCommission, formatCurrency } from './money';
import { longDate, monthLabel, monthName, paymentDeadline } from './months';
import { commissionOf, networkTotals, sellerTotal, storeTotals } from './payroll';
import type { Totals } from './payroll';

/** Desenha a folha e os recibos em PNG, no mesmo visual da tela, para mandar pelo WhatsApp. */

const WIDTH = 540;
const MARGIN = 36;
const RIGHT = WIDTH - MARGIN;
const SCALE = 2; // 1080px de largura: nítido na tela do celular
const ROWS_PER_IMAGE = 12; // imagem mais comprida que isso chega ilegível pelo WhatsApp

const SERIF = '"Source Serif 4 Variable", Georgia, serif';
const SANS = '"Source Sans 3", "Segoe UI", sans-serif';
const BLACK = '#000000';
const MUTED = '#4a4a4a';
const HAIRLINE = '#d9d9d9';

interface TextStyle {
  font: string;
  color?: string;
  align?: 'left' | 'right';
}

/** Uma folha em branco e o básico para escrever nela. A altura final sai do que foi desenhado. */
class Page {
  private readonly canvas = document.createElement('canvas');
  private readonly context: CanvasRenderingContext2D;

  constructor(height: number) {
    this.canvas.width = WIDTH * SCALE;
    this.canvas.height = height * SCALE;
    this.context = this.canvas.getContext('2d')!;
    this.context.scale(SCALE, SCALE);
    this.context.fillStyle = '#ffffff';
    this.context.fillRect(0, 0, WIDTH, height);
  }

  /** Escreve com a base das letras em y. Devolve a largura. */
  text(text: string, x: number, y: number, { font, color = BLACK, align = 'left' }: TextStyle): number {
    this.context.font = font;
    this.context.fillStyle = color;
    this.context.textAlign = align;
    this.context.fillText(text, x, y);
    return this.context.measureText(text).width;
  }

  /** Quebra o texto em linhas que cabem na largura. */
  wrap(text: string, maxWidth: number, font: string): string[] {
    this.context.font = font;
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (line && this.context.measureText(longer).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    }
    return [...lines, line];
  }

  /** Escreve em quantas linhas precisar. Devolve o y da última. */
  paragraph(text: string, y: number, lineHeight: number, maxWidth: number, style: TextStyle): number {
    const lines = this.wrap(text, maxWidth, style.font);
    lines.forEach((line, index) => this.text(line, MARGIN, y + index * lineHeight, style));
    return y + (lines.length - 1) * lineHeight;
  }

  rule(y: number, color = BLACK, from = MARGIN, to = RIGHT, thickness = 1): void {
    this.context.fillStyle = color;
    this.context.fillRect(from, y, to - from, thickness);
  }

  /** O total, com os dois traços de folha fechada embaixo. */
  closedTotal(amount: string, y: number, size: number): void {
    const width = this.text(amount, RIGHT, y, { font: `700 ${size}px ${SERIF}`, align: 'right' });
    this.rule(y + size * 0.24, BLACK, RIGHT - width, RIGHT, 2.5);
    this.rule(y + size * 0.24 + 6, BLACK, RIGHT - width, RIGHT, 2.5);
  }

  logo(y: number): void {
    const width = this.text('FechaFolha', RIGHT, y, { font: `700 20px ${SERIF}`, align: 'right' });
    this.rule(y + 6, BLACK, RIGHT - width, RIGHT, 1.25);
    this.rule(y + 9, BLACK, RIGHT - width, RIGHT, 1.25);
  }

  async toFile(name: string, height: number): Promise<File> {
    const cropped = document.createElement('canvas');
    cropped.width = this.canvas.width;
    cropped.height = Math.round(height * SCALE);
    cropped.getContext('2d')!.drawImage(this.canvas, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => cropped.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('O navegador não conseguiu gerar a imagem.');
    return new File([blob], `${name}.png`, { type: 'image/png' });
  }
}

/** O canvas não espera a fonte: sem isto, a primeira imagem sairia com a letra errada. */
const loadFonts = () =>
  Promise.all([`400 20px ${SERIF}`, `700 20px ${SERIF}`, `400 20px ${SANS}`, `600 20px ${SANS}`].map((font) => document.fonts.load(font)));

// ---------- a folha

interface Row {
  title: string;
  detail: string;
  amount: string;
}

export function drawStore(store: Store, month: MonthId): Promise<File[]> {
  const totals = storeTotals(store);
  return drawPayroll({
    title: store.name,
    subtitle: [`Folha de ${monthLabel(month).toLowerCase()}`, `Vendas da loja: ${formatAmount(totals.sales ?? 0)}`],
    rows: store.sellers.map((seller) => ({
      title: seller.name,
      detail: sellerAccount(seller),
      amount: formatAmount(sellerTotal(seller)),
    })),
    totals,
    notes: [
      ...(store.closedAt ? [`Fechada em ${longDate(new Date(store.closedAt))}.`] : []),
      `Pagar até ${longDate(paymentDeadline(month))}.`,
    ],
    fileName: `folha-${slug(store.name)}-${slug(monthLabel(month))}`,
  });
}

export function drawNetwork(stores: Store[], month: MonthId, storesInMonth: number): Promise<File[]> {
  const isComplete = stores.length === storesInMonth;
  return drawPayroll({
    title: 'Todas as lojas',
    subtitle: [
      `Folha de ${monthLabel(month).toLowerCase()}`,
      isComplete ? 'Todas fechadas' : `Só as fechadas: ${stores.length} de ${storesInMonth}`,
    ],
    rows: stores.map((store) => {
      const { sales, commissions, baseSalaries, payroll } = storeTotals(store);
      return {
        title: store.name,
        detail: `Salários\u00a0${formatAmount(baseSalaries)}, comissões\u00a0${formatAmount(commissions)}, vendas\u00a0${formatAmount(sales ?? 0)}`,
        amount: formatAmount(payroll),
      };
    }),
    totals: networkTotals(stores),
    notes: [`Pagar até ${longDate(paymentDeadline(month))}.`],
    fileName: `folha-todas-as-lojas-${slug(monthLabel(month))}`,
  });
}

interface Payroll {
  title: string;
  subtitle: string[];
  rows: Row[];
  totals: Totals;
  notes: string[];
  fileName: string;
}

async function drawPayroll({ title, subtitle, rows, totals, notes, fileName }: Payroll): Promise<File[]> {
  await loadFonts();
  const pages: Row[][] = [];
  for (let start = 0; start === 0 || start < rows.length; start += ROWS_PER_IMAGE) {
    pages.push(rows.slice(start, start + ROWS_PER_IMAGE));
  }

  return Promise.all(
    pages.map((pageRows, index) => {
      const page = new Page(3000);
      const isLast = index === pages.length - 1;

      let y = page.paragraph(title, 64, 38, RIGHT - MARGIN, { font: `700 34px ${SERIF}` }) + 32;
      for (const line of subtitle) {
        page.text(line, MARGIN, y, { font: `400 20px ${SANS}`, color: MUTED });
        y += 27;
      }
      if (pages.length > 1) {
        page.text(`${index + 1} de ${pages.length}`, RIGHT, y - 27, { font: `400 20px ${SANS}`, color: MUTED, align: 'right' });
      }
      y -= 8;
      page.rule(y);

      for (const row of pageRows) {
        page.text(row.amount, RIGHT, y + 34, { font: `700 23px ${SERIF}`, align: 'right' });
        y = page.paragraph(row.title, y + 34, 26, 310, { font: `600 21px ${SANS}` });
        y = page.paragraph(row.detail, y + 26, 23, RIGHT - MARGIN, { font: `400 18px ${SERIF}`, color: MUTED }) + 15;
        page.rule(y, HAIRLINE);
      }
      page.rule(y);

      if (isLast) {
        for (const [label, amount] of [
          ['Salários base', totals.baseSalaries],
          ['(+) Comissões', totals.commissions],
        ] as const) {
          y += 36;
          page.text(label, MARGIN, y, { font: `400 20px ${SANS}` });
          page.text(formatAmount(amount), RIGHT, y, { font: `400 23px ${SERIF}`, align: 'right' });
        }
        y += 18;
        page.rule(y);
        page.text('(=) Total a pagar', MARGIN, y + 44, { font: `600 21px ${SANS}` });
        page.closedTotal(formatCurrency(totals.payroll), y + 48, 38);
        y += 76;
      }

      y += 42 - 23;
      for (const note of notes) {
        y += 23;
        page.text(note, MARGIN, y, { font: `400 18px ${SANS}`, color: MUTED });
      }
      page.logo(y);
      return page.toFile(pages.length > 1 ? `${fileName}-${index + 1}` : fileName, y + 38);
    })
  );
}

// ---------- o recibo de um vendedor

export async function drawReceipt(seller: Seller, store: Store, month: MonthId): Promise<File> {
  await loadFonts();
  const height = 675;
  const page = new Page(height);
  const label = `400 22px ${SANS}`;
  const value = `400 28px ${SERIF}`;
  const line = (name: string, amount: string, y: number) => {
    page.text(name, MARGIN, y, { font: label });
    page.text(amount, RIGHT, y + 1, { font: value, align: 'right' });
  };

  const monthWidth = page.text(monthLabel(month), RIGHT, 54, { font: label, align: 'right' });
  let y = page.paragraph(store.name, 54, 28, RIGHT - MARGIN - monthWidth - 24, { font: label }) + 21;
  page.rule(y);

  const size = seller.name.length > 26 ? 32 : 42;
  page.paragraph(seller.name, y + 22 + size, size * 1.12, RIGHT - MARGIN, { font: `700 ${size}px ${SERIF}` });

  // A conta fica encostada embaixo, para os recibos saírem todos iguais
  const { commission } = seller;
  const isFixed = commission?.type === 'fixed';
  y = isFixed ? 334 : 288;
  line('Vendas', formatAmount(seller.sales ?? 0), y);
  if (!isFixed) line('(×) Taxa', commission ? formatCommission(commission) : '0%', y + 46);
  page.rule(351);
  line(isFixed ? 'Comissão fixa' : '(=) Comissão', formatAmount(commissionOf(seller)), 385);
  line('(+) Salário base', formatAmount(seller.baseSalary), 434);
  page.rule(449);
  page.text('(=) A receber', MARGIN, 500, { font: `600 22px ${SANS}` });
  page.closedTotal(formatCurrency(sellerTotal(seller)), 506, 44);

  page.text(`Pagamento até ${longDate(paymentDeadline(month))}.`, MARGIN, 569, { font: label });
  page.text('Resumo para conferência.', MARGIN, 616, { font: `400 18px ${SANS}`, color: MUTED });
  page.text('Não substitui o holerite.', MARGIN, 639, { font: `400 18px ${SANS}`, color: MUTED });
  page.logo(633);

  return page.toFile(`recibo-${slug(seller.name)}-${slug(monthName(month))}`, height);
}
