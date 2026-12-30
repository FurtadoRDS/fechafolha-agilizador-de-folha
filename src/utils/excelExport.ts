import XLSX from 'xlsx-js-style';
import type { Commission, MonthId, Store } from '../types/payroll';
import { slug } from './files';
import { PERCENT_SCALE } from './money';
import { monthLabel } from './months';
import { commissionOf, sellerTotal } from './payroll';

// As mesmas cores da tela: preto no branco
const PALETTE = {
  black: '000000',
  white: 'FFFFFF',
  gray: 'F1F1F1',
  hairline: 'D9D9D9',
  muted: '4A4A4A',
};

const CURRENCY_FORMAT = '"R$ "#,##0.00'; // moeda nativa do Excel

/** A folha do jeito que a planilha precisa: em reais e com as contas prontas. */
interface SheetSeller {
  name: string;
  salesAmount: number;
  baseSalary: number;
  rate: number; // 0.03 para 3%, ou o valor fixo em reais
  rateFormat: string;
  isFixedRate: boolean;
  commissionAmount: number;
  totalSalary: number;
  notes: string;
}

interface SheetStore {
  name: string;
  sheetName: string;
  totalSales: number;
  period: string;
  sellers: SheetSeller[];
  headcount: number; // sem contar a "Venda sem vendedor"
  includeNotes: boolean;
}

const toReais = (cents: number | null): number => (cents ?? 0) / 100;

/** 3% usa o formato "0%", e 2,75% usa "0.00%". */
function percentFormat(commission: Commission | null): string {
  const [, decimals = ''] = String((commission?.value ?? 0) / PERCENT_SCALE).split('.');
  return decimals ? `0.${'0'.repeat(decimals.length)}%` : '0%';
}

const toSheetStore = (store: Store, month: MonthId, sheetName: string): SheetStore => ({
  name: store.name,
  sheetName,
  totalSales: toReais(store.totalSales),
  period: monthLabel(month),
  sellers: store.sellers.map((seller) => ({
    name: seller.name,
    salesAmount: toReais(seller.sales),
    baseSalary: toReais(seller.baseSalary),
    ...(seller.commission?.type === 'fixed'
      ? { rate: toReais(seller.commission.value), rateFormat: CURRENCY_FORMAT, isFixedRate: true }
      : {
          rate: (seller.commission?.value ?? 0) / (100 * PERCENT_SCALE),
          rateFormat: percentFormat(seller.commission),
          isFixedRate: false,
        }),
    commissionAmount: toReais(commissionOf(seller)),
    totalSalary: toReais(sellerTotal(seller)),
    notes: seller.notes,
  })),
  headcount: store.sellers.filter((seller) => !seller.unassigned).length,
  includeNotes: store.sellers.some((seller) => seller.notes),
});

const headcountLabel = ({ headcount }: SheetStore): string =>
  `${headcount} ${headcount === 1 ? 'funcionário' : 'funcionários'}`;

/** Aponta para uma célula da aba da loja: quem corrige uma venda lá vê o resumo mudar junto. */
const inStoreSheet = ({ sheetName }: SheetStore, cell: string): string => `'${sheetName.replace(/'/g, "''")}'!${cell}`;

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: PALETTE.hairline } },
  bottom: { style: 'thin', color: { rgb: PALETTE.hairline } },
  left: { style: 'thin', color: { rgb: PALETTE.hairline } },
  right: { style: 'thin', color: { rgb: PALETTE.hairline } },
};

const BORDER_DOUBLE_BOTTOM = {
  top: { style: 'thin', color: { rgb: PALETTE.hairline } },
  bottom: { style: 'double', color: { rgb: PALETTE.black } },
  left: { style: 'thin', color: { rgb: PALETTE.hairline } },
  right: { style: 'thin', color: { rgb: PALETTE.hairline } },
};

function sanitizeSheetName(name: string, index: number, existingNames: Set<string>): string {
  let clean = name.replace(/[:\\/?*\[\]]|^'+|'+$/g, '').trim();
  if (!clean) clean = `Loja ${index + 1}`;
  if (clean.length > 28) clean = clean.substring(0, 28);

  let finalName = clean;
  let counter = 1;
  while (existingNames.has(finalName.toLowerCase())) { // o Excel não diferencia maiúsculas
    finalName = `${clean.substring(0, 25)} (${counter})`;
    counter++;
  }
  existingNames.add(finalName.toLowerCase());
  return finalName;
}

/**
 * Cria a planilha da loja individual com foco em:
 * 1. Vendas separadas por funcionários
 * 2. Salários base e Comissões
 * 3. Fórmulas NATIVAS EXCEL para cálculos automáticos na planilha
 */
