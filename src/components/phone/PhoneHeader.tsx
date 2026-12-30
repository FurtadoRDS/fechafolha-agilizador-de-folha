import { useApp } from '../../hooks/useApp';
import { useOpenNextMonth } from '../../hooks/useOpenNextMonth';
import { goTo } from '../../hooks/usePath';
import { addMonths, closingMonth, monthLabel } from '../../utils/months';
import { useMonthLink, useRenameMonth } from '../MonthNav';

const NEXT = 'proximo';

/** No celular, os meses cabem numa lista só. */
export function PhoneHeader() {
  const { month, months, stores } = useApp();
  const monthLink = useMonthLink();
  const renameMonth = useRenameMonth();
  const next = useOpenNextMonth();

  const ids = Object.keys(months).sort().reverse();
  const canRename = ids.length === 1 && stores.every((store) => !store.closedAt);
  const otherMonths = Array.from({ length: 13 }, (_, index) => addMonths(closingMonth(), 1 - index)).filter(
    (id) => id !== month
  );

  const onChange = (value: string) => {
    if (value === NEXT) next?.open();
    else if (value in months) goTo(monthLink(value));
    else renameMonth(value);
  };

  return (
    <header className="flex items-center justify-between gap-3 border-b border-black px-(--phone-gutter) py-2.5">
      <span
        translate="no"
        className="border-b-4 border-double border-black pb-px font-serif text-[1.3125rem] leading-[25px] font-bold tracking-[-0.01em]"
      >
        FechaFolha
      </span>
      <select
        aria-label="Mês"
        className="h-10 rounded-control border border-black bg-white px-1.5"
        value={month}
        onChange={(event) => onChange(event.target.value)}
      >
        {ids.map((id) => (
          <option key={id} value={id}>
            {monthLabel(id)}
          </option>
        ))}
        {next && <option value={NEXT}>{next.label}…</option>}
        {canRename && (
          <optgroup label="Esta folha é de outro mês">
            {otherMonths.map((id) => (
              <option key={id} value={id}>
                {monthLabel(id)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </header>
  );
}
