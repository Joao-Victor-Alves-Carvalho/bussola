// Telas comuns aos módulos de registros: lista, novo, ver, editar.
import * as dados from "../dados.js";
import { porId, TIPOS_IDENTIDADE, SITUACOES_PADRAO, AVALIACOES } from "../modulos.js";
import { esc, icone, topo, cabecalhoVoltar, paragrafos, confirmar, aviso, notaHtml, diaLocal, dataExtenso, dataCurta, ehDia, perguntar } from "../ui.js";
import { cartao, buscar, dataDe, quando, maisRecente, perguntaDe, rotuloDe, etiquetas, ligacoesHtml, cortar, caminho } from "../registros.js";
import { formulario, salvarComEscolha } from "../formulario.js";
import { avisoProtecao } from "./cofre.js";

export const recarregar = () => window.dispatchEvent(new HashChangeEvent("hashchange"));

// ---------- Lista ----------

async function rascunhosHtml(m, registros) {
  const existe = new Set(registros.map((r) => r.id));
  const meus = (await dados.listar("rascunhos")).filter((x) => x.id.startsWith(m.loja + "/"));
  if (!meus.length) return "";
  const itens = meus.map((x) => {
    const [, id, sub] = x.id.split("/");
    const href = existe.has(id) ? `#/${m.id}/${encodeURIComponent(id)}/${sub || "editar"}` : `#/${m.id}/novo/${encodeURIComponent(id)}`;
    const t = Object.values(x.valores).flat().find((v) => typeof v === "string" && v.trim() && !ehDia(v));
    return `<li><a href="${href}">${esc(cortar(t || "Sem texto", 70))}</a> <span class="ren-small ren-muted">${esc(dataCurta(x.em))}</span></li>`;
  }).join("");
  return `<details class="bloco-rascunhos"><summary>Rascunhos não salvos (${meus.length})</summary><ul class="ligacoes">${itens}</ul></details>`;
}

