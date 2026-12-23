import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react(), {
    name: "portfolio-html",
    transformIndexHtml: (html: string) => mode !== "portfolio" ? html : html
      .replace(/<title>.*<\/title>/, `<title>Gerenciador de projetos · demo</title>
    <meta name="claude:search" content="Protótipo navegável de um gerenciador de projetos e tarefas para equipes pequenas, com dados fictícios. Mostra quadro kanban, lista, calendário, carga de trabalho, sprints, metas, subtarefas, dependências, campos personalizados, lixeira e a conexão com o Claude. Parecido com Asana, Trello ou ClickUp, em português.">`)
      .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="Demonstração com dados fictícios de um gerenciador de projetos e tarefas.">`)
    ,
    // Portfólio: chaves de armazenamento sem o prefixo do cliente.
    renderChunk: (code: string) => mode !== "portfolio" ? null : code.replace(/(["'`])valor\./g, "$1demo.")
  }],
  // Portfólio: caminhos relativos, para funcionar hospedado em qualquer pasta.
  base: mode === "portfolio" ? "./" : "/",
  publicDir: mode === "portfolio" ? false : "public",
  build: { outDir: mode === "portfolio" ? "dist-portfolio" : "dist" }
}));