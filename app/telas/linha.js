// Linha do tempo: acontecimentos por ano, com decisões junto se a pessoa quiser.
import * as dados from "../dados.js";
import { visiveis, porId } from "../modulos.js";
import { icone, topo, esc } from "../ui.js";
import { cartao, dataDe, maisRecente } from "../registros.js";
import { avisoProtecao } from "./cofre.js";

export async function telaLinha() {
  const m = porId("linha");
  const comDecisoes = (await visiveis()).some((x) => x.id === "decisoes");
  const fatos = (await dados.listar("acontecimentos")).map((r) => ({ loja: "acontecimentos", r }));
  const decisoes = comDecisoes ? (await dados.listar("decisoes")).map((r) => ({ loja: "decisoes", r })) : [];
  return {
    titulo: m.nome,
    html: `${topo({ titulo: m.nome, intro: esc(m.descricao), acoes: `<a class="ren-button ren-button--primary" href="#/linha/novo">${icone("adicionar")} ${m.novo}</a>` })}
      ${await avisoProtecao()}
      ${decisoes.length ? `<label class="ren-choice"><input type="checkbox" role="switch" id="com-decisoes"> Mostrar decisões também</label>` : ""}
      <div id="linha"></div>`,
    depois(el) {
      const mostrar = () => {
        const juntos = [...fatos, ...(el.querySelector("#com-decisoes")?.checked ? decisoes : [])].sort((a, b) => maisRecente(a.r, b.r));
        const anos = new Map();
        for (const x of juntos) { const a = dataDe(x.r).slice(0, 4); anos.set(a, [...(anos.get(a) || []), x]); }
        el.querySelector("#linha").innerHTML = [...anos].map(([ano, l]) => `<section class="grupo"><h2>${ano}</h2><ul class="lista linha-do-tempo">${l.map((x) => cartao(x.loja, x.r, { mostrarTipo: x.loja === "decisoes" })).join("")}</ul></section>`).join("")
          || `<p class="vazio ren-muted">${esc(m.vazio)}</p>`;
      };
      el.querySelector("#com-decisoes")?.addEventListener("change", mostrar);
      mostrar();
    }
  };
}