// extra: { filtros: html, aceitar(r, el), agrupar(r), acoes, antes }
export async function telaLista(m, extra = {}) {
  const registros = (await dados.listar(m.loja)).sort(maisRecente);
  const tags = [...new Set(registros.flatMap((r) => r.tags || []))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const html = `${topo({ titulo: esc(m.nome), intro: esc(m.descricao), acoes: `<a class="ren-button ren-button--primary" href="#/${m.id}/novo">${icone("adicionar")} ${esc(m.novo)}</a>${extra.acoes || ""}` })}
    ${await avisoProtecao()}${extra.antes || ""}
    ${await rascunhosHtml(m, await dados.listarTudo(m.loja))}
    ${registros.length ? `<form class="filtros" role="search" autocomplete="off">
      <div class="ren-field"><label class="ren-label" for="f-busca">Buscar</label><input class="ren-input" type="search" id="f-busca" autocomplete="off"></div>
      <details class="mais-filtros"><summary>Filtrar</summary><div class="grade-filtros">
      ${tags.length ? `<div class="ren-field"><label class="ren-label" for="f-tag">Tag</label><select class="ren-input" id="f-tag"><option value="">Todas</option>${tags.map((t) => `<option value="${esc(t)}">#${esc(t)}</option>`).join("")}</select></div>` : ""}
      <div class="ren-field"><label class="ren-label" for="f-de">De</label><input class="ren-input" type="date" id="f-de"></div>
      <div class="ren-field"><label class="ren-label" for="f-ate">Até</label><input class="ren-input" type="date" id="f-ate"></div>
      <div class="ren-field"><label class="ren-label" for="f-ordem">Ordem</label><select class="ren-input" id="f-ordem"><option value="novos">Mais recentes primeiro</option><option value="antigos">Mais antigos primeiro</option></select></div>
      ${extra.filtros || ""}</div></details>
    </form><p class="ren-small ren-muted" id="f-total" role="status"></p><div id="resultado"></div>`
    : `<p class="vazio ren-muted">${esc(m.vazio)}</p>`}`;
  return {
    titulo: m.nome, html,
    depois(el) {
      if (!registros.length) return;
      let limite = 100;
      const q = (id) => el.querySelector("#" + id);
      const mostrar = () => {
        const [tag, de, ate] = [q("f-tag")?.value, q("f-de").value, q("f-ate").value];
        let achados = buscar(registros, q("f-busca").value).filter((r) => (!tag || (r.tags || []).includes(tag))
          && (!de || dataDe(r) >= de) && (!ate || dataDe(r) <= ate) && (!extra.aceitar || extra.aceitar(r, el)));
        if (q("f-ordem").value === "antigos") achados = achados.slice().reverse();
        q("f-total").textContent = achados.length === registros.length ? `${registros.length} ${registros.length === 1 ? "registro" : "registros"}` : `${achados.length} de ${registros.length} registros`;
        const grupos = new Map();
        for (const r of achados.slice(0, limite)) {
          const g = (extra.agrupar || ((x) => dataExtenso(dataDe(x), "mes")))(r);
          grupos.set(g, [...(grupos.get(g) || []), r]);
        }
        const nomes = [...grupos.keys()];
        if (extra.ordemGrupos) nomes.sort((a, b) => extra.ordemGrupos.indexOf(a) - extra.ordemGrupos.indexOf(b));
        q("resultado").innerHTML = (nomes.map((g) => `<section class="grupo"><h2>${esc(g)}</h2><ul class="lista">${grupos.get(g).map((r) => cartao(m.loja, r)).join("")}</ul></section>`).join("")
          || `<p class="vazio ren-muted">Nada encontrado com esses filtros.</p>`)
          + (achados.length > limite ? `<button class="ren-button" type="button" id="f-mais">Mostrar mais</button>` : "");
        q("f-mais")?.addEventListener("click", () => { limite += 100; mostrar(); });
      };
      el.querySelector(".filtros").addEventListener("input", mostrar);
      el.querySelector(".filtros").addEventListener("submit", (ev) => ev.preventDefault());
      mostrar();
    }
  };
}

// ---------- Novo e editar ----------

export async function telaNovo(m, id, iniciais = {}) {
  // O id nasce com o formulário: dois cliques em Salvar não criam dois registros.
  if (!id) { location.replace(`#/${m.id}/novo/${dados.novoId()}`); return null; }
  const f = await formulario({
    campos: m.campos, loja: m.loja, idProprio: id, rascunhoId: `${m.loja}/${id}`, voltarPara: `#/${m.id}`,
    valores: iniciais,
    aoSalvar: (v) => salvarComEscolha(m.loja, { id, criadoEm: new Date().toISOString(), ...v }, { novo: true, rascunho: `${m.loja}/${id}` })
  });
  return { titulo: m.novo, html: cabecalhoVoltar("#/" + m.id, m.nome) + topo({ titulo: esc(m.novo) }) + f.html, depois: f.depois };
}

async function buscarAtivo(m, id) {
  const r = await dados.obter(m.loja, id);
  return r && !r.lixeiraEm ? r : null;
}
const naoEncontrado = (m) => ({ titulo: m.nome, html: `${cabecalhoVoltar("#/" + m.id, m.nome)}${topo({ titulo: "Registro não encontrado", intro: "Ele pode estar na lixeira ou ter sido apagado de vez." })}<p><a href="#/lixeira">Abrir a lixeira</a></p>` });

export async function telaEditar(m, id) {
  const r = await buscarAtivo(m, id);
  if (!r) return naoEncontrado(m);
  const destino = caminho(m.loja, id);
  const f = await formulario({
    campos: m.campos.map((c) => (c.nome === "pergunta" && r.origem ? null : c)).filter(Boolean),
    loja: m.loja, idProprio: id, rascunhoId: `${m.loja}/${id}`, voltarPara: destino, rev: r.rev || 0,
    valores: { ...r, data: dataDe(r) },
    aoSalvar: (v, rev) => salvarComEscolha(m.loja, { ...r, ...v, rev }, { rascunho: `${m.loja}/${id}` })
  });
  return { titulo: m.nome, html: cabecalhoVoltar(destino, "Voltar") + topo({ titulo: "Editar " + esc(m.um) }) + f.html, depois: f.depois };
}

// ---------- Subformulários: rever uma decisão, registrar mudança em identidade ----------

const SUB = {
  rever: {
    modulo: "decisoes", titulo: "Rever decisão", botao: "Guardar esta releitura",
    campos: [
      { nome: "comoFoi", rotulo: "Como as coisas aconteceram", tipo: "texto", obrigatorio: true },
      { nome: "aprendi", rotulo: "O que você percebe agora (opcional)", tipo: "texto" },
      { nome: "avaliacao", rotulo: "Com o que você sabia na época", tipo: "escolha", opcoes: AVALIACOES }
    ],
    valores: () => ({ avaliacao: "incerto" }),
    antes: (r) => `<section class="bloco"><h2>${esc(r.titulo)}</h2><p class="ren-muted">${esc(quando(r))}</p>${campo("Motivos", paragrafos(r.motivos || ""))}${campo("O que você esperava", paragrafos(r.expectativas || ""))}</section>`,
    aplicar: (r, v) => ({ ...r, revisoes: [...(r.revisoes || []), { id: dados.novoId(), em: new Date().toISOString(), ...v }] })
  },
  mudar: {
    modulo: "identidade", titulo: "Registrar mudança", botao: "Guardar mudança",
    campos: [
      { nome: "titulo", rotulo: "Como você descreve isso hoje", tipo: "linha", obrigatorio: true, max: 300 },
      { nome: "nota", rotulo: "Por que isso importa (opcional)", tipo: "texto" },
      { nome: "data", rotulo: "Mudou em", tipo: "data" },
      { nome: "motivo", rotulo: "O que mudou (opcional)", tipo: "texto" }
    ],
    valores: (r) => ({ titulo: r.titulo, nota: r.nota }),
    antes: () => `<p class="ren-muted">A descrição anterior fica guardada no histórico.</p>`,
    aplicar: (r, { motivo, ...v }) => ({
      ...r, ...v,
      historico: [...(r.historico || []), { id: dados.novoId(), titulo: r.titulo, nota: r.nota || "", de: dataDe(r), ate: v.data, motivo }]
    })
  }
};

export async function telaSub(m, id, qual) {
  const s = SUB[qual];
  const r = s && s.modulo === m.id ? await buscarAtivo(m, id) : null;
  if (!r) return naoEncontrado(m);
  const destino = caminho(m.loja, id), rascunhoId = `${m.loja}/${id}/${qual}`;
  const f = await formulario({
    campos: s.campos, loja: m.loja, idProprio: id, rascunhoId, voltarPara: destino, rev: r.rev || 0, valores: s.valores(r), textoBotao: s.botao,
    // Uma releitura só acrescenta: vale sobre a versão atual, mesmo que outra aba tenha mudado o registro.
    aoSalvar: async (v) => salvarComEscolha(m.loja, s.aplicar((await buscarAtivo(m, id)) || r, v), { rascunho: rascunhoId })
  });
  return { titulo: s.titulo, html: cabecalhoVoltar(destino, "Voltar") + topo({ titulo: s.titulo }) + s.antes(r) + f.html, depois: f.depois };
}

// ---------- Ver ----------

const campo = (rotulo, html) => (html ? `<section class="bloco"><h2>${rotulo}</h2>${html}</section>` : "");
const itens = (l) => (l?.length ? `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
const retirar = (lista, id) => `<button class="ren-button ren-button--quiet" type="button" data-retirar="${lista}" data-item="${esc(id)}">Apagar este trecho</button>`;

const CORPO = {
  diario: (r, conteudo) => {
    const licao = r.origem?.licaoId && conteudo?.licoes[r.origem.licaoId];
    return `${perguntaDe(r) && r.titulo ? `<p class="pergunta-vista">${esc(perguntaDe(r))}</p>` : ""}<div class="corpo">${paragrafos(r.texto)}</div>
      ${licao ? `<p class="ren-small ren-muted">Escrito na lição <a href="#/licao/${licao.id}">${esc(licao.titulo)}</a></p>` : ""}`;
  },
  decisoes: (r) => campo("Contexto", paragrafos(r.contexto || "")) + campo("Alternativas consideradas", itens(r.alternativas))
    + campo("Motivos", paragrafos(r.motivos || "")) + campo("O que você esperava", paragrafos(r.expectativas || ""))
    + campo("Releituras", (r.revisoes || []).map((x) => `<article class="trecho"><p class="ren-small ren-muted">${esc(dataCurta(x.em))} · ${esc(AVALIACOES[x.avaliacao] || "")}</p>${paragrafos(x.comoFoi || "")}${x.aprendi ? `<h3>O que você percebeu</h3>${paragrafos(x.aprendi)}` : ""}${retirar("revisoes", x.id)}</article>`).join("")),
  padroes: (r) => `<p><span class="ren-badge ren-badge--accent">${esc(SITUACOES_PADRAO[r.situacao] || SITUACOES_PADRAO.observando)}</span></p>
    <section class="bloco fatos"><h2>Fatos</h2><p class="ren-small ren-muted">O que você observou.</p>${itens(r.fatos)}</section>
    ${(r.hipoteses || []).length ? `<section class="bloco hipoteses"><h2>Hipóteses</h2><p class="ren-small ren-muted">Possibilidades levantadas por você. Não são conclusões.</p>${itens(r.hipoteses)}</section>` : ""}`,
  identidade: (r) => `<p><span class="ren-badge ren-badge--accent">${esc(TIPOS_IDENTIDADE[r.tipo] || "")}</span></p>${campo("Por que isso importa", paragrafos(r.nota || ""))}
    ${campo("Como era antes", (r.historico || []).slice().reverse().map((x) => `<article class="trecho"><p class="ren-small ren-muted">${esc(dataExtenso(x.de))} a ${esc(dataExtenso(x.ate))}</p><p><strong>${esc(x.titulo)}</strong></p>${paragrafos(x.nota || "")}${x.motivo ? `<h3>O que mudou</h3>${paragrafos(x.motivo)}` : ""}${retirar("historico", x.id)}</article>`).join(""))}`,
  linha: (r) => `<div class="corpo">${paragrafos(r.texto || "")}</div>`,
  revisoes: (r) => campo("O que você percebeu", paragrafos(r.texto || ""))
};

export async function telaVer(m, id, { conteudo, extra = "" } = {}) {
  const r = await buscarAtivo(m, id);
  if (!r) return naoEncontrado(m);
  const aqui = `#/${m.id}/${encodeURIComponent(id)}`;
  const sub = m.id === "decisoes" ? `<a class="ren-button ren-button--primary" href="${aqui}/rever">Rever esta decisão</a>`
    : m.id === "identidade" ? `<a class="ren-button ren-button--primary" href="${aqui}/mudar">Registrar mudança</a>` : "";
  const html = `${cabecalhoVoltar("#/" + m.id, m.nome)}
    <article class="registro"><header class="topo-tela"><p class="ren-small ren-muted">${m.id === "identidade" ? "Desde " : ""}${esc(quando(r))}</p><h1>${esc(rotuloDe(r))}</h1>${etiquetas(r)}</header>
    ${r.conflitoDe ? notaHtml("warning", "Outra versão de um registro", "<p>Foi guardada à parte para nada se perder. Compare com a original e mande para a lixeira a que não quiser.</p>") : ""}
    ${CORPO[m.id](r, conteudo)}${extra}${await ligacoesHtml(m.loja, r)}</article>
    <div class="ren-actions acoes-registro">${sub}<a class="ren-button" href="${aqui}/editar">${icone("editar")} Editar</a>
      <button class="ren-button ren-button--danger" type="button" data-lixeira>${icone("excluir")} Mover para a lixeira</button></div>`;
  return {
    titulo: m.nome, html,
    depois(el) {
      el.querySelector("[data-lixeira]").addEventListener("click", async () => {
        try {
          await dados.paraLixeira(m.loja, r);
          aviso("Movido para a lixeira. Dá para restaurar.");
          if (location.hash === aqui) location.hash = "#/" + m.id; // se a pessoa já saiu daqui, fica onde está
        } catch (e) {
          if (!(e instanceof dados.ErroConflito)) throw e;
          aviso("Este registro mudou em outra aba. Mostrei a versão atual.", "warning");
          recarregar();
        }
      });
      el.querySelectorAll("[data-retirar]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await confirmar("Apagar este trecho?", "<p>Ele não vai para a lixeira: some de vez deste registro.</p>", "Apagar"))) return;
        try {
          await dados.salvar(m.loja, { ...r, [b.dataset.retirar]: r[b.dataset.retirar].filter((x) => x.id !== b.dataset.item) });
        } catch (e) {
          if (!(e instanceof dados.ErroConflito)) throw e;
          aviso("Este registro mudou em outra aba. Nada foi apagado.", "warning");
        }
        recarregar();
      }));
    }
  };
}

// ---------- Particularidades de cada lista ----------

export const LISTAS = {
  decisoes: (m) => telaLista(m, {
    acoes: `<a class="ren-button" href="#/revisoes">Reencontrar decisões antigas</a>`,
    filtros: `<div class="ren-field"><label class="ren-label" for="f-rev">Releitura</label><select class="ren-input" id="f-rev"><option value="">Todas</option><option value="sem">Ainda não revistas</option><option value="com">Já revistas</option></select></div>`,
    aceitar: (r, el) => { const v = el.querySelector("#f-rev").value; return !v || (v === "com") === !!(r.revisoes || []).length; }
  }),
  identidade: (m) => telaLista(m, { agrupar: (r) => TIPOS_IDENTIDADE[r.tipo] || "Outros", ordemGrupos: [...Object.values(TIPOS_IDENTIDADE), "Outros"],
    antes: `<p class="ren-small ren-muted">Tudo aqui é escrito por você. O aplicativo não classifica a sua personalidade.</p>` }),
  padroes: (m) => telaLista(m, { agrupar: (r) => SITUACOES_PADRAO[r.situacao] || SITUACOES_PADRAO.observando, ordemGrupos: Object.values(SITUACOES_PADRAO) })
};
export const modulo = porId;
