// Teste de regressão do service worker: isolamento de caches entre apps da mesma origem.
//
// Simula o GitHub Pages, onde vários apps dividem a origem (e a Cache Storage):
//   /bussola/     → este repositório (o sw.js pode ser trocado entre a versão antiga e a atual)
//   /alexandria/  → app fictício com service worker e cache próprios
// e cria caches fictícios de outros apps. Verifica instalação, atualização e modo offline.
//
// Uso: node ferramentas/testar-sw.mjs
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, extname, normalize } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const RAIZ = new URL("..", import.meta.url).pathname;
const PORTA = 8766;
const ORIGEM = `http://localhost:${PORTA}`;

// Versão antiga do sw.js (a que apagava caches alheios), para o teste de atualização e o controle.
const COMMIT_ANTIGO = "ab62918";
const SW_ANTIGO = execSync(`git show ${COMMIT_ANTIGO}:sw.js`, { cwd: RAIZ, encoding: "utf8" });
const SW_ATUAL = readFileSync(RAIZ + "sw.js", "utf8");
let versaoServida = "atual";

const ALEXANDRIA = {
  "index.html": `<!doctype html><meta charset="utf-8"><title>Alexandria</title><h1 id="ok">Alexandria offline ok</h1>
    <script>navigator.serviceWorker.register("sw.js")</script>`,
  "sw.js": `const C = "alexandria-shell-v3";
    self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(["./", "index.html"]))); self.skipWaiting(); });
    self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
    self.addEventListener("fetch", (e) => e.respondWith(caches.open(C).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request))));`
};

const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".mp3": "audio/mpeg" };

const servidor = createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, ORIGEM).pathname);
  const enviar = (corpo, tipo) => { res.writeHead(200, { "Content-Type": tipo, "Cache-Control": "no-store" }); res.end(corpo); };
  if (caminho.startsWith("/alexandria/")) {
    const nome = caminho.slice("/alexandria/".length) || "index.html";
    if (ALEXANDRIA[nome]) return enviar(ALEXANDRIA[nome], TIPOS[extname(nome)]);
  }
  if (caminho.startsWith("/bussola/")) {
    const rel = caminho.slice("/bussola/".length) || "index.html";
    if (rel === "sw.js") return enviar(versaoServida === "antiga" ? SW_ANTIGO : SW_ATUAL, TIPOS[".js"]);
    const arq = normalize(join(RAIZ, rel));
    if (arq.startsWith(RAIZ) && existsSync(arq) && statSync(arq).isFile()) return enviar(readFileSync(arq), TIPOS[extname(arq)] || "application/octet-stream");
  }
  res.writeHead(404); res.end("não encontrado");
});
await new Promise((r) => servidor.listen(PORTA, "127.0.0.1", r));

const falhas = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); console.log((cond ? "  ok  " : "  FALHOU  ") + msg); };

// Caches fictícios de outros apps da mesma origem, com conteúdo para conferir depois.
const CACHES_ALHEIOS = {
  "alexandria-dados-v1": { "/alexandria/dados/livros.json": '{"livros":["Meditações"]}' },
  "workbox-precache-v2-http://localhost/outro-app/": { "/outro-app/index.html": "<h1>outro app</h1>" },
  "meridian-cache": { "/meridian/app.js": "console.log('meridian')" },
  "bussola-teste-preview": { "/bussola-teste/index.html": "<h1>não é da bussola</h1>" } // prefixo parecido, mas não é da Bússola
};

async function criarCachesAlheios(pagina, incluirBussolaV1 = false) {
  await pagina.evaluate(async ({ alheios, incluirBussolaV1 }) => {
    for (const [nome, entradas] of Object.entries(alheios)) {
      const c = await caches.open(nome);
      for (const [url, corpo] of Object.entries(entradas)) await c.put(url, new Response(corpo));
    }
    if (incluirBussolaV1) await (await caches.open("bussola-v1")).put("/bussola/antigo.txt", new Response("versão antiga"));
  }, { alheios: CACHES_ALHEIOS, incluirBussolaV1 });
}

