import type { ReactNode } from 'react';

interface ScreenTitleProps {
  children: ReactNode;
  detail?: ReactNode;
}

/** O título da tela. Aceita foco porque, na troca de tela, o leitor de tela recomeça daqui. */
export const ScreenTitle = ({ children, detail }: ScreenTitleProps) => (
  <div className="min-w-0">
    <h1
      tabIndex={-1}
      className="font-serif text-title-phone leading-[1.15] font-bold tracking-[-0.01em] text-balance wrap-anywhere lg:text-title"
    >
      {children}
    </h1>
    {detail && <p className="mt-0.5 text-muted lg:mt-1">{detail}</p>}
  </div>
);
