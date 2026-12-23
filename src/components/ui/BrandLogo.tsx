import { useState } from "react";
import { PORTFOLIO } from "../../app/portfolio";

/**
 * Logo oficial VALOR INTERNACIONAL (wordmark branco, WebP com transparência).
 * Arquivo: public/brand/valor-internacional.webp. Se não carregar, exibimos o nome em texto.
 * Sempre sobre fundo azul escuro para contraste.
 */
export const LOGO_SRC = "/brand/valor-internacional.webp";

export function BrandLogo({ className = "" }: { className?: string }) {
  const [failed, setFailed] = useState(false);
  // Portfólio: marca neutra no lugar do logo do cliente.
  if (PORTFOLIO) {
    return <span className={`inline-flex select-none items-center gap-2 text-white ${className}`} aria-label="Gerenciador de projetos (demo)">
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/[.12] text-[13px] font-bold">G</span>
      <span className="leading-tight"><span className="block text-[14px] font-semibold tracking-tight">Gerenciador</span><span className="block text-[10px] font-medium text-white/60">de projetos · demo</span></span>
    </span>;
  }
  if (failed) {
    return <span className={`select-none leading-tight text-white ${className}`} aria-label="Valor Internacional">
      <span className="block text-[13px] font-semibold tracking-[.2em]">VALOR</span>
      <span className="block text-[9px] font-medium tracking-[.3em] text-white/70">INTERNACIONAL</span>
    </span>;
  }
  return <img src={LOGO_SRC} alt="Valor Internacional" onError={() => setFailed(true)}
    className={`w-auto max-w-[180px] object-contain ${className || "h-9"}`} />;
}
