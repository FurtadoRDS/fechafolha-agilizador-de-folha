import type { ReactNode } from 'react';

/** A barra de baixo: o recado de um lado, as ações do outro. Fica sempre à vista. */
export const BottomBar = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-0 z-2 mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t bg-white max-lg:-mx-(--phone-gutter) max-lg:border-black max-lg:px-(--phone-gutter) max-lg:pt-3.5 max-lg:pb-[max(14px,env(safe-area-inset-bottom))] lg:border-hairline lg:pt-[17px] lg:pb-5.5">
    {children}
  </div>
);
