import { addMonths, monthName } from '../utils/months';
import { useApp } from './useApp';
import { ALL_STORES, goBackTo, goTo, linkTo, usePath } from './usePath';

/** "Abrir janeiro", a partir do último mês que tem lojas. */
export function useOpenNextMonth(): { label: string; open: () => void } | null {
  const { months, openNextMonth, removeMonth, notify } = useApp();
  const [, place] = usePath();
  const last = Object.keys(months).sort().at(-1)!;
  if (months[last].length === 0) return null;

  const name = monthName(addMonths(last, 1));
  return {
    label: `Abrir ${name.toLowerCase()}`,
    open: () => {
      const next = openNextMonth(last);
      const from = window.location.hash;
      goTo(linkTo(next, months[last].some((store) => store.id === place) ? place : ALL_STORES));
      notify({
        text: `${name} aberto com as mesmas equipes, taxas e salários. Falta digitar as vendas.`,
        action: {
          label: 'Desfazer',
          run: async () => {
            await goBackTo(from);
            removeMonth(next);
            notify(null);
          },
        },
      });
    },
  };
}
