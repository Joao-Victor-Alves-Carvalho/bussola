// Biblioteca: conceitos. Os textos ainda serão escritos.
import { icone, cabecalhoVoltar } from "../ui.js";

const CATALOGO_PREVISTO = [
  "Ruminação", "Ressaca social", "Janela de tolerância", "Perfeccionismo", "Síndrome do impostor",
  "People pleasing", "Evitação experiencial", "Procrastinação emocional", "Efeito holofote", "Desamparo aprendido"
];

export async function telaDescobrir() {
  return {
    titulo: "Conceitos",
    html: `${cabecalhoVoltar("#/biblioteca", "Biblioteca")}<header class="topo-tela"><h1>Conceitos</h1>
        <p class="intro">Fenômenos e conceitos da psicologia que você talvez nem saiba que têm nome, e em que talvez se reconheça.</p></header>
      <div class="ren-card em-breve">${icone("informacao")}
        <div><strong>Em preparação</strong>
        <p class="ren-small ren-muted">Cada conceito com um resumo curto, "você pode se identificar se…", nível de evidência.</p></div></div>
      <h2 class="secao">Primeiros conceitos da biblioteca</h2>
      <ul class="etiquetas">${CATALOGO_PREVISTO.map((c) => `<li>${c}</li>`).join("")}</ul>`
  };
}