function createStoreStyledSheet(store: SheetStore): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  let currentRow = 0;

  const includeNotes = Boolean(store.includeNotes);
  const numCols = includeNotes ? 7 : 6;
  const valueCol = numCols - 1;

  const sellers = store.sellers || [];

  const grossTeamSales = sellers.reduce((sum, s) => sum + (s.salesAmount || 0), 0);
  const totalBaseSalaries = sellers.reduce((sum, s) => sum + (s.baseSalary || 0), 0);
  const totalCommissions = sellers.reduce((sum, s) => sum + (s.commissionAmount || 0), 0);
  const totalPayrollToPay = sellers.reduce((sum, s) => sum + (s.totalSalary || 0), 0); 

  // Linhas onde os dados dos vendedores vão começar e terminar (1-index base para Fórmulas do Excel)
  const sellerStartRow = 7;
  const sellerEndRow = sellers.length > 0 ? 6 + sellers.length : 7;

  // Novo setCell suportando formatação nativa de moeda e fórmulas Excel
  const setCell = (r: number, c: number, v: string | number, style: any = {}, opts?: { isCurrency?: boolean, format?: string, formula?: string }) => {
    const cellRef = XLSX.utils.encode_cell({ r, c });
    const cell: XLSX.CellObject = {
      v: v ?? '', 
      t: typeof v === 'number' || opts?.formula ? 'n' : 's',
      s: style,
    };
    if (opts?.formula) {
      cell.f = opts.formula;
    }
    if (opts?.isCurrency || opts?.format) {
      cell.z = opts.format ?? CURRENCY_FORMAT;
    }
    ws[cellRef] = cell;
  };

  const setMergedRow = (r: number, startCol: number, endCol: number, val: string, style: any) => {
    for (let c = startCol; c <= endCol; c++) {
      setCell(r, c, c === startCol ? val : '', style);
    }
  };

  const merges: XLSX.Range[] = [];

  // ==========================================
  // LINHA 1: BANNER PRINCIPAL
  // ==========================================
  const titleText = `FECHAMENTO DE SALÁRIOS E VENDAS - ${store.name.toUpperCase()}`;
  setMergedRow(currentRow, 0, numCols - 1, titleText, {
    font: { name: 'Segoe UI', sz: 14, bold: true, color: { rgb: PALETTE.white } },
    fill: { fgColor: { rgb: PALETTE.black } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;

  // ==========================================
  // LINHA 2: SUBTÍTULO
  // ==========================================
  const now = new Date();
  const dateStr = now.toLocaleDateString('pt-BR');
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const subTitle = `Período: ${store.period} | Emitido em: ${dateStr} às ${timeStr}`;
  setMergedRow(currentRow, 0, numCols - 1, subTitle, {
    font: { name: 'Segoe UI', sz: 9.5, italic: true, color: { rgb: PALETTE.muted } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: { bottom: { style: 'medium', color: { rgb: PALETTE.black } } },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;

  // ==========================================
  // LINHAS 3 e 4: RESUMO DE INDICADORES DA LOJA
  // ==========================================
  // Linha 3
  setCell(currentRow, 0, 'Total Vendas da Loja:', {
    font: { name: 'Segoe UI', sz: 9, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 1, store.totalSales, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true });

  setCell(currentRow, 2, 'Total Salários Base:', {
    font: { name: 'Segoe UI', sz: 9, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 3, totalBaseSalaries, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: sellers.length > 0 ? `SUM(C${sellerStartRow}:C${sellerEndRow})` : undefined });

  setCell(currentRow, 4, 'Total Comissões da Equipe:', {
    font: { name: 'Segoe UI', sz: 9, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 5, totalCommissions, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: sellers.length > 0 ? `SUM(E${sellerStartRow}:E${sellerEndRow})` : undefined });
  
  if (includeNotes) {
    setCell(currentRow, 6, '', { fill: { fgColor: { rgb: PALETTE.white } }, border: BORDER_THIN });
    merges.push({ s: { r: currentRow, c: 5 }, e: { r: currentRow, c: 6 } });
  }
  currentRow++;

  // Linha 4
  setCell(currentRow, 0, 'Total Vendas da Equipe:', {
    font: { name: 'Segoe UI', sz: 9, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 1, grossTeamSales, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: sellers.length > 0 ? `SUM(B${sellerStartRow}:B${sellerEndRow})` : undefined });

  setCell(currentRow, 2, 'Equipe de Vendas:', {
    font: { name: 'Segoe UI', sz: 9, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 3, headcountLabel(store), {
    font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  });

  setCell(currentRow, 4, 'TOTAL A PAGAR NO MÊS:', {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: {
      top: { style: 'thin', color: { rgb: PALETTE.black } },
      bottom: { style: 'thin', color: { rgb: PALETTE.black } },
      left: { style: 'thin', color: { rgb: PALETTE.black } },
      right: { style: 'thin', color: { rgb: PALETTE.black } },
    },
  });
  setCell(currentRow, 5, totalPayrollToPay, {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: {
      top: { style: 'thin', color: { rgb: PALETTE.black } },
      bottom: { style: 'thin', color: { rgb: PALETTE.black } },
      left: { style: 'thin', color: { rgb: PALETTE.black } },
      right: { style: 'thin', color: { rgb: PALETTE.black } },
    },
  }, { isCurrency: true, formula: sellers.length > 0 ? `SUM(F${sellerStartRow}:F${sellerEndRow})` : undefined });
  
  if (includeNotes) {
    setCell(currentRow, 6, '', {
      fill: { fgColor: { rgb: PALETTE.gray } },
      border: {
        top: { style: 'thin', color: { rgb: PALETTE.black } },
        bottom: { style: 'thin', color: { rgb: PALETTE.black } },
        left: { style: 'thin', color: { rgb: PALETTE.black } },
        right: { style: 'thin', color: { rgb: PALETTE.black } },
      },
    });
    merges.push({ s: { r: currentRow, c: 5 }, e: { r: currentRow, c: 6 } });
  }
  currentRow++;

  // Linha em branco separadora
  currentRow++;

  // ==========================================
  // TABELA PRINCIPAL
  // ==========================================
  const sellerHeaders = [
    'Nome do Funcionário',
    'Vendas do Funcionário (R$)',
    'Salário Base (R$)',
    'Taxa',
    'Valor da Comissão (R$)',
    'TOTAL A RECEBER ESTE MÊS (R$)',
  ];

  if (includeNotes) {
    sellerHeaders.push('Observação');
  }

  sellerHeaders.forEach((h, colIdx) => {
    setCell(currentRow, colIdx, h, {
      font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.white } },
      fill: { fgColor: { rgb: PALETTE.black } },
      alignment: {
        horizontal: colIdx === 0 || (includeNotes && colIdx === 6) ? 'left' : colIdx === 3 ? 'center' : 'right',
        vertical: 'center',
        wrapText: true,
      },
      border: BORDER_THIN,
    });
  });
  currentRow++;

  if (sellers.length === 0) {
    setMergedRow(currentRow, 0, numCols - 1, 'Nenhum funcionário cadastrado nesta loja', {
      font: { name: 'Segoe UI', sz: 9.5, italic: true, color: { rgb: PALETTE.muted } },
      fill: { fgColor: { rgb: PALETTE.white } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: BORDER_THIN,
    });
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
    currentRow++;
  } else {
    sellers.forEach((seller) => {
      const bg = PALETTE.white;
      const rowNum = currentRow + 1; // Para as fórmulas (1-indexed)

      // 0. Nome
      setCell(currentRow, 0, seller.name, {
        font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'left', vertical: 'center' },
        border: BORDER_THIN,
      });

      // 1. Vendas
      setCell(currentRow, 1, seller.salesAmount || 0, {
        font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true });

      // 2. Salário Base
      setCell(currentRow, 2, seller.baseSalary || 0, {
        font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true });

      // 3. Taxa Comissão
      setCell(currentRow, 3, seller.rate, {
        font: { name: 'Segoe UI', sz: 9, color: { rgb: PALETTE.muted } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: BORDER_THIN,
      }, { format: seller.rateFormat });

      // 4. Valor Comissão (Fórmula Excel: Vendas × Taxa, ou o valor fixo)
      setCell(currentRow, 4, seller.commissionAmount || 0, {
        font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true, formula: seller.isFixedRate ? `D${rowNum}` : `ROUND(B${rowNum}*D${rowNum},2)` });

      // 5. Total a Receber no Mês (Fórmula Excel: Base + Comissão)
      setCell(currentRow, 5, seller.totalSalary || 0, {
        font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true, formula: `C${rowNum}+E${rowNum}` });

      // 6. Observação
      if (includeNotes) {
        setCell(currentRow, 6, seller.notes || '-', {
          font: { name: 'Segoe UI', sz: 9, italic: !!seller.notes, color: { rgb: seller.notes ? PALETTE.black : PALETTE.muted } },
          fill: { fgColor: { rgb: bg } },
          alignment: { horizontal: 'left', vertical: 'center' },
          border: BORDER_THIN,
        });
      }

      currentRow++;
    });
  }

  // Linha de SOMA TOTAL DA EQUIPE
  setCell(currentRow, 0, `SOMA TOTAL DA EQUIPE (${headcountLabel(store)})`, {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 1, grossTeamSales, {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(B${sellerStartRow}:B${sellerEndRow})` });
  
  setCell(currentRow, 2, totalBaseSalaries, {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(C${sellerStartRow}:C${sellerEndRow})` });
  
  setCell(currentRow, 3, '-', {
    font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.muted } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: BORDER_THIN,
  });
  
  setCell(currentRow, 4, totalCommissions, {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(E${sellerStartRow}:E${sellerEndRow})` });
  
  setCell(currentRow, 5, totalPayrollToPay, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(F${sellerStartRow}:F${sellerEndRow})` });
  
  if (includeNotes) {
    setCell(currentRow, 6, '-', {
      font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.muted } },
      fill: { fgColor: { rgb: PALETTE.gray } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: BORDER_THIN,
    });
  }
  currentRow++;
  currentRow++; // Linha em branco

  // ==========================================
  // QUADRO DE FECHAMENTO FINAL NO RODAPÉ
  // ==========================================
  const summaryMergeEnd = valueCol - 1;

  setMergedRow(currentRow, 0, summaryMergeEnd, 'TOTAL DE VENDAS REGISTRADAS NA LOJA', {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMergeEnd } });
  setCell(currentRow, valueCol, store.totalSales, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: 'B3' });
  currentRow++;

  setMergedRow(currentRow, 0, summaryMergeEnd, 'TOTAL DE VENDAS REALIZADAS PELA EQUIPE', {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMergeEnd } });
  setCell(currentRow, valueCol, grossTeamSales, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(B${sellerStartRow}:B${sellerEndRow})` });
  currentRow++;

  setMergedRow(currentRow, 0, summaryMergeEnd, 'TOTAL DE SALÁRIOS BASE A PAGAR', {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMergeEnd } });
  setCell(currentRow, valueCol, totalBaseSalaries, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(C${sellerStartRow}:C${sellerEndRow})` });
  currentRow++;

  setMergedRow(currentRow, 0, summaryMergeEnd, 'TOTAL DE COMISSÕES DE VENDAS A PAGAR', {
    font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMergeEnd } });
  setCell(currentRow, valueCol, totalCommissions, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(E${sellerStartRow}:E${sellerEndRow})` });
  currentRow++;

  setMergedRow(currentRow, 0, summaryMergeEnd, '(=) TOTAL GERAL A PAGAR NESTE MÊS (Salários Base + Comissões)', {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMergeEnd } });
  setCell(currentRow, valueCol, totalPayrollToPay, {
    font: { name: 'Segoe UI', sz: 12, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(F${sellerStartRow}:F${sellerEndRow})` });
  currentRow++;

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: currentRow - 1, c: numCols - 1 },
  });
  ws['!merges'] = merges;

  if (includeNotes) {
    ws['!cols'] = [{ wch: 42 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 22 }, { wch: 26 }, { wch: 32 }];
  } else {
    ws['!cols'] = [{ wch: 42 }, { wch: 25 }, { wch: 22 }, { wch: 18 }, { wch: 24 }, { wch: 30 }];
  }

  const rowHeights: XLSX.RowInfo[] = [];
  rowHeights[0] = { hpt: 32 };
  rowHeights[1] = { hpt: 20 };
  rowHeights[2] = { hpt: 22 };
  rowHeights[3] = { hpt: 22 };
  ws['!rows'] = rowHeights;

  (ws as any)._meta = { numCols, rowCount: currentRow, isMobile: false };
  return ws;
}

