import { useApp } from '../hooks/useApp';
import { useOpenNextMonth } from '../hooks/useOpenNextMonth';
import { ALL_STORES, goTo, linkTo, usePath } from '../hooks/usePath';
import type { MonthId } from '../types/payroll';
import { addMonths, closingMonth, monthLabel, monthName } from '../utils/months';

const selectClass = 'self-center h-9 px-1 border border-black rounded-control bg-white';

/** O endereço da mesma loja em outro mês, ou de todas as lojas se ela não existia. */
export function useMonthLink(): (month: MonthId) => string {
  const { months } = useApp();
  const [, place] = usePath();
  return (month) => linkTo(month, months[month].some((store) => store.id === place) ? place : ALL_STORES);
}

/** Os meses no topo da tela. Os três últimos ficam à vista e os outros, em "Anteriores". */
export function MonthNav() {
  const { month, months, stores } = useApp();
  const monthLink = useMonthLink();
  const next = useOpenNextMonth();

  const ids = Object.keys(months).sort();
  const recent = ids.slice(-3);
  const tabs = recent.includes(month) ? recent : [month, ...recent];
  const older = ids.filter((id) => !tabs.includes(id)).reverse();
  const tab = 'flex items-center h-17 border-y-3 border-transparent';

  return (
    <nav aria-label="Meses" className="flex flex-wrap gap-x-[clamp(20px,2.1vw,30px)]">
      {older.length > 0 && (
        <select
          aria-label="Meses anteriores"
          className={selectClass}
          value=""
          onChange={(event) => goTo(monthLink(event.target.value))}
        >
          <option value="">Anteriores</option>
          {older.map((id) => (
            <option key={id} value={id}>
              {monthLabel(id)}
            </option>
          ))}
        </select>
      )}
      {ids.length === 1 && stores.every((store) => !store.closedAt) ? (
        <FirstMonthSelect />
      ) : (
        tabs.map((id) => (
          <a
            key={id}
            href={monthLink(id)}
            aria-current={id === month ? 'page' : undefined}
            className={`${tab} ${
              id === month ? 'border-b-black font-semibold' : 'text-muted hover:border-b-hairline'
            }`}
          >
            {id === month ? monthLabel(id) : monthName(id)}
          </a>
        ))
      )}
      {next && (
        <button type="button" className={`${tab} text-muted hover:border-b-hairline`} onClick={next.open}>
          {next.label}
        </button>
      )}
    </nav>
  );
}

/** Muda o mês da folha aberta, com recado e "Desfazer". */
export function useRenameMonth(): (to: MonthId) => void {
  const { month, stores, renameMonth, notify } = useApp();
  const [, place] = usePath();
  return (to) => {
    renameMonth(month, to);
    goTo(linkTo(to, place || ALL_STORES), { replace: true });
    if (stores.length === 0) return;
    notify({
      text: `Esta folha agora é de ${monthLabel(to).toLowerCase()}.`,
      action: {
        label: 'Desfazer',
        run: () => {
          renameMonth(to, month);
          goTo(linkTo(month, place || ALL_STORES), { replace: true });
          notify(null);
        },
      },
    });
  };
}

/** Enquanto só existe um mês, dá para corrigir qual é: a folha pode ter começado no mês errado. */
function FirstMonthSelect() {
  const { month } = useApp();
  const renameMonth = useRenameMonth();
  const latest = addMonths(closingMonth(), 1);
  const options = [month, ...Array.from({ length: 13 }, (_, index) => addMonths(latest, -index))];

  return (
    <select
      aria-label="Mês da folha"
      className={selectClass}
      value={month}
      onChange={(event) => renameMonth(event.target.value)}
    >
      {[...new Set(options)]
        .sort()
        .reverse()
        .map((id) => (
          <option key={id} value={id}>
            {monthLabel(id)}
          </option>
        ))}
    </select>
  );
}
