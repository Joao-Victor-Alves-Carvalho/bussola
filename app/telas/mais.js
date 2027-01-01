// Mais: módulos fora da barra, busca geral, lixeira e ajustes.
import * as dados from "../dados.js";
import { MODULOS, visiveis, porLoja, ocultos } from "../modulos.js";
import { esc, icone, topo, cabecalhoVoltar, confirmar, aviso, dataCurta } from "../ui.js";
import { todos, buscar, cartao, maisRecente, rotuloDe, cortar } from "../registros.js";

const linha = (href, ic, titulo, texto) => `<li><a class="ren-card ren-card--link linha-menu" href="${href}">${icone(ic)}<span><strong>${esc(titulo)}</strong><span class="ren-small ren-muted">${esc(texto)}</span></span></a></li>`;

export async function telaMais() {
  return {
    titulo: "Mais",
    html: `${topo({ titulo: "Mais" })}
      <section><h2>Módulos</h2><ul class="lista">${(await visiveis()).map((m) => linha("#/" + m.id, m.icone, m.nome, m.descricao)).join("")}</ul></section>
      <section><h2>Aplicativo</h2><ul class="lista">
      ${linha("#/buscar", "buscar", "Buscar em tudo", "Procura em todos os módulos visíveis, só neste aparelho.")}
      ${linha("#/lixeira", "excluir", "Lixeira", "Restaurar registros ou apagar de vez.")}
      ${linha("#/ajustes", "ajustes", "Ajustes e backup", "Módulos, senha, backup e exclusão de dados.")}
      ${linha("#/ajuda", "informacao", "Quando buscar ajuda", "Telefones e caminhos de apoio.")}</ul></section>`
  };
}

export async function telaBuscar() {
  const tudo = (await todos()).sort((a, b) => maisRecente(a.r, b.r));
  const escondidos = (await ocultos()).size;
  return {
    titulo: "Buscar",
    html: `${cabecalhoVoltar("#/mais", "Mais")}${topo({ titulo: "Buscar em tudo" })}
      <form role="search" autocomplete="off"><div class="ren-field"><label class="ren-label" for="busca-geral">Palavras ou tags</label><input class="ren-input" type="search" id="busca-geral" autocomplete="off"></div></form>
      ${escondidos ? `<p class="ren-small ren-muted">Módulos ocultos não entram na busca.</p>` : ""}<p class="ren-small ren-muted" id="total" role="status"></p><ul class="lista" id="achados"></ul>`,
    depois(el) {
      const campo = el.querySelector("#busca-geral");
      el.querySelector("form").addEventListener("submit", (ev) => ev.preventDefault());
      campo.addEventListener("input", () => {
        const termo = campo.value.trim();
        const bons = new Set(termo ? buscar(tudo.map((x) => x.r), termo) : []);
        const l = tudo.filter((x) => bons.has(x.r));
        el.querySelector("#total").textContent = termo ? `${l.length} ${l.length === 1 ? "encontrado" : "encontrados"}${l.length > 100 ? ", mostrando 100" : ""}` : "";
        el.querySelector("#achados").innerHTML = l.slice(0, 100).map((x) => cartao(x.loja, x.r, { mostrarTipo: true })).join("");
      });
      campo.focus({ preventScroll: true });
    }
  };
}

// Inclui registros de módulos ocultos: a lixeira é sobre dados, não sobre telas.
export async function telaLixeira() {
  const itens = (await Promise.all(MODULOS.filter((m) => m.loja).map(async (m) =>
    (await dados.listarTudo(m.loja)).filter((r) => r.lixeiraEm || r.ilegivel).map((r) => ({ nome: m.loja, chave: r.id, r }))))).flat()
    .sort((a, b) => (b.r.lixeiraEm || "").localeCompare(a.r.lixeiraEm || ""));
  return {
    titulo: "Lixeira",
    html: `${cabecalhoVoltar("#/mais", "Mais")}${topo({ titulo: "Lixeira", intro: "Nada sai daqui sozinho. Apagar de vez é com você." })}
      ${itens.length ? `<ul class="lista">${itens.map((x, i) => `<li class="ren-card"><p class="ren-small ren-muted">${esc(porLoja(x.nome).nome)}${x.r.lixeiraEm ? " · na lixeira desde " + esc(dataCurta(x.r.lixeiraEm)) : ""}</p>
        <p><strong>${x.r.ilegivel ? "Registro danificado, não pôde ser aberto" : esc(cortar(rotuloDe(x.r), 120))}</strong></p>
        <div class="ren-actions">${x.r.ilegivel ? "" : `<button class="ren-button" type="button" data-restaurar="${i}">Restaurar</button>`}<button class="ren-button ren-button--danger" type="button" data-apagar="${i}">Apagar de vez</button></div></li>`).join("")}</ul>
        <div class="ren-actions"><button class="ren-button ren-button--danger" type="button" data-esvaziar>Apagar de vez tudo o que está na lixeira</button></div>` : `<p class="vazio ren-muted">A lixeira está vazia.</p>`}`,
    depois(el) {
      const voltar = () => window.dispatchEvent(new HashChangeEvent("hashchange"));
      const AVISO = "<p>Não dá para desfazer. Arquivos de backup que você já exportou continuam com uma cópia.</p>";
      el.addEventListener("click", async (ev) => {
        const b = ev.target.closest("button");
        if (!b) return;
        try {
          if (b.dataset.restaurar) { const x = itens[b.dataset.restaurar]; await dados.restaurar(x.nome, x.r); aviso("Restaurado."); }
          else if (b.dataset.apagar) { const x = itens[b.dataset.apagar]; if (await confirmar("Apagar de vez?", AVISO, "Apagar de vez")) { await dados.apagarDeVez([x]); aviso("Apagado de vez."); } }
          else if ("esvaziar" in b.dataset && (await confirmar(`Apagar de vez ${itens.length} ${itens.length === 1 ? "registro" : "registros"}?`, AVISO, "Apagar de vez"))) { await dados.apagarDeVez(itens); aviso("Lixeira esvaziada."); }
        } catch (e) { aviso(e.message, "danger"); }
        voltar();
      });
    }
  };
}
