// Utilitários de interface: ícones, avisos, diálogos e datas. O visual vem de renaissance/.
import { escapar as esc } from "./markdown.js";
import { ICONES, SIMBOLO } from "./icones.js";
export { esc };

export function icone(nome, classe = "") {
  return `<svg class="ren-icon ${classe}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] || ""}</svg>`;
}
export function simbolo(classe = "", tam = 32) {
  return `<svg class="ren-symbol ${classe}" viewBox="0 0 64 64" width="${tam}" height="${tam}" aria-hidden="true">${SIMBOLO}</svg>`;
}

export function aviso(texto, tom = "success") {
  window.Renaissance?.toast({ tone: tom, title: texto, duration: tom === "danger" ? 9000 : 3500 });
}

export function notaHtml(tom, titulo, corpo = "", acoes = "") {
  return `<div class="ren-notice ${tom ? "ren-notice--" + tom : ""}"><p class="ren-notice__title">${titulo}</p>${corpo ? `<div>${corpo}</div>` : ""}${acoes ? `<div class="nota-acoes ren-actions">${acoes}</div>` : ""}</div>`;
}

export function cabecalhoVoltar(href, texto) {
  return `<a class="ren-button ren-button--quiet voltar" href="${href}">${icone("voltar")}<span>${esc(texto)}</span></a>`;
}
export function topo({ sobre = "", titulo, intro = "", acoes = "" }) {
  return `<header class="topo-tela">${sobre ? `<p class="sobretitulo">${sobre}</p>` : ""}<h1>${titulo}</h1>
    ${intro ? `<p class="intro ren-muted">${intro}</p>` : ""}${acoes ? `<div class="ren-actions">${acoes}</div>` : ""}</header>`;
}
export const paragrafos = (t) => esc(t).split(/\n{2,}/).filter((p) => p.trim()).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");

// Diálogo. acoes: [{ valor, texto, tom }]. Devolve o valor escolhido, ou null se foi fechado sem escolha.
// `montar(dialogo)` liga eventos; `colher(dialogo)` lê campos antes de fechar e vira { valor, dados }.
export function perguntar({ titulo, corpo = "", acoes, montar, colher }) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "ren-dialog";
    d.setAttribute("aria-labelledby", "dialogo-titulo");
    d.innerHTML = `<div class="ren-dialog__body"><h2 class="ren-heading" id="dialogo-titulo">${titulo}</h2><div class="dialogo-corpo">${corpo}</div>
      <div class="ren-dialog__actions">${acoes.map((a, i) => `<button type="button" class="ren-button ${a.tom ? "ren-button--" + a.tom : ""}" data-i="${i}">${a.texto}</button>`).join("")}</div></div>`;
    document.body.appendChild(d);
    let resposta = null;
    d.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-i]");
      if (!b) return;
      const valor = acoes[Number(b.dataset.i)].valor;
      const dadosLidos = colher && valor ? colher(d) : null;
      if (colher && valor && !dadosLidos) return; // campo inválido: o diálogo continua aberto
      resposta = colher ? { valor, dados: dadosLidos } : valor;
      d.close();
    });
    d.addEventListener("close", () => { d.remove(); resolve(resposta); });
    // Ao trocar de tela (Voltar do Android, por exemplo), o diálogo fecha sem escolher nada.
    window.addEventListener("hashchange", () => d.open && d.close(), { once: true });
    montar?.(d);
    d.showModal();
  });
}
export const confirmar = async (titulo, corpo, sim, tom = "danger") =>
  (await perguntar({ titulo, corpo, acoes: [{ valor: null, texto: "Cancelar" }, { valor: true, texto: sim, tom }] })) === true;

// ---------- Datas ----------
// "AAAA-MM-DD" é um dia do calendário da pessoa, sem fuso.

export function diaLocal(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const ehDia = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !Number.isNaN(Date.parse(s + "T12:00:00"));
export function dataExtenso(dia, precisao = "dia") {
  if (!ehDia(dia)) return "";
  const d = new Date(dia + "T12:00:00");
  if (precisao === "ano") return String(d.getFullYear());
  if (precisao === "mes") return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}
export const dataCurta = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" });
