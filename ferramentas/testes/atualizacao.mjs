// O botão Atualizar precisa levar à versão nova mesmo que a pessoa navegue durante a troca.
// Repete cada situação, porque o defeito original dependia do instante. Em caso de falha, mostra a ordem dos eventos.
import { servir, RAIZ, futura, abrirNavegador, contexto, checar, secao, encerrar } from "./apoio.mjs";

const VEZES = Number(process.env.VEZES || 5);
const LIMITE = 8000;
const NOVA = futura();
const navegador = await abrirNavegador();

const SITUACOES = {
  "ninguém toca em nada": async () => {},
  "toque em um link no instante da troca": async (p) => p.evaluate(() => navigator.serviceWorker.addEventListener("controllerchange", () => { location.hash = "#/mais"; })),
  "toque em um link logo depois da troca": async (p) => p.evaluate(() => navigator.serviceWorker.addEventListener("controllerchange", () => { for (const ms of [0, 5, 20]) setTimeout(() => { location.hash = ms === 5 ? "#/ajustes" : "#/mais"; }, ms); })),
  "navegação repetida durante a troca": async (p) => p.evaluate(() => { let n = 0; setInterval(() => { location.hash = n++ % 2 ? "#/mais" : "#/ajustes"; }, 30); })
};

async function rodada(preparar) {
  const s = await servir({ "/bussola/": RAIZ });
  const c = await contexto(navegador, { serviceWorkers: "allow" });
  const linha = [], t0 = Date.now();
  await c.exposeFunction("__anotar", (x) => { linha.push(`${Date.now() - t0} ${x}`); });
  await c.addInitScript(() => {
    window.__anotar("documento novo " + location.hash);
    navigator.serviceWorker?.addEventListener("controllerchange", () => window.__anotar("controllerchange"));
    window.addEventListener("pagehide", () => window.__anotar("pagehide"));
    window.addEventListener("hashchange", () => window.__anotar("hash " + location.hash));
  });
  const p = await c.newPage();
  await p.goto(s.url + "/bussola/#/ajustes"); await p.waitForSelector("#modulos");
  await p.evaluate(() => navigator.serviceWorker.ready);
  while (!(await p.evaluate(() => !!navigator.serviceWorker.controller))) await p.waitForTimeout(50);
  s.pastas["/bussola/"] = NOVA;
  await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p.locator("[data-atualizar]").waitFor();
  await preparar(p);
  linha.push(`${Date.now() - t0} toque em Atualizar`);
  await p.locator("[data-atualizar]").click();
  // Lê a versão do documento aberto sem navegar: a própria espera não pode interferir.
  const ler = () => p.evaluate(async () => (await import(new URL("app/versao.js", document.baseURI).href)).VERSAO).catch(() => null);
  let v = null;
  for (const fim = Date.now() + LIMITE; Date.now() < fim && v !== "9.9.9";) { v = await ler(); await p.waitForTimeout(50); }
  const estado = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return `espera=${!!r.waiting} ativo=${r.active?.state} caches=${(await caches.keys()).join()}`; }).catch((e) => e.message);
  await c.close(); await s.fechar();
  return v === "9.9.9" ? null : `ficou em ${v}; ${estado}; ${linha.slice(-14).join(" | ")}`;
}

// Texto digitado entre o toque e a recarga.
async function comTexto() {
  const s = await servir({ "/": RAIZ });
  const c = await contexto(navegador, { serviceWorkers: "allow" });
  const p = await c.newPage();
  await p.goto(s.url + "/#/diario/novo"); await p.waitForSelector("#c-texto");
  while (!(await p.evaluate(() => !!navigator.serviceWorker.controller))) await p.waitForTimeout(50);
  s.pastas["/"] = NOVA;
  await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p.locator("[data-atualizar]").waitFor();
  await p.evaluate(() => navigator.serviceWorker.addEventListener("controllerchange", () => {
    const t = document.querySelector("#c-texto"); t.value = "Texto fictício do último instante"; t.dispatchEvent(new Event("input", { bubbles: true }));
  }));
  await p.locator("[data-atualizar]").click();
  await p.waitForSelector("text=Rascunho recuperado");
  const r = await p.inputValue("#c-texto");
  await c.close(); await s.fechar();
  return r;
}

secao(`Atualizar durante o uso, ${VEZES} vezes cada situação`);
for (const [nome, preparar] of Object.entries(SITUACOES)) {
  const r = [];
  while (r.length < VEZES) r.push(...(await Promise.all(Array.from({ length: Math.min(4, VEZES - r.length) }, () => rodada(preparar)))));
  const ruins = r.filter(Boolean);
  checar(!ruins.length, `${nome}: versão nova na tela`, `${ruins.length}/${VEZES} falharam. Primeira: ${ruins[0]}`);
}
const texto = await comTexto();
checar(texto === "Texto fictício do último instante", "texto digitado no instante da troca volta como rascunho", texto);
await navegador.close();
encerrar("Atualização");
