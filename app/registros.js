// Leitura comum aos módulos: rótulo, data, busca e ligações entre registros.
import * as dados from "./dados.js";
import { MODULOS, porLoja, visiveis } from "./modulos.js";
import { diaLocal, ehDia, esc, dataExtenso, icone } from "./ui.js";

export const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const cortar = (t, n = 180) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n).trimEnd() + "…" : s; };

// Registros da Bússola não têm `data`: vale o dia em que foram criados.
export const dataDe = (r) => (ehDia(r.data) ? r.data : diaLocal(new Date(r.criadoEm)));
export const perguntaDe = (r) => r.pergunta || r.origem?.pergunta || "";
export const rotuloDe = (r) => r.titulo || perguntaDe(r) || cortar(r.texto, 80) || "Sem título";
export const quando = (r) => dataExtenso(dataDe(r), r.precisao);

export const maisRecente = (a, b) => dataDe(b).localeCompare(dataDe(a)) || b.criadoEm.localeCompare(a.criadoEm);

export function textoDe(r) {
  const partes = [r.titulo, r.texto, r.nota, r.contexto, r.motivos, r.expectativas, perguntaDe(r),
    ...(r.tags || []), ...(r.alternativas || []), ...(r.fatos || []), ...(r.hipoteses || []),
    ...(r.revisoes || []).flatMap((x) => [x.comoFoi, x.aprendi]), ...(r.historico || []).flatMap((x) => [x.titulo, x.nota, x.motivo])];
  return semAcento(partes.filter(Boolean).join("\n"));
}
export function buscar(registros, termo) {
  const palavras = semAcento(termo).replace(/#/g, "").split(/\s+/).filter(Boolean);
  if (!palavras.length) return registros;
  return registros.filter((r) => { const t = textoDe(r); return palavras.every((p) => t.includes(p)); });
}

// Todos os registros dos módulos visíveis: [{ loja, modulo, r }].
export async function todos({ incluirOcultos = false } = {}) {
  const mods = (incluirOcultos ? MODULOS : await visiveis()).filter((m) => m.loja);
  const listas = await Promise.all(mods.map(async (m) => (await dados.listar(m.loja)).map((r) => ({ loja: m.loja, modulo: m, r }))));
  return listas.flat();
}

export const caminho = (loja, id) => `#/${porLoja(loja).id}/${encodeURIComponent(id)}`;

export function etiquetas(r) {
  const t = r.tags || [];
  return t.length ? `<ul class="etiquetas" aria-label="Tags">${t.map((x) => `<li>#${esc(x)}</li>`).join("")}</ul>` : "";
}

export function cartao(loja, r, { mostrarTipo = false } = {}) {
  const corpo = r.texto || r.contexto || r.nota || (r.fatos || [])[0] || "";
  const titulo = rotuloDe(r);
  const sub = [mostrarTipo ? porLoja(loja).um : "", quando(r), r.conflitoDe ? "outra versão" : ""].filter(Boolean).join(" · ");
  return `<li class="ren-card ren-card--link item">
    <p class="ren-small ren-muted">${esc(sub)}</p>
    <h3><a href="${caminho(loja, r.id)}">${esc(cortar(titulo, 120))}</a></h3>
    ${corpo && cortar(corpo, 80) !== titulo ? `<p class="resumo">${esc(cortar(corpo))}</p>` : ""}
    ${etiquetas(r)}</li>`;
}

// Ligações de um registro. Uma ligação quebrada aparece como quebrada, em vez de sumir.
export async function ligacoesHtml(loja, r) {
  const tudo = await todos({ incluirOcultos: true });
  const mapa = new Map(tudo.map((x) => [`${x.loja}:${x.r.id}`, x]));
  const vis = new Set((await visiveis()).map((m) => m.loja));
  const item = (ref) => {
    const x = mapa.get(`${ref.loja}:${ref.id}`);
    if (!porLoja(ref.loja)) return "";
    if (!x) return `<li class="ren-muted">${icone("aviso")} Registro apagado ou na lixeira (${esc(porLoja(ref.loja).nome)})</li>`;
    if (!vis.has(ref.loja)) return `<li class="ren-muted">Registro em módulo oculto (${esc(x.modulo.nome)})</li>`;
    return `<li><a href="${caminho(x.loja, x.r.id)}">${esc(cortar(rotuloDe(x.r), 100))}</a> <span class="ren-small ren-muted">${esc(x.modulo.nome)}, ${esc(quando(x.r))}</span></li>`;
  };
  const ida = (r.refs || []).map(item).join("");
  const volta = tudo.filter((x) => vis.has(x.loja) && (x.r.refs || []).some((f) => f.loja === loja && f.id === r.id))
    .map((x) => item({ loja: x.loja, id: x.r.id })).join("");
  return (ida ? `<section class="bloco"><h2>Ligado a</h2><ul class="ligacoes">${ida}</ul></section>` : "")
    + (volta ? `<section class="bloco"><h2>Citado em</h2><ul class="ligacoes">${volta}</ul></section>` : "");
}