/**
 * Cria a aba de Resumo Consolidado Geral da Rede
 */
function createConsolidatedStyledSheet(stores: SheetStore[]): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  let currentRow = 0;
  const numCols = 7;

  const storeStartRow = 5;
  const storeEndRow = stores.length > 0 ? 4 + stores.length : 5;

  const setCell = (r: number, c: number, v: string | number, style: any = {}, opts?: { isCurrency?: boolean, formula?: string }) => {
    const cellRef = XLSX.utils.encode_cell({ r, c });
    const cell: XLSX.CellObject = {
      v: v ?? '', 
      t: typeof v === 'number' || opts?.formula ? 'n' : 's',
      s: style,
    };
    if (opts?.formula) cell.f = opts.formula;
    if (opts?.isCurrency) cell.z = CURRENCY_FORMAT;
    ws[cellRef] = cell;
  };

  const setMergedRow = (r: number, startCol: number, endCol: number, val: string, style: any) => {
    for (let c = startCol; c <= endCol; c++) {
      setCell(r, c, c === startCol ? val : '', style);
    }
  };

  const merges: XLSX.Range[] = [];

  setMergedRow(currentRow, 0, numCols - 1, 'RESUMO CONSOLIDADO DE VENDAS E SALÁRIOS DA REDE DE LOJAS', {
    font: { name: 'Segoe UI', sz: 14, bold: true, color: { rgb: PALETTE.white } },
    fill: { fgColor: { rgb: PALETTE.black } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;

  const now = new Date();
  const subTitle = `Emissão: ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR')} | Total de Lojas da Rede: ${stores.length}`;
  setMergedRow(currentRow, 0, numCols - 1, subTitle, {
    font: { name: 'Segoe UI', sz: 9.5, italic: true, color: { rgb: PALETTE.muted } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: { bottom: { style: 'medium', color: { rgb: PALETTE.black } } },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;
  currentRow++;

  const headers = [
    'Loja / Unidade',
    'Vendas da Loja',
    'Vendas da Equipe',
    'Funcionários',
    'Total Salários Base',
    'Total Comissões',
    'TOTAL A PAGAR NO MÊS (R$)',
  ];

  headers.forEach((h, colIdx) => {
    setCell(currentRow, colIdx, h, {
      font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.white } },
      fill: { fgColor: { rgb: PALETTE.black } },
      alignment: {
        horizontal: colIdx === 0 ? 'left' : 'right',
        vertical: 'center',
        wrapText: true,
      },
      border: BORDER_THIN,
    });
  });
  currentRow++;

  let netStoreSales = 0, netGrossTeamSales = 0, netBaseAll = 0, netCommAll = 0, netPayrollAll = 0;

  stores.forEach((store) => {
    const bg = PALETTE.white;
    const sellers = store.sellers || [];
    const rowNum = currentRow + 1;

    const grossSales = sellers.reduce((sum, s) => sum + (s.salesAmount || 0), 0);
    const baseSalaries = sellers.reduce((sum, s) => sum + (s.baseSalary || 0), 0);
    const commissions = sellers.reduce((sum, s) => sum + (s.commissionAmount || 0), 0);
    const storePayroll = sellers.reduce((sum, s) => sum + (s.totalSalary || 0), 0);

    netStoreSales += store.totalSales || 0;
    netGrossTeamSales += grossSales;
    netBaseAll += baseSalaries;
    netCommAll += commissions;
    netPayrollAll += storePayroll;

    setCell(currentRow, 0, store.name, {
      font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: BORDER_THIN,
    });
    setCell(currentRow, 1, store.totalSales || 0, {
      font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, 'B3') });
    
    setCell(currentRow, 2, grossSales, {
      font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, 'B4') });
    
    setCell(currentRow, 3, store.headcount, {
      font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: BORDER_THIN,
    });
    
    setCell(currentRow, 4, baseSalaries, {
      font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, 'D3') });
    
    setCell(currentRow, 5, commissions, {
      font: { name: 'Segoe UI', sz: 9.5, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, 'F3') });
    
    setCell(currentRow, 6, storePayroll, {
      font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: `E${rowNum}+F${rowNum}` });
    currentRow++;
  });

  // Linha TOTAL GERAL REDE
  setCell(currentRow, 0, 'TOTAL GERAL DA REDE', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  });
  setCell(currentRow, 1, netStoreSales, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(B${storeStartRow}:B${storeEndRow})` });
  
  setCell(currentRow, 2, netGrossTeamSales, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(C${storeStartRow}:C${storeEndRow})` });
  
  setCell(currentRow, 3, stores.reduce((acc, s) => acc + s.headcount, 0), {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { formula: `SUM(D${storeStartRow}:D${storeEndRow})` });
  
  setCell(currentRow, 4, netBaseAll, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(E${storeStartRow}:E${storeEndRow})` });
  
  setCell(currentRow, 5, netCommAll, {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(F${storeStartRow}:F${storeEndRow})` });
  
  setCell(currentRow, 6, netPayrollAll, {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(G${storeStartRow}:G${storeEndRow})` });
  currentRow++;

  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: currentRow - 1, c: numCols - 1 } });
  ws['!merges'] = merges;
  ws['!cols'] = [{ wch: 42 }, { wch: 22 }, { wch: 22 }, { wch: 18 }, { wch: 22 }, { wch: 20 }, { wch: 26 }];
  (ws as any)._meta = { numCols, rowCount: currentRow, isMobile: false };
  return ws;
}

/**
 * Cria a planilha da loja OTIMIZADA PARA CELULAR
 */
function createStoreMobileSheet(store: SheetStore): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  let currentRow = 0;

  const includeNotes = Boolean(store.includeNotes);
  const numCols = includeNotes ? 6 : 5;
  const valueCol = numCols - 1;

  const sellers = store.sellers || [];

  const grossTeamSales = sellers.reduce((sum, s) => sum + (s.salesAmount || 0), 0);
  const totalBaseSalaries = sellers.reduce((sum, s) => sum + (s.baseSalary || 0), 0);
  const totalCommissions = sellers.reduce((sum, s) => sum + (s.commissionAmount || 0), 0);
  const totalPayrollToPay = sellers.reduce((sum, s) => sum + (s.totalSalary || 0), 0);

  const sellerStartRow = 8;
  const sellerEndRow = sellers.length > 0 ? 7 + sellers.length : 8;

  const setCell = (r: number, c: number, v: string | number, style: any = {}, opts?: { isCurrency?: boolean, formula?: string }) => {
    const cellRef = XLSX.utils.encode_cell({ r, c });
    const cell: XLSX.CellObject = {
      v: v ?? '', 
      t: typeof v === 'number' || opts?.formula ? 'n' : 's',
      s: style,
    };
    if (opts?.formula) cell.f = opts.formula;
    if (opts?.isCurrency) cell.z = CURRENCY_FORMAT;
    ws[cellRef] = cell;
  };

  const setMergedRow = (r: number, startCol: number, endCol: number, val: string, style: any) => {
    for (let c = startCol; c <= endCol; c++) {
      setCell(r, c, c === startCol ? val : '', style);
    }
  };

  const merges: XLSX.Range[] = [];

  const titleText = `${store.name.toUpperCase()} - FECHAMENTO`;
  setMergedRow(currentRow, 0, numCols - 1, titleText, {
    font: { name: 'Segoe UI', sz: 13.5, bold: true, color: { rgb: PALETTE.white } },
    fill: { fgColor: { rgb: PALETTE.black } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;

  const now = new Date();
  const subTitle = `Período: ${store.period} · Emissão: ${now.toLocaleDateString('pt-BR')}`;
  setMergedRow(currentRow, 0, numCols - 1, subTitle, {
    font: { name: 'Segoe UI', sz: 9.5, italic: true, color: { rgb: PALETTE.muted } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: { bottom: { style: 'medium', color: { rgb: PALETTE.black } } },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;

  setCell(currentRow, 0, 'Vendas Loja:', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 1, store.totalSales || 0, {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true });
  setCell(currentRow, 2, 'Vendas Equipe:', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  for (let c = 3; c <= valueCol; c++) {
    setCell(currentRow, c, c === 3 ? grossTeamSales : '', {
      font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: PALETTE.white } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, c === 3 ? { isCurrency: true, formula: sellers.length > 0 ? `SUM(B${sellerStartRow}:B${sellerEndRow})` : undefined } : undefined);
  }
  merges.push({ s: { r: currentRow, c: 3 }, e: { r: currentRow, c: valueCol } });
  currentRow++;

  setCell(currentRow, 0, 'Sal. Base Total:', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 1, totalBaseSalaries, {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: sellers.length > 0 ? `SUM(C${sellerStartRow}:C${sellerEndRow})` : undefined });
  
  setCell(currentRow, 2, 'Comissões:', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  for (let c = 3; c <= valueCol; c++) {
    setCell(currentRow, c, c === 3 ? totalCommissions : '', {
      font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: PALETTE.white } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, c === 3 ? { isCurrency: true, formula: sellers.length > 0 ? `SUM(D${sellerStartRow}:D${sellerEndRow})` : undefined } : undefined);
  }
  merges.push({ s: { r: currentRow, c: 3 }, e: { r: currentRow, c: valueCol } });
  currentRow++;

  const payLabelEnd = Math.max(1, valueCol - 2);
  setMergedRow(currentRow, 0, payLabelEnd, 'TOTAL A PAGAR NO MÊS (Base + Com.):', {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: {
      top: { style: 'thin', color: { rgb: PALETTE.black } },
      bottom: { style: 'thin', color: { rgb: PALETTE.black } },
      left: { style: 'thin', color: { rgb: PALETTE.black } },
      right: { style: 'thin', color: { rgb: PALETTE.black } },
    },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: payLabelEnd } });

  for (let c = payLabelEnd + 1; c <= valueCol; c++) {
    setCell(currentRow, c, c === payLabelEnd + 1 ? totalPayrollToPay : '', {
      font: { name: 'Segoe UI', sz: 12.5, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: PALETTE.gray } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: {
        top: { style: 'thin', color: { rgb: PALETTE.black } },
        bottom: { style: 'thin', color: { rgb: PALETTE.black } },
        left: { style: 'thin', color: { rgb: PALETTE.black } },
        right: { style: 'thin', color: { rgb: PALETTE.black } },
      },
    }, c === payLabelEnd + 1 ? { isCurrency: true, formula: sellers.length > 0 ? `SUM(E${sellerStartRow}:E${sellerEndRow})` : undefined } : undefined);
  }
  merges.push({ s: { r: currentRow, c: payLabelEnd + 1 }, e: { r: currentRow, c: valueCol } });
  currentRow++;

  currentRow++; // blank row

  const mobileHeaders = [
    'Funcionário',
    'Vendas (R$)',
    'Sal. Base',
    'Comissão',
    'TOTAL A RECEBER',
  ];
  if (includeNotes) mobileHeaders.push('Obs');

  mobileHeaders.forEach((h, colIdx) => {
    setCell(currentRow, colIdx, h, {
      font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.white } },
      fill: { fgColor: { rgb: PALETTE.black } },
      alignment: {
        horizontal: colIdx === 0 || (includeNotes && colIdx === 5) ? 'left' : 'right',
        vertical: 'center',
        wrapText: true,
      },
      border: BORDER_THIN,
    });
  });
  currentRow++;

  if (sellers.length === 0) {
    setMergedRow(currentRow, 0, numCols - 1, 'Nenhum funcionário cadastrado nesta loja', {
      font: { name: 'Segoe UI', sz: 10, italic: true, color: { rgb: PALETTE.muted } },
      fill: { fgColor: { rgb: PALETTE.white } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: BORDER_THIN,
    });
    merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
    currentRow++;
  } else {
    sellers.forEach((seller) => {
      const bg = PALETTE.white;
      const rowNum = currentRow + 1;

      setCell(currentRow, 0, seller.name, {
        font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'left', vertical: 'center' },
        border: BORDER_THIN,
      });

      setCell(currentRow, 1, seller.salesAmount || 0, {
        font: { name: 'Segoe UI', sz: 10.5, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true });

      setCell(currentRow, 2, seller.baseSalary || 0, {
        font: { name: 'Segoe UI', sz: 10.5, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true });

      setCell(currentRow, 3, seller.commissionAmount || 0, {
        font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: bg } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: BORDER_THIN,
      }, { isCurrency: true, formula: seller.isFixedRate ? undefined : `ROUND(B${rowNum}*${seller.rate},2)` });

      setCell(currentRow, 4, seller.totalSalary || 0, {
        font: { name: 'Segoe UI', sz: 11.5, bold: true, color: { rgb: PALETTE.black } },
        fill: { fgColor: { rgb: PALETTE.gray } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: {
          top: { style: 'thin', color: { rgb: PALETTE.hairline } },
          bottom: { style: 'thin', color: { rgb: PALETTE.hairline } },
          left: { style: 'thin', color: { rgb: PALETTE.hairline } },
          right: { style: 'thin', color: { rgb: PALETTE.hairline } },
        },
      }, { isCurrency: true, formula: `C${rowNum}+D${rowNum}` });

      if (includeNotes) {
        setCell(currentRow, 5, seller.notes || '-', {
          font: { name: 'Segoe UI', sz: 9.5, italic: !!seller.notes, color: { rgb: seller.notes ? PALETTE.black : PALETTE.muted } },
          fill: { fgColor: { rgb: bg } },
          alignment: { horizontal: seller.notes ? 'left' : 'center', vertical: 'center' },
          border: BORDER_THIN,
        });
      }

      currentRow++;
    });
  }

  // SOMA TOTAL
  setCell(currentRow, 0, `SOMA TOTAL (${store.headcount})`, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  setCell(currentRow, 1, grossTeamSales, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(B${sellerStartRow}:B${sellerEndRow})` });
  
  setCell(currentRow, 2, totalBaseSalaries, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(C${sellerStartRow}:C${sellerEndRow})` });
  
  setCell(currentRow, 3, totalCommissions, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(D${sellerStartRow}:D${sellerEndRow})` });
  
  setCell(currentRow, 4, totalPayrollToPay, {
    font: { name: 'Segoe UI', sz: 12, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(E${sellerStartRow}:E${sellerEndRow})` });
  
  if (includeNotes) {
    setCell(currentRow, 5, '-', {
      font: { name: 'Segoe UI', sz: 9.5, color: { rgb: PALETTE.muted } },
      fill: { fgColor: { rgb: PALETTE.gray } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: BORDER_THIN,
    });
  }
  currentRow++;
  currentRow++; // Linha em branco

  // RESUMO FINAL COMPACTO
  const summaryMerge = valueCol - 1;
  setMergedRow(currentRow, 0, summaryMerge, 'TOTAL VENDAS DA LOJA', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMerge } });
  setCell(currentRow, valueCol, store.totalSales || 0, {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: 'B3' });
  currentRow++;

  setMergedRow(currentRow, 0, summaryMerge, 'TOTAL VENDAS DA EQUIPE', {
    font: { name: 'Segoe UI', sz: 10, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_THIN,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMerge } });
  setCell(currentRow, valueCol, grossTeamSales, {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_THIN,
  }, { isCurrency: true, formula: `SUM(B${sellerStartRow}:B${sellerEndRow})` });
  currentRow++;

  setMergedRow(currentRow, 0, summaryMerge, '(=) TOTAL A PAGAR NO MÊS (Base + Comissões)', {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: summaryMerge } });
  setCell(currentRow, valueCol, totalPayrollToPay, {
    font: { name: 'Segoe UI', sz: 12.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(E${sellerStartRow}:E${sellerEndRow})` });
  currentRow++;

  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: currentRow - 1, c: numCols - 1 } });
  ws['!merges'] = merges;

  if (includeNotes) {
    ws['!cols'] = [{ wch: 20 }, { wch: 15 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 22 }];
  } else {
    ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 15 }, { wch: 15 }, { wch: 20 }];
  }

  const rowHeights: XLSX.RowInfo[] = [];
  rowHeights[0] = { hpt: 36 }; 
  rowHeights[1] = { hpt: 22 }; 
  rowHeights[2] = { hpt: 24 }; 
  rowHeights[3] = { hpt: 24 }; 
  rowHeights[4] = { hpt: 30 }; 
  ws['!rows'] = rowHeights;

  ws['!sheetViews'] = [{ showGridLines: true, zoomScale: 100, zoomScaleNormal: 100, workbookViewId: 0, topLeftCell: 'A1' }];
  (ws as any)._meta = { numCols, rowCount: currentRow, isMobile: true };
  return ws;
}

