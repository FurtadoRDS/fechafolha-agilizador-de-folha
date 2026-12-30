import type { StoreStatus } from '../utils/payroll';

interface StoreStatusLabelProps {
  status: StoreStatus;
  className?: string;
  isCompact?: boolean;
}

/** Só o que falta tem cor. O que está pronto fica quieto. */
export const StoreStatusLabel = ({ status, className = '', isCompact = false }: StoreStatusLabelProps) => (
  <span className={status.kind === 'pending' ? `pending ${isCompact ? 'px-1.5 py-px' : ''}` : className}>
    {status.label}
  </span>
);
