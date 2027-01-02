// Ponto de entrada: navegação entre telas (por #rota, funciona offline), tranca, véu e atualização.
import { carregarConteudo } from "./conteudo.js";
import * as dados from "./dados.js";
import { porId, visiveis } from "./modulos.js";
import { guardarRascunhoAgora, temTextoPendente, esquecerFormulario } from "./formulario.js";
import { VERSAO } from "./versao.js";
import { telaInicio } from "./telas/inicio.js";
import { telaBiblioteca, telaTrilhas, telaTrilha, telaLicao } from "./telas/aprender.js";
import { telaPraticar } from "./telas/praticar.js";
import { telaDescobrir } from "./telas/descobrir.js";
import { telaAjuda } from "./telas/ajuda.js";
import { telaAjustes } from "./telas/ajustes.js";
import { telaMais, telaBuscar, telaLixeira } from "./telas/mais.js";
import { telaCofre, telaCriarCofre, telaRecuperar, telaTrancada } from "./telas/cofre.js";
import { telaLista, telaNovo, telaEditar, telaVer, telaSub, LISTAS } from "./telas/modulo.js";
import { telaLinha } from "./telas/linha.js";
import { telaRevisoes, telaNovaRevisao, telaVerRevisao } from "./telas/revisoes.js";
import { aviso, esc, icone, simbolo, cabecalhoVoltar, topo } from "./ui.js";

const EM_MOLDURA = window.top !== window;
const TRANCA_MS = 5 * 60 * 1000;
const COM_REGISTROS = "(diario|decisoes|padroes|identidade|linha|revisoes)";
const lista = ({ params: [id] }) => (id === "linha" ? telaLinha() : id === "revisoes" ? telaRevisoes() : (LISTAS[id] || telaLista)(porId(id)));

// [padrão, tela, aba, opções]. livre: abre mesmo com os registros trancados. escreve: exige proteção em endereço dividido.
const ROTAS = [
  [/^$/, telaInicio, "inicio"],
  [/^biblioteca$/, telaBiblioteca, "biblioteca", { livre: true }],
  [/^aprender$/, telaTrilhas, "biblioteca", { livre: true }],
  [/^aprender\/([\w-]+)$/, telaTrilha, "biblioteca", { livre: true }],
  [/^licao\/([\w-]+)$/, telaLicao, "biblioteca", { livre: true }],
  [/^praticar$/, telaPraticar, "biblioteca", { livre: true }],
  [/^descobrir$/, telaDescobrir, "biblioteca", { livre: true }],
  [/^ajuda$/, telaAjuda, null, { livre: true }],
  [/^mais$/, telaMais, "mais", { livre: true }],
  [/^ajustes$/, telaAjustes, "mais", { livre: true }],
  [/^recuperar$/, telaRecuperar, null, { livre: true }],
  [/^cofre$/, telaCofre, "mais"],
  [/^buscar$/, telaBuscar, "mais"],
  [/^lixeira$/, telaLixeira, "mais"],
  [new RegExp(`^${COM_REGISTROS}$`), lista, "modulo"],
  [new RegExp(`^${COM_REGISTROS}/novo(?:/([^/]+))?$`), ({ params: [m, id] }) => (m === "revisoes" ? telaNovaRevisao(id) : telaNovo(porId(m), id)), "modulo", { escreve: true }],
  [new RegExp(`^${COM_REGISTROS}/([^/]+)$`), (c) => (c.params[0] === "revisoes" ? telaVerRevisao(c.params[1], c) : telaVer(porId(c.params[0]), c.params[1], c)), "modulo"],
  [new RegExp(`^${COM_REGISTROS}/([^/]+)/editar$`), ({ params: [m, id] }) => telaEditar(porId(m), id), "modulo", { escreve: true }],
  [new RegExp(`^${COM_REGISTROS}/([^/]+)/(rever|mudar)$`), ({ params: [m, id, qual] }) => telaSub(porId(m), id, qual), "modulo", { escreve: true }]
];

const main = document.getElementById("tela");
const veu = document.getElementById("veu");
const fixos = document.getElementById("avisos-fixos");
const botaoTrancar = document.querySelector("[data-trancar]");
let navegacao = 0;
let rotaAtual = null;

const NA_BARRA = ["diario", "decisoes", "biblioteca"];
async function desenharNavegacao(aba) {
  const mods = (await visiveis()).filter((m) => NA_BARRA.includes(m.id));
  const item = (id, href, ic, nome) => `<li><a class="ren-nav__item" href="${href}" data-aba="${id}" ${aba === id ? 'aria-current="page"' : ""}>${icone(ic)}${nome}</a></li>`;
  document.querySelector(".ren-nav").innerHTML = `<a class="ren-nav__brand" href="#/">${simbolo("", 36)}<span>Mnemosyne</span></a>
    <ul class="ren-nav__list">${item("inicio", "#/", "inicio", "Início")}${mods.map((m) => item(m.id, "#/" + m.id, m.icone, m.nome)).join("")}${item("mais", "#/mais", "ajustes", "Mais")}</ul>`;
}