/**
 * Cria a aba de Resumo Consolidado OTIMIZADA PARA CELULAR
 */
function createConsolidatedMobileSheet(stores: SheetStore[]): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  let currentRow = 0;
  const numCols = 4;

  const storeStartRow = 5;
  const storeEndRow = stores.length > 0 ? 4 + stores.length : 5;

  const setCell = (r: number, c: number, v: string | number, style: any = {}, opts?: { isCurrency?: boolean, formula?: string }) => {
    const cellRef = XLSX.utils.encode_cell({ r, c });
    const cell: XLSX.CellObject = {
      v: v ?? '', 
      t: typeof v === 'number' || opts?.formula ? 'n' : 's',
      s: style,
    };
    if (opts?.formula) cell.f = opts.formula;
    if (opts?.isCurrency) cell.z = CURRENCY_FORMAT;
    ws[cellRef] = cell;
  };

  const setMergedRow = (r: number, startCol: number, endCol: number, val: string, style: any) => {
    for (let c = startCol; c <= endCol; c++) {
      setCell(r, c, c === startCol ? val : '', style);
    }
  };

  const merges: XLSX.Range[] = [];

  setMergedRow(currentRow, 0, numCols - 1, 'RESUMO GERAL - REDE DE LOJAS', {
    font: { name: 'Segoe UI', sz: 13, bold: true, color: { rgb: PALETTE.white } },
    fill: { fgColor: { rgb: PALETTE.black } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;

  const now = new Date();
  const subTitle = `Emissão: ${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} | Lojas: ${stores.length}`;
  setMergedRow(currentRow, 0, numCols - 1, subTitle, {
    font: { name: 'Segoe UI', sz: 9.5, italic: true, color: { rgb: PALETTE.muted } },
    fill: { fgColor: { rgb: PALETTE.white } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: { bottom: { style: 'medium', color: { rgb: PALETTE.black } } },
  });
  merges.push({ s: { r: currentRow, c: 0 }, e: { r: currentRow, c: numCols - 1 } });
  currentRow++;
  currentRow++;

  const headers = [
    'Loja / Unidade',
    'Vendas Loja',
    'Vendas Equipe',
    'TOTAL A PAGAR',
  ];

  headers.forEach((h, colIdx) => {
    setCell(currentRow, colIdx, h, {
      font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.white } },
      fill: { fgColor: { rgb: PALETTE.black } },
      alignment: {
        horizontal: colIdx === 0 ? 'left' : 'right',
        vertical: 'center',
        wrapText: true,
      },
      border: BORDER_THIN,
    });
  });
  currentRow++;

  let netStoreSales = 0, netGrossTeamSales = 0, netPayrollAll = 0;

  stores.forEach((store) => {
    const bg = PALETTE.white;
    const sellers = store.sellers || [];

    const grossSales = sellers.reduce((sum, s) => sum + (s.salesAmount || 0), 0);
    const storePayroll = sellers.reduce((sum, s) => sum + (s.totalSalary || 0), 0);

    netStoreSales += store.totalSales || 0;
    netGrossTeamSales += grossSales;
    netPayrollAll += storePayroll;

    setCell(currentRow, 0, store.name, {
      font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: BORDER_THIN,
    });
    setCell(currentRow, 1, store.totalSales || 0, {
      font: { name: 'Segoe UI', sz: 10.5, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, 'B3') });
    
    setCell(currentRow, 2, grossSales, {
      font: { name: 'Segoe UI', sz: 10.5, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: bg } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, 'D3') });
    
    setCell(currentRow, 3, storePayroll, {
      font: { name: 'Segoe UI', sz: 11.5, bold: true, color: { rgb: PALETTE.black } },
      fill: { fgColor: { rgb: PALETTE.gray } },
      alignment: { horizontal: 'right', vertical: 'center' },
      border: BORDER_THIN,
    }, { isCurrency: true, formula: inStoreSheet(store, store.includeNotes ? 'E5' : 'D5') });
    currentRow++;
  });

  // Linha TOTAL GERAL REDE
  setCell(currentRow, 0, 'TOTAL DA REDE', {
    font: { name: 'Segoe UI', sz: 11, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'left', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  });
  setCell(currentRow, 1, netStoreSales, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(B${storeStartRow}:B${storeEndRow})` });
  
  setCell(currentRow, 2, netGrossTeamSales, {
    font: { name: 'Segoe UI', sz: 10.5, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(C${storeStartRow}:C${storeEndRow})` });
  
  setCell(currentRow, 3, netPayrollAll, {
    font: { name: 'Segoe UI', sz: 12, bold: true, color: { rgb: PALETTE.black } },
    fill: { fgColor: { rgb: PALETTE.gray } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: BORDER_DOUBLE_BOTTOM,
  }, { isCurrency: true, formula: `SUM(D${storeStartRow}:D${storeEndRow})` });
  currentRow++;

  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: currentRow - 1, c: numCols - 1 } });
  ws['!merges'] = merges;
  ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 20 }];

  const rowHeights: XLSX.RowInfo[] = [];
  rowHeights[0] = { hpt: 36 };
  rowHeights[1] = { hpt: 22 };
  ws['!rows'] = rowHeights;

  ws['!sheetViews'] = [{ showGridLines: true, zoomScale: 100, zoomScaleNormal: 100, workbookViewId: 0, topLeftCell: 'A1' }];
  (ws as any)._meta = { numCols, rowCount: currentRow, isMobile: true };
  return ws;
}

