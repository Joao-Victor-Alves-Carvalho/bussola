// Biblioteca de autoconhecimento: índice, trilhas, uma trilha e a lição.
import { markdownParaHtml, inline } from "../markdown.js";
import { NIVEIS_EVIDENCIA } from "../conteudo.js";
import * as dados from "../dados.js";
import { esc, icone, aviso, dataCurta, cabecalhoVoltar, topo, paragrafos, notaHtml } from "../ui.js";
import { acompanhar, guardarRascunhoAgora } from "../formulario.js";
import { visiveis } from "../modulos.js";

async function progressoPorLicao() {
  const mapa = {};
  for (const p of await dados.listar("progresso")) mapa[p.licaoId] = p;
  return mapa;
}

function barra(feitas, total) {
  return `<progress class="barra" max="${total}" value="${feitas}" aria-label="${feitas} de ${total} lições concluídas"></progress>`;
}

export async function telaBiblioteca({ conteudo }) {
  const prog = await progressoPorLicao();
  const todas = conteudo.trilhas.flatMap((t) => t.licoes);
  const feitas = todas.filter((id) => prog[id]?.concluidaEm).length;
  const item = (href, ic, nome, texto) => `<a class="ren-card ren-card--link cartao-modulo" href="${href}">${icone(ic)}<h3>${nome}</h3><p class="ren-small ren-muted">${texto}</p></a>`;
  return {
    titulo: "Biblioteca",
    html: `${topo({ titulo: "Biblioteca", intro: "Conteúdo educativo sobre autoconhecimento, com o nível de evidência de cada ideia." })}
      <div class="ren-grid">${item("#/aprender", "lista", "Trilhas", `Lições de 5 a 10 minutos. ${feitas} de ${todas.length} concluídas.`)}
      ${item("#/praticar", "confirmar", "Práticas", "Os exercícios sugeridos nas lições.")}
      ${item("#/descobrir", "mapa", "Conceitos", "Ideias da psicologia que têm nome.")}</div>
      <p class="lembrete">Conteúdo educativo, nunca um diagnóstico. Veja também <a href="#/ajuda">Quando buscar ajuda</a>.</p>`
  };
}

export async function telaTrilhas({ conteudo }) {
  const prog = await progressoPorLicao();
  const cartoes = conteudo.trilhas.map((t) => {
    if (t.status !== "disponivel") {
      return `<div class="ren-card trilha">
        <p class="sobretitulo">Trilha ${t.ordem} · em breve</p>
        <h2>${esc(t.titulo)}</h2>
        <p>${inline(t.descricao)}</p>
      </div>`;
    }
    const feitas = t.licoes.filter((id) => prog[id]?.concluidaEm).length;
    return `<a class="ren-card ren-card--link trilha" href="#/aprender/${t.id}">
      <p class="sobretitulo">Trilha ${t.ordem} · ${t.licoes.length} lições</p>
      <h2>${esc(t.titulo)}</h2>
      <p>${inline(t.descricao)}</p>
      ${barra(feitas, t.licoes.length)}
      <p class="ren-small ren-muted">${feitas} de ${t.licoes.length} concluídas</p>
    </a>`;
  }).join("");
  return {
    titulo: "Trilhas",
    html: `${cabecalhoVoltar("#/biblioteca", "Biblioteca")}<header class="topo-tela"><h1>Trilhas</h1>
      <p class="intro">Lições curtas, de 5 a 10 minutos, organizadas em trilhas. Leia no seu ritmo.</p></header>
      <div class="lista">${cartoes}</div>`
  };
}

