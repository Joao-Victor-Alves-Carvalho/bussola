// Biblioteca: práticas. Exercícios em áudio e apostas pequenas chegam na fase 4;
// por enquanto, reúne as práticas sugeridas nas lições.
import { markdownParaHtml } from "../markdown.js";
import { esc, icone, cabecalhoVoltar } from "../ui.js";

export async function telaPraticar({ conteudo }) {
  const praticas = conteudo.trilhas.flatMap((t) => t.licoes.map((id) => conteudo.licoes[id]))
    .map((l) => `<article class="ren-card">
      ${markdownParaHtml(l.pratica)}
      <p class="ren-small ren-muted">Da lição <a href="#/licao/${l.id}">${esc(l.titulo)}</a></p>
    </article>`).join("");

  return {
    titulo: "Práticas",
    html: `${cabecalhoVoltar("#/biblioteca", "Biblioteca")}<header class="topo-tela"><h1>Práticas</h1>
        <p class="intro">Entender é o começo. Mudar acontece em passos pequenos, repetidos.</p></header>
      <div class="ren-card em-breve">${icone("informacao")}
        <div><strong>Em preparação</strong>
        <p class="ren-small ren-muted">Exercícios guiados em áudio (descompressão, respiração, reflexão, autocompaixão), apostas pequenas com reflexão depois e hábitos ligados às lições.</p></div></div>
      <h2 class="secao">Práticas das lições</h2>
      <div class="lista">${praticas}</div>`
  };
}
