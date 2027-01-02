// Início: escrever, continuar uma lição e os últimos registros. Sem metas, sequência de dias ou cobrança.
import * as dados from "../dados.js";
import { visiveis } from "../modulos.js";
import { SIMBOLO } from "../icones.js";
import { esc, icone } from "../ui.js";
import { todos, cartao, maisRecente } from "../registros.js";
import { avisoProtecao } from "./cofre.js";

function saudacao() {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}

// Ordem das tentativas: continuar a lição aberta, senão a primeira ainda não concluída.
async function licaoSugerida(conteudo) {
  const progresso = await dados.listar("progresso");
  const aberta = progresso.filter((p) => !p.concluidaEm && p.abertaEm && conteudo.licoes[p.licaoId]).sort((a, b) => b.abertaEm.localeCompare(a.abertaEm))[0];
  if (aberta) return { licao: conteudo.licoes[aberta.licaoId], rotulo: "Continuar de onde parou" };
  const feitas = new Set(progresso.filter((p) => p.concluidaEm).map((p) => p.licaoId));
  const id = conteudo.trilhas.flatMap((t) => t.licoes).find((x) => !feitas.has(x));
  return id ? { licao: conteudo.licoes[id], rotulo: feitas.size ? "Próxima lição" : "Para começar" } : null;
}

export async function telaInicio({ conteudo }) {
  const mods = await visiveis();
  const tem = (id) => mods.some((m) => m.id === id);
  const sugestao = tem("biblioteca") ? await licaoSugerida(conteudo) : null;
  const ultimos = (await todos()).sort((a, b) => maisRecente(a.r, b.r)).slice(0, 4);
  return {
    titulo: "",
    html: `<section class="ren-plate"><svg class="ren-plate__symbol" viewBox="0 0 64 64" aria-hidden="true">${SIMBOLO}</svg>
        <h1 class="ren-title">${saudacao()}.</h1><p>O que você quer guardar?</p>
        ${tem("diario") ? `<div class="ren-actions"><a class="ren-button" href="#/diario/novo">Escrever no diário</a></div>` : ""}</section>
      ${await avisoProtecao()}
      ${ultimos.length ? `<section><h2>Últimos registros</h2><ul class="lista">${ultimos.map((x) => cartao(x.loja, x.r, { mostrarTipo: true })).join("")}</ul></section>` : ""}
      ${sugestao ? `<section><h2>${sugestao.rotulo}</h2><a class="ren-card ren-card--link destaque" href="#/licao/${sugestao.licao.id}"><h3>${esc(sugestao.licao.titulo)}</h3><p class="ren-small ren-muted">~${sugestao.licao.duracaoMin} min de leitura</p></a></section>` : ""}
      <section><h2>Seus espaços</h2><div class="ren-grid grade-modulos">${mods.map((m) => `<a class="ren-card ren-card--link cartao-modulo" href="#/${m.id}">${icone(m.icone)}<h3>${esc(m.nome)}</h3><p class="ren-small ren-muted">${esc(m.descricao)}</p></a>`).join("")}</div></section>
      <p class="lembrete">A Mnemosyne guarda e organiza o que você escreve. Ela não analisa você e não substitui acompanhamento psicológico. Se algo estiver pesando, veja <a href="#/ajuda">Quando buscar ajuda</a>.</p>`
  };
}
