import { goBackTo } from '../hooks/usePath';

/** Sobe uma tela sem empilhar endereços: depois dele, o voltar do aparelho segue subindo. */
export const BackLink = ({ href, children }: { href: string; children: string }) => (
  <a
    href={href}
    className="flex min-h-11 items-center gap-[7px]"
    onClick={(event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // abrir em outra aba
      event.preventDefault();
      goBackTo(href);
    }}
  >
    <svg width="9" height="14" viewBox="0 0 9 14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden className="shrink-0">
      <path d="M7.5 1.5L2 7l5.5 5.5" />
    </svg>
    <span className="link wrap-anywhere">{children}</span>
  </a>
);
