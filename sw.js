// Service worker: deixa o app funcionar sem internet.
// - Código e conteúdo: tenta a rede primeiro (para pegar atualizações) e, sem rede, usa a cópia guardada.
// - Áudios e imagens: usa a cópia guardada primeiro (nunca mudam; o nome do áudio é o hash do roteiro).
// Ao criar um arquivo novo em app/, acrescente-o em ESSENCIAIS.
//
// Este app divide a origem (joao-victor-alves-carvalho.github.io) com outros apps, como a Alexandria,
// e a Cache Storage é compartilhada por toda a origem. Por isso o service worker só lê, grava e apaga
// caches que são comprovadamente da Bússola: os nomes "bussola-v<número>".
// Caches já usados: bussola-v1 (fase 1). Atual: bussola-v2 (correção do isolamento de caches).

const PREFIXO_CACHE = "bussola-v";
const CACHE = PREFIXO_CACHE + "2";
const ehCacheDaBussola = (nome) => new RegExp("^" + PREFIXO_CACHE + "\\d+$").test(nome);
const ESSENCIAIS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "app/estilo.css",
  "app/main.js",
  "app/markdown.js",
  "app/conteudo.js",
  "app/dados.js",
  "app/ui.js",
  "app/telas/inicio.js",
  "app/telas/aprender.js",
  "app/telas/observar.js",
  "app/telas/praticar.js",
  "app/telas/descobrir.js",
  "app/telas/ajuda.js",
  "app/telas/ajustes.js",
  "dados/conteudo.json",
  "imagens/icone.svg",
  "imagens/icone-180.png",
  "imagens/icone-192.png",
  "imagens/icone-512.png"
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENCIAIS.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});

// Apaga só versões antigas da própria Bússola; caches de outros apps da origem ficam intactos.
async function limparCachesAntigos() {
  const nomes = await caches.keys();
  await Promise.all(nomes.filter((n) => ehCacheDaBussola(n) && n !== CACHE).map((n) => caches.delete(n)));
}

self.addEventListener("activate", (ev) => {
  ev.waitUntil(limparCachesAntigos().then(() => self.clients.claim()));
});

// O worker anterior pode recriar o cache antigo numa requisição em andamento durante a troca;
// por isso a limpeza se repete uma vez, no primeiro pedido atendido por este worker.
let limpezaTardia = null;

function redeComLimite(req, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("tempo esgotado")), ms);
    fetch(req, { cache: "no-cache" }).then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
  });
}

// Toda leitura e gravação usa só o cache atual da Bússola (nunca caches.match global, que buscaria
// também nos caches de outros apps da mesma origem).
async function redePrimeiro(req) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await redeComLimite(req, 4000);
    if (resp.ok) cache.put(req, resp.clone());
    return resp;
  } catch (e) {
    const guardada = await cache.match(req, { ignoreSearch: true });
    if (guardada) return guardada;
    if (req.mode === "navigate") return cache.match("index.html");
    throw e;
  }
}

async function cachePrimeiro(req) {
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(req);
  if (guardada) return guardada;
  const resp = await fetch(req);
  if (resp.ok) cache.put(req, resp.clone());
  return resp;
}

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Só atende pedidos dentro do escopo deste app (ex.: /bussola/), nunca os de outros apps da origem.
  if (!req.url.startsWith(self.registration.scope)) return;
  // Pedidos parciais (Range), usados pelo player de áudio, vão direto para a rede/cache do navegador.
  if (req.headers.has("range")) return;
  if (!limpezaTardia) { limpezaTardia = limparCachesAntigos(); ev.waitUntil(limpezaTardia); }
  if (/\/(audio|imagens)\//.test(url.pathname)) ev.respondWith(cachePrimeiro(req));
  else ev.respondWith(redePrimeiro(req));
});
