// Service worker: isolamento de caches, atualização a partir das versões publicadas, espera e integridade.
// Simula o GitHub Pages: /bussola/ e uma Alexandria fictícia dividem a origem e a Cache Storage.
import { execSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { servir, RAIZ, versao, abrirNavegador, contexto, checar, secao, encerrar, aguardar, ir, bruto, criarSenha, MOTOR } from "./apoio.mjs";

const N = Number(readFileSync(RAIZ + "sw.js", "utf8").match(/const VERSAO = (\d+);/)[1]);
const ATUAL = `bussola-v${N}`, PROXIMO = `bussola-v${N + 1}`;

// Uma versão futura: cópia deste código com outro número e uma mudança visível.
function futura() {
  const d = mkdtempSync(join(tmpdir(), "mnemosyne-futura-"));
  for (const f of ["app", "dados", "renaissance", "ferramentas", "index.html", "manifest.webmanifest", "sw.js"]) cpSync(RAIZ + f, join(d, f), { recursive: true });
  writeFileSync(join(d, "app/versao.js"), 'export const VERSAO = "9.9.9";\n');
  execSync("node ferramentas/carimbar-sw.mjs --nova", { cwd: d });
  return d;
}
const ALHEIOS = { "alexandria-dados-v1": "livros", "workbox-precache-v2-x": "outro", "bussola-teste-preview": "parecido", "bussola-v3-copia": "parecido" };
const ALEX = {
  "/alexandria/": `<!doctype html><meta charset="utf-8"><title>A</title><h1 id="ok">Alexandria</h1><script>navigator.serviceWorker.register("sw.js")</script>`,
  "/alexandria/sw.js": `const C="alexandria-shell-v3";self.addEventListener("install",e=>{e.waitUntil(Promise.all([caches.open(C).then(c=>c.addAll(["./"])),...Object.entries(${JSON.stringify(ALHEIOS)}).map(async([n,v])=>(await caches.open(n)).put("/x/"+n,new Response(v)))]));self.skipWaiting()});self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",e=>e.respondWith(caches.open(C).then(c=>c.match(e.request)).then(r=>r||fetch(e.request))));`
};

const navegador = await abrirNavegador();
async function ambiente(pasta) {
  const s = await servir({ "/bussola/": pasta });
  for (const [k, v] of Object.entries(ALEX)) s.trocas.set(k, v);
  const c = await contexto(navegador, { serviceWorkers: "allow" });
  return { s, c, p: await c.newPage() };
}
const fim = async ({ s, c }) => { await c.close(); await s.fechar(); };
const nomes = (p) => p.evaluate(() => caches.keys());
const ativo = (p, cache) => aguardar(async () => p.evaluate(async (c) => {
  const r = await navigator.serviceWorker.getRegistration();
  return r?.active?.state === "activated" && !!navigator.serviceWorker.controller && (await caches.has(c));
}, cache), "worker ativo com " + cache);
const foto = (p) => p.evaluate(async () => {
  const f = {};
  for (const n of (await caches.keys()).sort()) { if (/^bussola-v\d+$/.test(n)) continue; const c = await caches.open(n); f[n] = {}; for (const r of await c.keys()) f[n][r.url] = await (await c.match(r)).text(); }
  return JSON.stringify(f);
});
async function conferirAlheios(p, antes) {
  const depois = await foto(p);
  checar(depois === antes, "caches de outros aplicativos intactos, inclusive nomes parecidos", `antes ${antes} / depois ${depois}`);
}
// Os caches alheios são criados pelo service worker do outro app, como na vida real. A foto é tirada de uma segunda
// página, depois de fechar a primeira: prova que eles já estavam estáveis antes de a Mnemosyne entrar.
async function alexandria(c, s) {
  const p = await c.newPage(); await p.goto(s.url + "/alexandria/"); await p.evaluate(() => navigator.serviceWorker.ready);
  await p.close();
  const q = await c.newPage(); await q.goto(s.url + "/alexandria/"); const f = await foto(q); await q.close();
  const vazios = Object.entries(JSON.parse(f)).filter(([, e]) => !Object.keys(e).length);
  if (Object.keys(JSON.parse(f)).length !== 5 || vazios.length) throw new Error("preparação instável: " + f);
  return f;
}
const versaoNaTela = async (p) => { await ir(p, "#/mais"); await ir(p, "#/ajustes"); await p.waitForSelector("#modulos"); return (await p.locator("text=/^Mnemosyne \\d/").textContent()).trim(); };

secao("Controle: o que o motor faz sem a Mnemosyne");
{
  // Registro do comportamento do motor, e não uma verificação do app.
  const s = await servir({ "/vazio/": RAIZ }); s.trocas.set("/", "<!doctype html><title>x</title>");
  const c = await contexto(navegador);
  const p = await c.newPage(); await p.goto(s.url + "/");
  await p.evaluate(async () => (await caches.open("outro")).put("/x", new Response("y"))); await p.close();
  const q = await c.newPage(); await q.goto(s.url + "/"); const f = JSON.parse(await foto(q));
  console.log(`info  cache gravado por uma página que fecha em seguida: ${Object.keys(f.outro || {}).length ? "permanece" : "perde as entradas"}`);
  await c.close(); await s.fechar();
}

secao("Instalação nova, ao lado de outros aplicativos");
{
  const a = await ambiente(RAIZ), { s, c, p } = a;
  const antes = await alexandria(c, s);
  await p.goto(s.url + "/bussola/"); await p.waitForSelector(".cartao-modulo"); await ativo(p, ATUAL);
  await conferirAlheios(p, antes);
  const urls = await p.evaluate(async (c) => (await (await caches.open(c)).keys()).map((r) => new URL(r.url).pathname), ATUAL);
  checar(urls.length > 30 && urls.every((u) => u.startsWith("/bussola/")), "guarda só arquivos deste aplicativo");
  checar((await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).scope)) === s.url + "/bussola/", "escopo só da própria pasta");
  // O servidor deixa de responder: é queda de rede de verdade, igual nos dois motores.
  s.fora = true;
  await p.goto(s.url + "/bussola/#/licao/superestimulacao"); await p.reload(); await p.waitForSelector(".corpo h2");
  checar(true, "abre e lê uma lição sem rede");
  await p.evaluate(() => document.fonts.ready);
  const fontes = await p.evaluate(async () => { const u = [...document.fonts].map((f) => f.family.replace(/"/g, "")); const r = {}; for (const f of new Set(u)) r[f] = (await document.fonts.load(`16px "${f}"`).catch((e) => [])).length; return r; });
  checar(Object.keys(fontes).length >= 3 && Object.values(fontes).every(Boolean), "fontes da identidade disponíveis sem rede", fontes);
  const x = await c.newPage(); await x.goto(s.url + "/alexandria/"); checar((await x.locator("#ok").count()) === 1, "o outro aplicativo também abre sem rede");
  await fim(a);
}

for (const [commit, n] of [["ab62918", 1], ["a5bf589", 2]]) {
  secao(`Atualização a partir da versão publicada ${n}`);
  const a = await ambiente(versao(commit)), { s, c, p } = a;
  await p.goto(s.url + "/bussola/"); await p.waitForSelector(".grade-pilares"); await ativo(p, `bussola-v${n}`);
  await ir(p, "#/licao/pas-does"); await p.waitForSelector(".corpo"); await p.locator(".responder summary").first().click(); await p.fill("#r0", "Sobrevive à atualização"); await p.click('[data-salvar="0"]'); await p.waitForSelector(".resposta");
  const antes = await alexandria(c, s);
  s.pastas["/bussola/"] = RAIZ;
  await p.goto("about:blank"); await p.goto(s.url + "/bussola/"); await p.waitForSelector(".cartao-modulo"); await ativo(p, ATUAL);
  await aguardar(async () => !(await nomes(p)).includes(`bussola-v${n}`), "limpeza do cache antigo");
  checar(true, "assume sem intervenção e limpa o cache antigo");
  await conferirAlheios(p, antes);
  const quantos = await p.evaluate(async (c) => (await (await caches.open(c)).keys()).length, ATUAL);
  const esperado = (readFileSync(RAIZ + "sw.js", "utf8").match(/": "[0-9a-f]{64}"/g) || []).length;
  checar(quantos === esperado, "cache novo completo", `${quantos}/${esperado}`);
  s.fora = true; await p.reload(); await p.waitForSelector(".cartao-modulo"); await ir(p, "#/diario"); await p.waitForSelector(".item");
  checar((await p.locator(".item").textContent()).includes("Sobrevive"), "dados preservados e legíveis sem rede");
  checar((await bruto(p, "diario")).length === 1, "nada duplicado");
  await fim(a);
}

secao("Próximas atualizações: esperam a pessoa");
{
  const a = await ambiente(RAIZ), { s, c, p } = a;
  await p.goto(s.url + "/bussola/"); await p.waitForSelector(".cartao-modulo"); await ativo(p, ATUAL);
  const v = await versaoNaTela(p);
  s.pastas["/bussola/"] = futura();
  await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p.locator("[data-atualizar]").waitFor();
  checar((await nomes(p)).includes(PROXIMO) && (await nomes(p)).includes(ATUAL), "versão nova baixada e em espera; a atual continua inteira");
  const q = await c.newPage(); await q.goto(s.url + "/bussola/"); await q.waitForSelector(".cartao-modulo");
  checar((await versaoNaTela(q)) === v && (await nomes(q)).includes(PROXIMO), "recarregar não mistura versões nem apaga a que espera"); await q.close();
  await p.locator("[data-atualizar]").click(); await aguardar(async () => (await versaoNaTela(p)).includes("9.9.9"), "versão nova na tela");
  checar(!(await nomes(p)).includes(ATUAL), "Atualizar troca a versão e limpa a anterior");
  await fim(a);
}

secao("Arquivo trocado no caminho");
{
  const a = await ambiente(RAIZ), { s, p } = a;
  await p.goto(s.url + "/bussola/"); await p.waitForSelector(".cartao-modulo"); await ativo(p, ATUAL);
  s.pastas["/bussola/"] = futura(); s.trocas.set("/bussola/app/dados.js", "export const ruim = 1;");
  const estado = await p.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    const achou = new Promise((ok) => r.addEventListener("updatefound", () => { const w = r.installing; w.addEventListener("statechange", () => ok(w.state)); }, { once: true }));
    r.update().catch(() => {});
    return achou;
  });
  checar(estado === "redundant", "versão com arquivo diferente do esperado não instala", estado);
  await p.reload(); await p.waitForSelector(".cartao-modulo"); checar(true, "a versão atual continua funcionando");
  await fim(a);
}
secao("Cache incompleto e cofre offline")
{
  const a = await ambiente(RAIZ), { s, p } = a;
  const base = s.url + "/bussola/";
  await p.goto(base + "#/cofre"); await p.waitForSelector("#senha1"); await ativo(p, ATUAL);
  const senha = "senha fictícia para uso offline";
  await criarSenha(p, senha);

  const arquivo = "app/versao.js";
  const url = base + arquivo;
  await p.evaluate(async ({ nome, url }) => (await caches.open(nome)).delete(url), { nome: ATUAL, url });
  s.trocas.set("/bussola/" + arquivo, 'export const VERSAO = "outra versão";');
  const aceito = await p.evaluate((u) => fetch(u).then((r) => r.ok, () => false), url);
  checar(!aceito, "falta no cache não entrega um arquivo de outra versão");
  s.trocas.delete("/bussola/" + arquivo);
  const recuperado = await p.evaluate(async ({ nome, url }) => (await fetch(url)).ok && !!(await (await caches.open(nome)).match(url)), { nome: ATUAL, url });
  checar(recuperado, "arquivo conferido repõe a entrada ausente");

  s.fora = true;
  await p.reload(); await p.waitForSelector("#senha");
  await p.fill("#senha", senha); await p.click("form [type=submit]");
  await ir(p, "#/diario/novo"); await p.waitForSelector("#c-texto");
  const marcador = "Entrada fictícia criada com o cofre offline";
  await p.fill("#c-texto", marcador);
  await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".registro");
  const [linha] = await bruto(p, "diario");
  checar(!!linha?.cifra && !(JSON.stringify(linha).includes(marcador)), "escrita offline persiste cifrada");
  const vazou = await p.evaluate(async ({ nome, marcador }) => {
    const cache = await caches.open(nome);
    for (const pedido of await cache.keys()) {
      if (pedido.url.includes(marcador) || (await (await cache.match(pedido)).text()).includes(marcador)) return true;
    }
    return false;
  }, { nome: ATUAL, marcador });
  checar(!vazou && !a.c.erros.some((erro) => erro.includes(marcador)), "registro não aparece no cache nem nos erros capturados");
  await p.reload(); await p.waitForSelector("#senha");
  await p.fill("#senha", senha); await p.click("form [type=submit]");
  await p.waitForSelector(".registro");
  checar((await p.locator(".corpo").textContent()) === marcador, "cofre relê o registro offline após recarregar");
  await fim(a);
}
await navegador.close();
encerrar("Service worker");
