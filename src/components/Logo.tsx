/** Os dois traços são os mesmos que marcam uma folha fechada. */
export const Logo = ({ className = '' }: { className?: string }) => (
  <span
    translate="no"
    className={`block border-b-5 border-double border-black pb-0.5 font-serif text-[1.5625rem] leading-7 font-bold tracking-[-0.01em] ${className}`}
  >
    FechaFolha
  </span>
);
