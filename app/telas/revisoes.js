// Revisões pessoais: comparar dois períodos e reencontrar decisões antigas.
// Mostra o que foi escrito, sem nota, meta ou avaliação. Nada aqui avisa ou cobra.
import * as dados from "../dados.js";
import { porId, visiveis } from "../modulos.js";
import { esc, icone, topo, diaLocal, ehDia, dataExtenso, aviso } from "../ui.js";
import { todos, cartao, dataDe, maisRecente, rotuloDe, caminho, cortar } from "../registros.js";
import { avisoProtecao } from "./cofre.js";
import { telaNovo, telaVer } from "./modulo.js";

const mover = (dia, meses) => {
  const [a, m, d] = dia.split("-").map(Number);
  const ultimo = new Date(a, m - 1 + meses + 1, 0).getDate();
  return diaLocal(new Date(a, m - 1 + meses, Math.min(d, ultimo)));
};
const vespera = (dia) => { const d = new Date(dia + "T12:00:00"); d.setDate(d.getDate() - 1); return diaLocal(d); };
const valido = (p) => p && ehDia(p.de) && ehDia(p.ate) && p.de <= p.ate;
const nomePeriodo = (p) => `${dataExtenso(p.de)} a ${dataExtenso(p.ate)}`;

export async function comparacaoHtml(a, b) {
  const mods = (await visiveis()).filter((m) => m.loja && m.id !== "revisoes");
  const tudo = await todos();
  const coluna = (p) => {
    const dentro = tudo.filter((x) => x.loja !== "revisoes" && dataDe(x.r) >= p.de && dataDe(x.r) <= p.ate).sort((x, y) => maisRecente(x.r, y.r));
    const tags = new Map();
    for (const x of dentro) for (const t of x.r.tags || []) tags.set(t, (tags.get(t) || 0) + 1);
    const usadas = [...tags].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 8);
    return `<section class="ren-card periodo-coluna"><h3>${esc(nomePeriodo(p))}</h3>
      ${usadas.length ? `<p class="ren-small">Tags usadas: ${usadas.map(([t, n]) => `#${esc(t)} (${n})`).join(", ")}</p>` : ""}
      ${mods.map((m) => {
        const l = dentro.filter((x) => x.loja === m.loja);
        return `<details ${l.length && l.length <= 5 ? "open" : ""}><summary>${esc(m.nome)}: ${l.length}</summary>${l.length ? `<ul class="ligacoes">${l.slice(0, 60).map((x) => `<li><a href="${caminho(x.loja, x.r.id)}">${esc(cortar(rotuloDe(x.r), 90))}</a> <span class="ren-small ren-muted">${esc(dataExtenso(dataDe(x.r)))}</span></li>`).join("")}</ul>${l.length > 60 ? `<p class="ren-small ren-muted">e mais ${l.length - 60}, no módulo.</p>` : ""}` : ""}</details>`;
      }).join("")}</section>`;
  };
  return `<div class="colunas">${coluna(a)}${coluna(b)}</div>`;
}

