import type { FocusEvent, MouseEvent } from 'react';

export const focusOn = (selector: string): void => {
  document.querySelector<HTMLElement>(selector)?.focus();
};

/** Para um elemento que só aparece depois que a tela mudar. */
export const focusAfterRender = (selector: string): void => {
  requestAnimationFrame(() => focusOn(selector));
};

/** O botão principal da barra de baixo, que muda conforme a folha: lançar, fechar ou enviar. */
export const NEXT_STEP = 'proximo-passo';

export const newSellerField = (field: string): string => `input[name="novo-${field}"]`;

// ---------- entrar num campo de valor seleciona tudo, para digitar por cima

let isEntering = false;

/** Um segundo clique no mesmo campo só posiciona o cursor. */
export const selectOnEntry = {
  onMouseDown: ({ currentTarget }: MouseEvent<HTMLInputElement>) => {
    isEntering = document.activeElement !== currentTarget;
  },
  onFocus: ({ currentTarget }: FocusEvent<HTMLInputElement>) => currentTarget.select(),
  onMouseUp: (event: MouseEvent<HTMLInputElement>) => {
    const { selectionStart, selectionEnd, value } = event.currentTarget;
    const isAllSelected = selectionStart === 0 && selectionEnd === value.length;
    if (isEntering && isAllSelected) event.preventDefault(); // sem isto, o Safari desfaz a seleção
  },
};

// ---------- a tabela de vendedores: Enter desce e Shift+Enter sobe, como numa planilha

/** 1 para descer, -1 para subir, 0 se a tecla é outra. */
export function rowStep(event: { key: string; shiftKey: boolean }): 1 | 0 | -1 {
  if (event.key === 'ArrowUp' || (event.key === 'Enter' && event.shiftKey)) return -1;
  if (event.key === 'ArrowDown' || event.key === 'Enter') return 1;
  return 0;
}

export function focusNextRow(from: HTMLInputElement, step: 1 | -1): void {
  const column = [...document.querySelectorAll<HTMLInputElement>(`input[data-column="${from.dataset.column}"]`)];
  const next = column[column.indexOf(from) + step];
  if (next) next.focus();
  else if (step === 1) from.blur();
}