const telaOculta = (m) => ({ titulo: m.nome, html: `${cabecalhoVoltar("#/mais", "Mais")}${topo({ titulo: "Módulo oculto", intro: `${esc(m.nome)} está desligado nos ajustes. Os dados continuam guardados.` })}<p><a class="ren-button" href="#/ajustes">Abrir ajustes</a></p>` });

function lerRota() {
  const bruta = location.hash.replace(/^#\/?/, "").replace(/\/$/, "");
  const achou = ROTAS.find(([padrao]) => padrao.test(bruta));
  if (!achou) return null;
  try { return { bruta, achou, params: bruta.match(achou[0]).slice(1).map((p) => p && decodeURIComponent(p)) }; } catch (e) { return null; }
}

async function mostrar() {
  // Endereço antigo da Bússola: o diário ficava em "Se observar".
  if (/^#\/observar\/?$/.test(location.hash)) { location.replace("#/diario"); return; }
  const rota = lerRota();
  if (!rota) { location.replace("#/"); return; }
  const minha = ++navegacao;
  const { bruta, achou: [, tela, abaDaRota, opcoes = {}], params } = rota;
  const modulo = abaDaRota === "modulo" ? params[0] : abaDaRota;
  const aba = abaDaRota === "modulo" && !NA_BARRA.includes(modulo) ? "mais" : modulo;

  try {
    // Sair de um formulário pelo botão Voltar não perde o texto: ele vira rascunho antes da troca.
    try { await guardarRascunhoAgora(); } catch {
      if (minha === navegacao) {
        if (rotaAtual !== null) history.replaceState(null, "", rotaAtual);
        aviso("Não foi possível guardar o rascunho. O texto continua no formulário.", "danger");
      }
      return;
    }
    const [conteudo, cofre, mods] = await Promise.all([carregarConteudo(), dados.estadoCofre(), visiveis()]);
    if (minha !== navegacao) return;
    esquecerFormulario();
    const ctx = { params, conteudo };
    const m = porId(modulo);
    const resultado = !cofre.aberto && !opcoes.livre ? telaTrancada()
      : m && !mods.includes(m) ? telaOculta(m)
      : opcoes.escreve && cofre.precisaCriar ? await telaCriarCofre()
      : await tela(ctx);
    if (minha !== navegacao || !resultado) return; // a pessoa já foi para outra tela
    await desenharNavegacao(aba);
    if (minha !== navegacao) return;
    botaoTrancar.hidden = !(cofre.ligado && cofre.aberto);
    // Um elemento novo por tela: os eventos da anterior vão embora com ela.
    const palco = document.createElement("div");
    palco.className = "palco";
    palco.innerHTML = resultado.html;
    main.replaceChildren(palco);
    document.title = resultado.titulo ? `${resultado.titulo} · Mnemosyne` : "Mnemosyne";
    if (rotaAtual !== bruta) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    rotaAtual = bruta;
    resultado.depois?.(palco);
  } catch (erro) {
    if (minha !== navegacao) return;
    if (erro instanceof dados.ErroTrancado) { rotaAtual = null; return mostrar(); }
    main.innerHTML = `<section class="ren-card"><h1>Algo deu errado</h1><p>Não foi possível abrir esta tela. Tente novamente.</p><div class="ren-actions"><button type="button" class="ren-button" data-tentar>Tentar novamente</button><a href="#/">Voltar ao início</a><a href="#/ajuda">Quando buscar ajuda</a></div></section>`;
    main.querySelector("[data-tentar]").addEventListener("click", mostrar);
  }
}

// ---------- Avisos que ficam na tela ----------

function avisoFixo(id, html) {
  let d = fixos.querySelector(`[data-id="${id}"]`);
  if (!html) { d?.remove(); return null; }
  if (!d) { d = document.createElement("div"); d.dataset.id = id; d.setAttribute("role", "status"); fixos.appendChild(d); }
  d.innerHTML = `<div class="ren-notice">${html}</div>`;
  return d;
}

dados.aoOcorrer("bloqueado", (sim) => avisoFixo("bloqueado", sim && `<p class="ren-notice__title">Feche as outras abas deste aplicativo</p><p>Uma aba com a versão anterior está aberta. Assim que ela for fechada, a atualização dos dados continua sozinha. Nada foi perdido.</p>`));
dados.aoOcorrer("encerrado", () => {
  const d = avisoFixo("encerrado", `<p class="ren-notice__title">O aplicativo foi atualizado em outra aba</p><p>Copie o que estiver escrevendo aqui e recarregue.</p><div class="ren-actions nota-acoes"><button class="ren-button" type="button">Recarregar</button></div>`);
  d.querySelector("button").addEventListener("click", () => location.reload());
});
// Outra aba gravou algo. Um formulário aberto não é tocado; a conferência acontece ao salvar.
dados.aoOcorrer("mudou", () => {
  if (EM_MOLDURA) return;
  desenharNavegacao(document.querySelector(".ren-nav [aria-current]")?.dataset.aba);
  if (document.querySelector("#tela .ren-form, #tela textarea, dialog[open]")) return;
  mostrar();
});
window.addEventListener("modulos", () => desenharNavegacao("mais"));

if (/teste/.test(VERSAO)) avisoFixo("teste", `<p class="ren-notice__title">Versão de teste</p><p>Use só dados fictícios.</p>`);

// ---------- Tranca e véu ----------

let ocultaDesde = 0;
let relogioTranca = 0;
async function trancarAgora() {
  // O texto em edição vira rascunho cifrado antes de a chave sair da memória.
  try { await guardarRascunhoAgora(); } catch (e) { return false; }
  esquecerFormulario();
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  dados.trancar();
  rotaAtual = null;
  await mostrar();
  return true;
}
botaoTrancar.addEventListener("click", trancarAgora);
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState === "hidden") {
    veu.hidden = false;
    ocultaDesde = Date.now();
    guardarRascunhoAgora().catch(() => {});
    clearTimeout(relogioTranca);
    relogioTranca = setTimeout(async () => { if ((await dados.estadoCofre()).ligado) trancarAgora(); }, TRANCA_MS);
    return;
  }
  clearTimeout(relogioTranca);
  // Em segundo plano os relógios param: na volta, confere o tempo antes de tirar o véu.
  if (Date.now() - ocultaDesde >= TRANCA_MS) {
    const c = await dados.estadoCofre();
    if (c.ligado && c.aberto) await trancarAgora();
  }
  veu.hidden = true;
});
window.addEventListener("beforeunload", (ev) => { if (temTextoPendente()) { guardarRascunhoAgora().catch(() => {}); ev.preventDefault(); } });