export async function telaRevisoes() {
  const m = porId("revisoes");
  const hoje = diaLocal();
  const de = mover(hoje, -1);
  const guardadas = (await dados.listar("revisoes")).sort(maisRecente);
  const temDecisoes = (await visiveis()).some((x) => x.id === "decisoes");
  const decisoes = temDecisoes ? (await dados.listar("decisoes")).sort((a, b) => maisRecente(b, a)) : [];
  const campo = (id, rotulo, v) => `<label>${rotulo} <input class="ren-input" type="date" id="${id}" value="${v}"></label>`;
  return {
    titulo: m.nome,
    html: `${topo({ titulo: m.nome, intro: esc(m.descricao) })}${await avisoProtecao()}
      <section class="bloco"><h2>Comparar períodos</h2>
        <form id="comparar" class="ren-form" autocomplete="off">
          <div class="ren-field"><label class="ren-label" for="atalho">Atalho</label><select class="ren-input" id="atalho">
            <option value="1">Último mês e o anterior</option><option value="3">Últimos três meses e os anteriores</option><option value="12">Último ano e o anterior</option><option value="ano">Último mês e o mesmo mês do ano passado</option></select></div>
          <div class="colunas"><fieldset class="ren-field periodo"><legend class="ren-label">Primeiro período</legend>${campo("a-de", "De", mover(de, -1))}${campo("a-ate", "até", vespera(de))}</fieldset>
          <fieldset class="ren-field periodo"><legend class="ren-label">Segundo período</legend>${campo("b-de", "De", de)}${campo("b-ate", "até", hoje)}</fieldset></div>
          <div class="ren-actions"><button class="ren-button ren-button--primary" type="submit">Comparar</button><button class="ren-button" type="button" id="guardar">Escrever sobre estes períodos</button></div>
        </form><div id="comparacao"></div></section>
      ${temDecisoes ? `<section class="bloco"><h2>Decisões antigas</h2>
        ${decisoes.length ? `<div class="ren-field curto"><label class="ren-label" for="idade">Tomadas há mais de</label><select class="ren-input" id="idade"><option value="1">1 mês</option><option value="6">6 meses</option><option value="12">1 ano</option><option value="0">Mostrar todas</option></select></div><div id="antigas"></div>` : `<p class="ren-muted">Nenhuma decisão registrada ainda.</p>`}</section>` : ""}
      <section class="bloco"><h2>Revisões guardadas</h2>${guardadas.length ? `<ul class="lista">${guardadas.map((r) => cartao("revisoes", r)).join("")}</ul>` : `<p class="ren-muted">${esc(m.vazio)}</p>`}</section>`,
    depois(el) {
      const q = (id) => el.querySelector("#" + id);
      const ler = () => ({ a: { de: q("a-de").value, ate: q("a-ate").value }, b: { de: q("b-de").value, ate: q("b-ate").value } });
      q("atalho").addEventListener("change", (ev) => {
        const v = ev.target.value, n = v === "ano" ? 1 : Number(v), ini = mover(hoje, -n);
        q("b-de").value = ini; q("b-ate").value = hoje;
        q("a-de").value = v === "ano" ? mover(ini, -12) : mover(ini, -n);
        q("a-ate").value = v === "ano" ? mover(hoje, -12) : vespera(ini);
      });
      const conferir = () => {
        const p = ler();
        if (valido(p.a) && valido(p.b)) return p;
        aviso("Confira as datas: o início precisa vir antes do fim.", "warning");
        return null;
      };
      q("comparar").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const p = conferir();
        if (p) q("comparacao").innerHTML = await comparacaoHtml(p.a, p.b);
      });
      q("guardar").addEventListener("click", () => {
        const p = conferir();
        if (p) { iniciais = p; location.hash = "#/revisoes/novo"; }
      });
      const antigas = () => {
        const n = Number(q("idade").value), corte = mover(hoje, -n);
        const l = decisoes.filter((r) => !n || dataDe(r) <= corte);
        q("antigas").innerHTML = l.length ? `<ul class="lista">${l.slice(0, 50).map((r) => cartao("decisoes", r)).join("")}</ul>` : `<p class="ren-muted">Nenhuma decisão tão antiga.</p>`;
      };
      if (q("idade")) { q("idade").addEventListener("change", antigas); antigas(); }
    }
  };
}

// Períodos escolhidos na tela anterior. Não vão no endereço.
let iniciais = null;
export function telaNovaRevisao(id) {
  const v = iniciais || {};
  if (id) iniciais = null;
  return telaNovo(porId("revisoes"), id, v);
}
export async function telaVerRevisao(id, ctx) {
  const r = await dados.obter("revisoes", id);
  const extra = r && valido(r.a) && valido(r.b) ? `<section class="bloco"><h2>Os dois períodos, como estão hoje</h2>${await comparacaoHtml(r.a, r.b)}</section>` : "";
  return telaVer(porId("revisoes"), id, { ...ctx, extra });
}
