// Formulário dos módulos: campos descritos em modulos.js, rascunho automático, conflito entre abas.
import * as dados from "./dados.js";
import { PERGUNTAS, porLoja } from "./modulos.js";
import { esc, icone, aviso, perguntar, diaLocal, ehDia, paragrafos, notaHtml } from "./ui.js";
import { todos, buscar, rotuloDe, quando, cortar, caminho, maisRecente } from "./registros.js";

// ---------- Rascunhos ----------
// Um formulário aberto por vez nesta aba. `pendente` é o texto digitado que ainda não chegou ao banco.

let aberto = null;
export const temTextoPendente = () => !!aberto?.pendente;
// Só termina quando o texto está no banco, mesmo que a gravação já tivesse começado antes.
export async function guardarRascunhoAgora() {
  const f = aberto;
  if (!f) return;
  clearTimeout(f.relogio);
  while (f.pendente) {
    f.pendente = false;
    f.gravando = dados.salvarRascunho(f.id, f.colher());
    try { await f.gravando; } catch (e) { f.pendente = true; throw e; }
  }
  await f.gravando;
}
// Registra um texto em edição fora dos formulários dos módulos (as respostas das lições).
export function acompanhar(id, colher) {
  const f = { id, colher, pendente: false, relogio: 0, gravando: null };
  aberto = f;
  return () => {
    f.pendente = true;
    clearTimeout(f.relogio);
    f.relogio = setTimeout(() => { if (aberto === f) guardarRascunhoAgora().catch(() => {}); }, 500);
  };
}
export function esquecerFormulario() { clearTimeout(aberto?.relogio); aberto = null; }

// ---------- Campos ----------