export async function telaTrilha({ params: [id], conteudo }) {
  const t = conteudo.trilhas.find((x) => x.id === id);
  if (!t) throw new Error("Trilha não encontrada.");
  const prog = await progressoPorLicao();
  const itens = t.licoes.map((lid) => {
    const l = conteudo.licoes[lid];
    const feita = !!prog[lid]?.concluidaEm;
    return `<li><a class="item-licao${feita ? " feita" : ""}" href="#/licao/${l.id}">
      <span class="numero">${feita ? icone("confirmar") : l.ordem}</span>
      <span class="texto"><strong>${esc(l.titulo)}</strong><span class="ren-small ren-muted">~${l.duracaoMin} min de leitura${feita ? " · concluída" : ""}</span></span>
      ${icone("avancar")}
    </a></li>`;
  }).join("");
  const planejadas = t.planejadas.length
    ? `<h2 class="secao">Em breve</h2><ul class="lista-simples">${t.planejadas.map((p) => `<li>${inline(p)}</li>`).join("")}</ul>`
    : "";
  const feitas = t.licoes.filter((lid) => prog[lid]?.concluidaEm).length;
  return {
    titulo: t.titulo,
    html: `${cabecalhoVoltar("#/aprender", "Trilhas")}
      <header class="topo-tela"><p class="sobretitulo">Trilha ${t.ordem}</p><h1>${esc(t.titulo)}</h1>
      <p class="intro">${inline(t.descricao)}</p>
      ${t.licoes.length ? barra(feitas, t.licoes.length) : ""}</header>
      <ol class="licoes">${itens}</ol>${planejadas}`
  };
}