function appendSheetWithExactPrintArea(wb: XLSX.WorkBook, ws: XLSX.WorkSheet, sheetName: string) {
  const meta = (ws as any)._meta || { numCols: 6, rowCount: 20, isMobile: false };
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const lastColLetter = XLSX.utils.encode_col(meta.numCols - 1);
  const lastRowNum = meta.rowCount;
  ws['!ref'] = `A1:${lastColLetter}${lastRowNum}`;
  ws['!sheetViews'] = [{ showGridLines: true, zoomScale: 100, zoomScaleNormal: 100, workbookViewId: 0, topLeftCell: 'A1' }];
  delete (ws as any)['!pageSetup'];
  delete (ws as any)['!margins'];
  delete (ws as any)['!printArea'];
}

/**
 * Baixa a planilha com as fórmulas: uma loja só, ou a rede, com uma aba por loja e o resumo.
 * A compacta tem menos colunas e letra maior, para abrir no celular.
 */
export function exportToExcel(stores: Store[], month: MonthId, { isNetwork = false, isCompact = false } = {}): void {
  const wb = XLSX.utils.book_new();
  const summaryName = 'Resumo Geral';
  const sheetNames = new Set([summaryName.toLowerCase()]);
  const sheetStores = stores.map((store, index) =>
    toSheetStore(store, month, sanitizeSheetName(store.name, index, sheetNames))
  );

  if (isNetwork) {
    const summary = isCompact ? createConsolidatedMobileSheet(sheetStores) : createConsolidatedStyledSheet(sheetStores);
    appendSheetWithExactPrintArea(wb, summary, summaryName);
  }

  for (const store of sheetStores) {
    const ws = isCompact ? createStoreMobileSheet(store) : createStoreStyledSheet(store);
    appendSheetWithExactPrintArea(wb, ws, store.sheetName);
  }

  const place = isNetwork ? 'todas-as-lojas' : slug(stores[0].name);
  XLSX.writeFile(wb, `folha-${place}-${slug(monthLabel(month))}.xlsx`);
}