// ---------- Service worker e atualização ----------

// No WebKit, trocar de tela logo depois de location.reload() cancela a recarga, sem aviso. A página ficaria na versão
// antiga com o service worker novo. Por isso a recarga é pedida de novo até esta página sair de cena.
let recarregando = false;
function recarregarApp() {
  if (recarregando) return;
  recarregando = true;
  let relogio = 0;
  const parar = () => { recarregando = false; clearInterval(relogio); window.removeEventListener("hashchange", tentar); };
  async function tentar() {
    // O que foi digitado depois do toque também vira rascunho. Se não der para guardar, o texto vale mais que a atualização.
    try { await guardarRascunhoAgora(); } catch (e) {
      parar();
      aviso("Não foi possível guardar o rascunho. Salve o texto antes de atualizar.", "danger");
      return;
    }
    location.reload();
  }
  window.addEventListener("hashchange", tentar);
  relogio = setInterval(tentar, 3000);
  tentar();
}

function oferecerAtualizacao(registro) {
  const d = avisoFixo("versao", `<p class="ren-notice__title">Há uma versão nova</p><p>Atualize quando for uma boa hora. O que você está escrevendo fica guardado como rascunho.</p><div class="ren-actions nota-acoes"><button class="ren-button" type="button" data-atualizar>Atualizar</button></div>`);
  d.querySelector("button").addEventListener("click", async () => {
    try { await guardarRascunhoAgora(); } catch (e) { return; }
    if (!registro.waiting) { recarregarApp(); return; }
    navigator.serviceWorker.addEventListener("controllerchange", recarregarApp, { once: true });
    registro.waiting.postMessage("atualizar");
  });
}
async function ligarServiceWorker() {
  try {
    const registro = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
    if (registro.waiting && navigator.serviceWorker.controller) oferecerAtualizacao(registro);
    registro.addEventListener("updatefound", () => {
      const novo = registro.installing;
      novo?.addEventListener("statechange", () => {
        if (novo.state === "installed" && navigator.serviceWorker.controller && registro.waiting === novo) oferecerAtualizacao(registro);
      });
    });
  } catch (e) { console.warn("Sem modo offline:", e); }
}

document.querySelector("[data-pular]").addEventListener("click", (ev) => { ev.preventDefault(); main.focus(); });

// Dentro de outra página (iframe), não abre: evita que um site mostre ou capture o diário.
if (EM_MOLDURA) {
  document.body.textContent = "A Mnemosyne não abre dentro de outra página.";
} else {
  window.addEventListener("hashchange", mostrar);
  mostrar();
  if ("serviceWorker" in navigator && location.protocol !== "file:") ligarServiceWorker();
}