export async function telaLicao({ params: [id], conteudo }) {
  const l = conteudo.licoes[id];
  if (!l) throw new Error("Lição não encontrada.");
  const t = conteudo.trilhas.find((x) => x.id === l.trilha);
  const idx = t.licoes.indexOf(l.id);
  const proxima = conteudo.licoes[t.licoes[idx + 1]];
  await dados.registrarAbertura(l);
  const prog = await dados.obter("progresso", l.id);
  const cofre = await dados.estadoCofre();
  const podeEscrever = cofre.aberto && !cofre.precisaCriar;
  const reflexoes = cofre.aberto ? await dados.reflexoesDaLicao(l.id) : [];
  const rascunhoId = `licao/${l.id}`;
  const rascunho = podeEscrever ? (await dados.obter("rascunhos", rascunhoId))?.valores.respostas || [] : [];
  const diarioVisivel = (await visiveis()).some((m) => m.id === "diario");
  const ev = NIVEIS_EVIDENCIA[l.evidencia];

  const perguntas = l.perguntas.map((p, i) => {
    const anteriores = reflexoes.filter((r) => r.origem.pergunta === p);
    return `<div class="pergunta" data-i="${i}">
      <p class="enunciado">${inline(p)}</p>
      <div class="respostas">${anteriores.map(respostaHtml).join("")}</div>
      ${podeEscrever ? `<details class="responder" ${rascunho[i] ? "open" : ""}><summary>Escrever uma resposta</summary>
        <label class="ren-visually-hidden" for="r${i}">Sua resposta</label>
        <textarea class="ren-input" id="r${i}" rows="4" autocomplete="off" placeholder="Escreva com calma. Fica só neste aparelho.">${esc(rascunho[i] || "")}</textarea>
        <button class="ren-button ren-button--primary" type="button" data-salvar="${i}">Salvar no diário</button>
      </details>` : ""}
    </div>`;
  }).join("");

  const html = `${cabecalhoVoltar("#/aprender/" + t.id, t.titulo)}
    <article class="licao">
      <header class="topo-tela">
        <p class="sobretitulo">Trilha ${t.ordem} · Lição ${l.ordem} de ${t.licoes.length}</p>
        <h1>${esc(l.titulo)}</h1>
        <p class="meta"><span>~${l.duracaoMin} min de leitura</span>
          <button type="button" class="ren-button ren-button--quiet selo" data-evidencia aria-expanded="false">Evidência: ${ev.nome}</button></p>
        <p class="explica-evidencia" hidden>${ev.explicacao}</p>
      </header>
      <div class="corpo">${markdownParaHtml(l.texto)}</div>

      <section class="bloco sinais">
        <h2>Você pode se identificar se…</h2>
        <ul>${l.sinais.map((s) => `<li>${inline(s)}</li>`).join("")}</ul>
      </section>

      <section class="bloco refletir">
        <h2>Para refletir</h2>
        ${cofre.precisaCriar ? notaHtml("warning", "Crie uma senha para responder", "<p>Este endereço é dividido com outros aplicativos. A senha protege o que você escreve.</p>", `<a class="ren-button" href="#/cofre">Criar senha</a>`) : !cofre.aberto ? notaHtml("", "Registros trancados", "<p>Destranque para ver e escrever respostas.</p>", `<a class="ren-button" href="#/">Destrancar</a>`) : ""}
        ${perguntas}${diarioVisivel ? "" : `<p class="ren-small ren-muted">As respostas ficam guardadas no Diário, que está oculto.</p>`}
      </section>

      <section class="bloco pratica">
        <h2>Prática sugerida</h2>
        ${markdownParaHtml(l.pratica)}
      </section>

      <section class="bloco referencias">
        <h2>Para saber mais</h2>
        <ul>${l.referencias.map((r) => `<li>${inline(r)}</li>`).join("")}</ul>
      </section>

      <p class="lembrete">Conteúdo educativo, não um diagnóstico. Se algo estiver pesando demais, veja <a href="#/ajuda">Quando buscar ajuda</a>.</p>

      <div class="acoes-licao">
        <button type="button" class="ren-button ${prog?.concluidaEm ? "" : "ren-button--primary"}" data-concluir>${prog?.concluidaEm ? icone("confirmar") + " Concluída" : "Marcar como concluída"}</button>
        ${proxima ? `<a class="ren-button" href="#/licao/${proxima.id}">Próxima: ${esc(proxima.titulo)} ${icone("avancar")}</a>` : `<a class="ren-button" href="#/aprender/${t.id}">Voltar à trilha</a>`}
      </div>
    </article>`;

  return {
    titulo: l.titulo,
    html,
    depois(el) {
      const selo = el.querySelector("[data-evidencia]");
      const explica = el.querySelector(".explica-evidencia");
      selo.addEventListener("click", () => {
        explica.hidden = !explica.hidden;
        selo.setAttribute("aria-expanded", String(!explica.hidden));
      });

      const concluir = el.querySelector("[data-concluir]");
      let concluida = !!prog?.concluidaEm;
      concluir.addEventListener("click", async () => {
        concluida = !concluida;
        await dados.marcarConcluida(l, concluida);
        concluir.innerHTML = concluida ? icone("confirmar") + " Concluída" : "Marcar como concluída";
        concluir.classList.toggle("ren-button--primary", !concluida);
        aviso(concluida ? "Lição concluída." : "Marcada como não concluída.");
      });

      const caixas = l.perguntas.map((_, i) => el.querySelector(`#r${i}`));
      const mexeu = podeEscrever ? acompanhar(rascunhoId, () => ({ respostas: caixas.map((c) => c.value) })) : null;
      caixas.forEach((c) => c?.addEventListener("input", mexeu));

      el.querySelectorAll("[data-salvar]").forEach((botao) => {
        botao.addEventListener("click", async () => {
          const i = Number(botao.dataset.salvar);
          const caixa = el.querySelector(`#r${i}`);
          const texto = caixa.value.trim();
          if (!texto) { caixa.focus(); return; }
          if (botao.getAttribute("aria-busy") === "true") return;
          botao.setAttribute("aria-busy", "true");
          try {
            const reg = await dados.salvarReflexao(l, l.perguntas[i], texto);
            el.querySelector(`.pergunta[data-i="${i}"] .respostas`).insertAdjacentHTML("beforeend", respostaHtml(reg));
            caixa.value = "";
            mexeu();
            await guardarRascunhoAgora();
          } catch (e) { aviso(e.message, "danger"); return; } finally { botao.removeAttribute("aria-busy"); }
          botao.closest("details").open = false;
          aviso("Salvo no diário.");
        });
      });
    }
  };
}

function respostaHtml(r) {
  return `<div class="resposta"><p class="ren-small ren-muted">${dataCurta(r.criadoEm)}</p>${paragrafos(r.texto)}</div>`;
}
