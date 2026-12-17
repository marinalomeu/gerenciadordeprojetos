import { useState } from "react";

/**
 * Logo oficial VALOR INTERNACIONAL (wordmark branco, WebP com transparência).
 * O arquivo deve ser colocado em public/brand/valor-internacional.webp.
 * Enquanto o arquivo não estiver no repositório, exibimos o nome em texto,
 * sem criar um logotipo substituto. Sempre sobre fundo azul escuro para contraste.
 */
export const LOGO_SRC = "/brand/valor-internacional.webp";

export function BrandLogo({ className = "" }: { className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className={`select-none leading-tight text-white ${className}`} aria-label="Valor Internacional">
      <span className="block text-[13px] font-semibold tracking-[.2em]">VALOR</span>
      <span className="block text-[9px] font-medium tracking-[.3em] text-white/70">INTERNACIONAL</span>
    </span>;
  }
  return <img src={LOGO_SRC} alt="Valor Internacional" onError={() => setFailed(true)}
    className={`h-8 w-auto max-w-[170px] object-contain ${className}`} />;
}