// Fotografia dos caches que NÃO são da Bússola: nome → { url → corpo }.
async function fotografarAlheios(pagina) {
  return pagina.evaluate(async () => {
    const foto = {};
    for (const nome of (await caches.keys()).sort()) {
      if (/^bussola-v\d+$/.test(nome)) continue;
      const c = await caches.open(nome);
      foto[nome] = {};
      for (const req of await c.keys()) foto[nome][req.url] = await (await c.match(req)).text();
    }
    return foto;
  });
}

// Espera uma condição assíncrona na página (waitForFunction não espera Promises: devolve na hora).
async function aguardar(pagina, condicao, arg = null, limite = 15000, descricao = "condição") {
  const fim = Date.now() + limite;
  while (Date.now() < fim) {
    if (await pagina.evaluate(condicao, arg).catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("tempo esgotado esperando: " + descricao);
}

const nomesDeCache = (pagina) => pagina.evaluate(async () => (await caches.keys()).sort());

async function instalarAlexandria(pagina) {
  await pagina.goto(`${ORIGEM}/alexandria/`);
  await pagina.evaluate(() => navigator.serviceWorker.ready);
  await aguardar(pagina, async () => (await caches.has("alexandria-shell-v3")) && (await (await caches.open("alexandria-shell-v3")).keys()).length >= 2, null, 15000, "cache da Alexandria");
}

async function esperarBussola(pagina, cache) {
  await pagina.evaluate(() => navigator.serviceWorker.ready);
  await aguardar(pagina, async (c) => {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg?.active?.state === "activated" && (await caches.has(c)) && !(await caches.has("bussola-v1")) && !!navigator.serviceWorker.controller;
  }, cache, 15000, "Bússola ativa com " + cache);
}

async function conferirOffline(contexto, pagina, rotulo) {
  await contexto.setOffline(true);
  await pagina.goto(`${ORIGEM}/bussola/#/licao/superestimulacao`);
  await pagina.waitForSelector(".corpo h2", { timeout: 10000 });
  ok(true, `${rotulo}: Bússola abre offline`);
  const alex = await contexto.newPage();
  await alex.goto(`${ORIGEM}/alexandria/`);
  ok(await alex.locator("#ok").count() === 1, `${rotulo}: Alexandria abre offline`);
  await alex.close();
  await contexto.setOffline(false);
}

const navegador = await chromium.launch();
try {
  // ---------- 1. Instalação nova (sw atual) com caches alheios já existentes ----------
  console.log("1. Instalação nova");
  {
    versaoServida = "atual";
    const contexto = await navegador.newContext();
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on("pageerror", (e) => erros.push(e.message));
    await instalarAlexandria(pagina);
    await criarCachesAlheios(pagina, true);
    const antes = await fotografarAlheios(pagina);

    await pagina.goto(`${ORIGEM}/bussola/`);
    await pagina.waitForSelector(".grade-pilares");
    await esperarBussola(pagina, "bussola-v2");
    const depois = await fotografarAlheios(pagina);
    const nomes = await nomesDeCache(pagina);

    ok(JSON.stringify(depois) === JSON.stringify(antes), "caches da Alexandria e de outros apps intactos (nomes e conteúdo)");
    ok(nomes.includes("alexandria-shell-v3") && nomes.includes("bussola-teste-preview"), "cache de prefixo parecido (bussola-teste-preview) preservado");
    ok(!nomes.includes("bussola-v1"), "cache antigo bussola-v1 removido");
    const entradas = await pagina.evaluate(async () => (await (await caches.open("bussola-v2")).keys()).map((r) => new URL(r.url).pathname));
    ok(entradas.includes("/bussola/dados/conteudo.json") && entradas.every((p) => p.startsWith("/bussola/")), "bussola-v2 guarda só arquivos da Bússola");
    const escopo = await pagina.evaluate(async () => (await navigator.serviceWorker.getRegistration()).scope);
    ok(escopo === `${ORIGEM}/bussola/`, "service worker registrado só no escopo /bussola/");
    await conferirOffline(contexto, pagina, "instalação");
    ok(erros.length === 0, "sem erros na página" + (erros.length ? ": " + erros.join(" | ") : ""));
    await contexto.close();
  }

  // ---------- 2. Atualização da versão antiga para a atual, preservando os dados pessoais ----------
  console.log("2. Atualização (bussola-v1 → bussola-v2)");
  {
    versaoServida = "antiga";
    const contexto = await navegador.newContext();
    const pagina = await contexto.newPage();
    await pagina.goto(`${ORIGEM}/bussola/`);
    await pagina.waitForSelector(".grade-pilares");
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    await aguardar(pagina, async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated" && (await caches.has("bussola-v1")), null, 15000, "versão antiga ativa");

    // Dados pessoais e armazenamento local antes da atualização.
    await pagina.goto(`${ORIGEM}/bussola/#/licao/pas-does`);
    await pagina.waitForSelector(".corpo");
    await pagina.locator(".pergunta").first().locator("summary").click();
    await pagina.locator("#r0").fill("Reflexão que precisa sobreviver à atualização.");
    await pagina.locator('[data-salvar="0"]').click();
    await pagina.waitForSelector(".resposta");
    await pagina.locator("[data-concluir]").click();
    await pagina.waitForFunction(() => document.querySelector("[data-concluir]").textContent.includes("Concluída"));
    await pagina.evaluate(() => localStorage.setItem("teste-preferencia", "mantida"));

    // Outros apps instalados depois (a versão antiga já rodou o activate dela).
    await instalarAlexandria(pagina);
    await criarCachesAlheios(pagina);
    const antes = await fotografarAlheios(pagina);

    versaoServida = "atual";
    await pagina.goto(`${ORIGEM}/bussola/`);
    await pagina.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await esperarBussola(pagina, "bussola-v2");
    const ativo = await pagina.evaluate(async () => (await navigator.serviceWorker.getRegistration()).active.scriptURL);
    ok(ativo.endsWith("/bussola/sw.js"), "nova versão do service worker ativa");
    ok(JSON.stringify(await fotografarAlheios(pagina)) === JSON.stringify(antes), "atualização não toca em caches de outros apps");
    await pagina.goto(`${ORIGEM}/bussola/#/praticar`);
    await pagina.waitForSelector("main h1");
    await pagina.waitForTimeout(300);
    ok(!(await nomesDeCache(pagina)).includes("bussola-v1"), "atualização remove o bussola-v1 (inclusive se recriado durante a troca)");

    ok(await pagina.evaluate(() => localStorage.getItem("teste-preferencia")) === "mantida", "localStorage preservado");
    await pagina.goto(`${ORIGEM}/bussola/#/observar`);
    await pagina.waitForSelector(".entrada");
    ok((await pagina.locator(".entrada").innerText()).includes("sobreviver à atualização"), "reflexões (IndexedDB) preservadas");
    await pagina.goto(`${ORIGEM}/bussola/#/aprender/sensibilidade-energia`);
    await pagina.waitForSelector(".item-licao");
    ok(await pagina.locator(".item-licao.feita").count() === 1, "progresso das lições preservado");
    await conferirOffline(contexto, pagina, "atualização");
    await contexto.close();
  }

  // ---------- 3. Controle: a versão antiga reproduz o problema (prova que o teste o detecta) ----------
  console.log("3. Controle com a versão antiga");
  {
    versaoServida = "antiga";
    const contexto = await navegador.newContext();
    const pagina = await contexto.newPage();
    await instalarAlexandria(pagina);
    await criarCachesAlheios(pagina);
    await pagina.goto(`${ORIGEM}/bussola/`);
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    await aguardar(pagina, async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated", null, 15000, "versão antiga ativa")
      .catch(() => {});
    const nomes = await nomesDeCache(pagina);
    ok(!nomes.includes("alexandria-shell-v3") && !nomes.includes("meridian-cache"), "versão antiga apaga caches alheios (problema reproduzido)");
    await contexto.close();
    versaoServida = "atual";
  }
} finally {
  await navegador.close();
  servidor.close();
}

if (falhas.length) { console.log(`\n${falhas.length} falha(s).`); process.exit(1); }
console.log("\nTudo certo.");
