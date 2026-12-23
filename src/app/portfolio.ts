/**
 * Build de portfólio (`npm run build:portfolio`): abre direto na prévia demonstrativa,
 * sem login e sem servidor, com marca neutra. Os dados são fictícios e ficam só na memória
 * do navegador; recarregar a página volta ao estado inicial.
 */
export const PORTFOLIO = import.meta.env.VITE_PORTFOLIO === "1";

/** sessionStorage pode não existir (iframe com sandbox): nunca deixa a tela quebrar. */
export const safeSession = {
  get(key: string): string | null { try { return sessionStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string) { try { sessionStorage.setItem(key, value); } catch { /* sem armazenamento */ } },
  remove(key: string) { try { sessionStorage.removeItem(key); } catch { /* sem armazenamento */ } }
};