const lerLista = (t) => t.split("\n").map((x) => x.trim()).filter(Boolean);
export const lerTags = (t) => [...new Set(t.split(/[\s,]+/).map((x) => x.replace(/^#+/, "").trim().toLowerCase()).filter(Boolean))].slice(0, 30);

function campoHtml(c, v) {
  const id = "c-" + c.nome;
  const desc = [c.dica ? id + "-dica" : "", id + "-erro"].filter(Boolean).join(" ");
  const attr = `id="${id}" name="${c.nome}" aria-describedby="${desc}" ${c.obrigatorio ? 'aria-required="true"' : ""}`;
  const fim = `${c.dica ? `<p class="ren-hint" id="${id}-dica">${esc(c.dica)}</p>` : ""}<p class="ren-error" id="${id}-erro" hidden></p>`;
  const campo = (miolo) => `<div class="ren-field"><label class="ren-label" for="${id}">${esc(c.rotulo)}</label>${miolo}${fim}</div>`;
  switch (c.tipo) {
    case "linha": return campo(`<input class="ren-input" type="text" autocomplete="off" maxlength="${c.max || 300}" ${attr} value="${esc(v || "")}">`);
    case "texto": return campo(`<textarea class="ren-input ${c.alto ? "alto" : ""}" autocomplete="off" ${attr}>${esc(v || "")}</textarea>`);
    case "lista": return campo(`<textarea class="ren-input" autocomplete="off" ${attr}>${esc((v || []).join("\n"))}</textarea>`);
    case "tags": return campo(`<input class="ren-input" type="text" autocomplete="off" autocapitalize="none" ${attr} value="${esc((v || []).join(" "))}">`);
    case "data": return campo(`<input class="ren-input" type="date" min="1900-01-01" max="2999-12-31" ${attr} value="${esc(v || diaLocal())}">`);
    case "escolha": {
      const ops = Object.entries(c.opcoes);
      return campo(`<select class="ren-input" ${attr}>${ops.map(([k, r]) => `<option value="${k}" ${k === (v || ops[0][0]) ? "selected" : ""}>${esc(r)}</option>`).join("")}</select>`);
    }
    case "pergunta": {
      const ops = v && !PERGUNTAS.includes(v) ? [v, ...PERGUNTAS] : PERGUNTAS;
      return campo(`<select class="ren-input" ${attr}><option value="">Sem pergunta</option>${ops.map((p) => `<option ${p === v ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>`);
    }
    case "periodo": return `<fieldset class="ren-field periodo"><legend class="ren-label">${esc(c.rotulo)}</legend>
      <label>De <input class="ren-input" type="date" name="${c.nome}-de" value="${esc(v?.de || "")}"></label>
      <label>até <input class="ren-input" type="date" name="${c.nome}-ate" value="${esc(v?.ate || "")}"></label></fieldset>`;
    case "refs": return `<fieldset class="ren-field"><legend class="ren-label">${esc(c.rotulo)}</legend>
      <ul class="ligacoes" data-refs></ul><div><button class="ren-button" type="button" data-ligar>${icone("conexoes")} Ligar a um registro</button></div></fieldset>`;
  }
  return "";
}

// Monta um formulário. aoSalvar(valores) devolve o endereço de destino.
// rascunhoId: um por registro; o rascunho guarda também a revisão em que a edição começou.
export async function formulario({ campos, valores, rascunhoId, rev = 0, loja, idProprio, textoBotao = "Salvar", voltarPara, aoSalvar }) {
  const guardado = await dados.obter("rascunhos", rascunhoId);
  const v = guardado ? { ...valores, ...guardado.valores } : valores;
  let refs = [...(v.refs || [])];
  const revBase = guardado ? guardado.valores._rev ?? rev : rev;

  const html = `${guardado ? notaHtml("", "Rascunho recuperado", `<p>Este texto ainda não foi salvo.</p>`, `<button class="ren-button" type="button" data-descartar>Descartar rascunho</button>`) : ""}
    <form class="ren-form" novalidate autocomplete="off">${campos.map((c) => campoHtml(c, v[c.nome])).join("")}
      <div class="ren-actions barra-salvar"><button class="ren-button ren-button--primary" type="submit">${esc(textoBotao)}</button>
      <a class="ren-button" href="${voltarPara}" data-cancelar>Cancelar</a><span class="ren-small ren-muted" data-situacao role="status"></span></div></form>`;

  const depois = (el) => {
    const form = el.querySelector("form");
    const situacao = el.querySelector("[data-situacao]");
    const colher = () => {
      const r = { _rev: revBase };
      for (const c of campos) {
        if (c.tipo === "refs") { r.refs = refs; continue; }
        if (c.tipo === "periodo") { r[c.nome] = { de: form.elements[c.nome + "-de"].value, ate: form.elements[c.nome + "-ate"].value }; continue; }
        const t = form.elements[c.nome].value;
        r[c.nome] = c.tipo === "lista" ? lerLista(t) : c.tipo === "tags" ? lerTags(t) : c.tipo === "linha" ? t.trim() : t;
      }
      return r;
    };
    const meu = { id: rascunhoId, colher, pendente: false, relogio: 0, gravando: null };
    aberto = meu;
    const mexeu = () => {
      meu.pendente = true;
      clearTimeout(meu.relogio);
      meu.relogio = setTimeout(async () => {
        if (aberto !== meu) return;
        try { await guardarRascunhoAgora(); situacao.textContent = "Rascunho guardado neste aparelho."; }
        catch (e) { situacao.textContent = "Não consegui guardar o rascunho. Salve antes de sair."; }
      }, 500);
    };
    form.addEventListener("input", mexeu);

    const listaRefs = el.querySelector("[data-refs]");
    const mostrarRefs = async () => {
      if (!listaRefs) return;
      const mapa = new Map((await todos({ incluirOcultos: true })).map((x) => [`${x.loja}:${x.r.id}`, x]));
      listaRefs.innerHTML = refs.map((f, i) => {
        const x = mapa.get(`${f.loja}:${f.id}`);
        return `<li>${x ? esc(cortar(rotuloDe(x.r), 80)) : "Registro apagado ou na lixeira"} <button class="ren-button ren-button--quiet" type="button" data-tirar="${i}">Desligar</button></li>`;
      }).join("");
    };
    mostrarRefs();
    listaRefs?.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-tirar]");
      if (!b) return;
      refs = refs.filter((_, i) => i !== Number(b.dataset.tirar));
      mostrarRefs(); mexeu();
    });
    el.querySelector("[data-ligar]")?.addEventListener("click", async () => {
      const novas = await escolherRegistros(refs, { loja, id: idProprio });
      if (novas) { refs = novas; mostrarRefs(); mexeu(); }
    });

    const largar = async () => { esquecerFormulario(); await meu.gravando?.catch(() => {}); await dados.descartarRascunho(rascunhoId); };
    el.querySelector("[data-descartar]")?.addEventListener("click", async () => {
      await largar();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    el.querySelector("[data-cancelar]").addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (meu.pendente || guardado || (await dados.obter("rascunhos", rascunhoId))) {
        const r = await perguntar({ titulo: "Sair sem salvar?", corpo: "<p>O rascunho pode ficar guardado neste aparelho para você continuar depois.</p>",
          acoes: [{ valor: null, texto: "Continuar editando" }, { valor: "descartar", texto: "Descartar rascunho", tom: "danger" }, { valor: "guardar", texto: "Guardar rascunho", tom: "primary" }] });
        if (!r) return;
        if (r === "descartar") await largar(); else await guardarRascunhoAgora();
      }
      location.hash = voltarPara;
    });

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      let primeiro = null;
      const valoresLidos = colher();
      for (const c of campos) {
        const campo = form.elements[c.nome];
        if (!campo || !("value" in campo)) continue;
        const x = valoresLidos[c.nome];
        let erro = "";
        if (c.obrigatorio && !(Array.isArray(x) ? x.length : String(x).trim())) erro = "Preencha este campo.";
        if (c.tipo === "data" && !ehDia(x)) erro = "Escolha uma data válida.";
        const e = el.querySelector(`#c-${c.nome}-erro`);
        e.textContent = erro; e.hidden = !erro;
        campo.toggleAttribute("aria-invalid", false);
        if (erro) { campo.setAttribute("aria-invalid", "true"); primeiro ||= campo; }
      }
      if (primeiro) { primeiro.focus(); return; }
      const botao = form.querySelector("[type=submit]");
      if (botao.getAttribute("aria-busy") === "true") return;
      botao.setAttribute("aria-busy", "true");
      clearTimeout(meu.relogio);
      await meu.gravando?.catch(() => {});
      const { _rev, ...limpos } = valoresLidos;
      const aqui = location.hash;
      try {
        const destino = await aoSalvar(limpos, revBase);
        if (!destino) return;
        if (aberto === meu) esquecerFormulario();
        aviso("Salvo neste aparelho.");
        if (location.hash !== aqui) return; // a pessoa já foi para outra tela
        if (location.hash === destino) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = destino;
      } catch (e) {
        mexeu(); // o texto continua no formulário e volta a ser guardado como rascunho
        aviso(e.message || "Não consegui salvar.", "danger");
      } finally { botao.removeAttribute("aria-busy"); }
    });
  };
  return { html, depois };
}

async function escolherRegistros(atuais, proprio) {
  const tudo = (await todos()).filter((x) => !(x.loja === proprio.loja && x.r.id === proprio.id)).sort((a, b) => maisRecente(a.r, b.r));
  const marcados = new Map(atuais.map((f) => [`${f.loja}:${f.id}`, { loja: f.loja, id: f.id }]));
  const r = await perguntar({
    titulo: "Ligar a registros",
    corpo: tudo.length ? `<div class="ren-field"><label class="ren-label" for="busca-ref">Buscar</label><input class="ren-input" id="busca-ref" type="search" autocomplete="off"></div><div class="escolhas" role="group" aria-label="Registros"></div>` : "<p>Ainda não há outros registros.</p>",
    acoes: [{ valor: null, texto: "Cancelar" }, { valor: true, texto: "Usar estes", tom: "primary" }],
    montar(d) {
      const caixa = d.querySelector(".escolhas");
      if (!caixa) return;
      const mostrar = () => {
        const achados = new Set(buscar(tudo.map((x) => x.r), d.querySelector("#busca-ref").value));
        const lista = tudo.filter((x) => achados.has(x.r)).slice(0, 60);
        caixa.innerHTML = lista.map((x) => `<label class="ren-choice"><input type="checkbox" value="${esc(x.loja + ":" + x.r.id)}" ${marcados.has(x.loja + ":" + x.r.id) ? "checked" : ""}>
          <span>${esc(cortar(rotuloDe(x.r), 90))}<br><span class="ren-small ren-muted">${esc(x.modulo.nome)}, ${esc(quando(x.r))}</span></span></label>`).join("") || "<p>Nada encontrado.</p>";
      };
      d.querySelector("#busca-ref").addEventListener("input", mostrar);
      caixa.addEventListener("change", (ev) => {
        const k = ev.target.value, corte = k.indexOf(":");
        if (ev.target.checked) marcados.set(k, { loja: k.slice(0, corte), id: k.slice(corte + 1) }); else marcados.delete(k);
      });
      mostrar();
    }
  });
  return r ? [...marcados.values()] : null;
}

// Salva e, se outra aba mudou o registro no meio, deixa a pessoa escolher. Nenhuma das versões se perde.
export async function salvarComEscolha(loja, registro, opcoes = {}) {
  const fim = (r) => caminho(loja, r.id);
  try { return fim(await dados.salvar(loja, registro, opcoes)); } catch (e) {
    if (!(e instanceof dados.ErroConflito)) throw e;
    const um = porLoja(loja).um;
    const separado = () => dados.salvar(loja, { ...registro, id: dados.novoId(), rev: 0, conflitoDe: registro.id }, { novo: true, rascunho: opcoes.rascunho });
    if (!e.atual) {
      const r = await perguntar({ titulo: "Este registro foi apagado em outra aba", corpo: "<p>O seu texto continua aqui. Você pode guardá-lo como um registro novo.</p>",
        acoes: [{ valor: null, texto: "Continuar editando" }, { valor: "novo", texto: "Guardar como novo", tom: "primary" }] });
      return r ? fim(await separado()) : null;
    }
    const r = await perguntar({
      titulo: "Outra aba mudou este registro",
      corpo: `<p>Desde que você abriu este ${um === "decisão" || um === "revisão" ? "item" : "registro"}, ele foi ${e.atual.lixeiraEm ? "mandado para a lixeira" : "alterado"} em outra aba. O que está guardado agora:</p>
        <blockquote><strong>${esc(rotuloDe(e.atual))}</strong>${paragrafos(cortar(e.atual.texto || e.atual.contexto || e.atual.nota || (e.atual.fatos || []).join("; "), 600))}</blockquote>`,
      acoes: [{ valor: null, texto: "Continuar editando" }, { valor: "trocar", texto: "Ficar com a minha" }, { valor: "duas", texto: "Guardar as duas", tom: "primary" }]
    });
    if (r === "duas") return fim(await separado());
    if (r === "trocar") {
      // A versão substituída vai para a lixeira, de onde pode voltar.
      await dados.salvar(loja, { ...e.atual, id: dados.novoId(), rev: 0, conflitoDe: registro.id, lixeiraEm: new Date().toISOString() }, { novo: true });
      const { lixeiraEm, ...resto } = registro;
      return salvarComEscolha(loja, { ...resto, rev: e.atual.rev || 0 }, { rascunho: opcoes.rascunho });
    }
    return null;
  }
}
