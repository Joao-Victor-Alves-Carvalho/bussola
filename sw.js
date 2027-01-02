// Service worker: deixa o aplicativo funcionar sem internet.
//
// - Os arquivos do app vêm sempre do cache desta versão. Assim a tela nunca mistura código de duas versões.
// - Uma versão nova é baixada inteira e conferida por SHA-256; se algo não bater, ela não instala.
// - Versão nova espera. Só assume quando a pessoa toca em Atualizar ou fecha todas as abas.
// - A lista ESSENCIAIS e o número são cuidados por ferramentas/carimbar-sw.mjs.
//
// A Cache Storage é compartilhada por toda a origem, e este endereço pode ser dividido com outros apps.
// Por isso o service worker só lê, grava e apaga caches comprovadamente seus: "bussola-v<número>".
// O nome continua "bussola" porque é a identidade técnica da instalação, não a marca.
// Já publicados: 1 (fase 1) e 2 (isolamento de caches). Nunca volte a um número anterior.

const VERSAO = 4;
const PREFIXO_CACHE = "bussola-v";
const CACHE = PREFIXO_CACHE + VERSAO;
const ESSENCIAIS = {
  "app/backup.js": "18dfdc40360ac5d560f5c45a7257ecb1b08cca26b9f3e81684c875c73c9f78bb",
  "app/cofre.js": "70641ce8f5af06a879ab16f3bb53ee1436195c039ad9327c202f00518712b248",
  "app/conteudo.js": "0c56b14b880789c7f2a4cad11c243e1eeb897f8d7d15f5ac245048c2be7539d6",
  "app/dados.js": "1bbd97d24aa19960a7c919f63bf6dd4a3f1350f28c351e90bda8b851f187880d",
  "app/estilo.css": "08b7b8d3dc847717cf5e6dcdb38b15d54dfe3f6126fdce18847457e47c3c8c7a",
  "app/formulario.js": "0b20a8e7865f86903a99ff86e3ead2d77bcfc18a0307e55a4da5a88d3706581d",
  "app/icones.js": "7a2bedd5cca641780eac7dd3aa91dea2ce9ee82afb71cfeca24ece23aaa427d3",
  "app/main.js": "872b3c8203d0063e2fe75ead785ca15aa191af8fbe3c307b920810c67dacbd79",
  "app/markdown.js": "228029108fb93c0949bf752c53e80642b1d5928941a4012ef2c8ab35dbabb628",
  "app/modulos.js": "7817bd6eedf318e18f72736d5613c9448e8d367883c753c5e20ba713227b3944",
  "app/origem.js": "2c8f0e3a114b11be97cd37e6150a66928b8e9a2f5612a2293ad55d034192c91a",
  "app/registros.js": "3b3468ff738eb92c74552e4b705195386bed021ef3b27a4d2f2bbd35350a1ca0",
  "app/telas/ajuda.js": "bc4e60b9095e31ab5051018a9cca65a32ae21e339b27ba0a53f60a65f4ce95fc",
  "app/telas/ajustes.js": "8e94561df64e2b83acb3b1cab32c7ff621d874e6ca8c97b706c8a119bb5912fe",
  "app/telas/aprender.js": "957698b8af175e15ff4a2800f391ac81d44771f38c9813d0cb8e65b5fd5cf9e1",
  "app/telas/cofre.js": "d3d58653429a97cd0d1d61406cc4559b67ac86c3f63190be8c31f7b4b8049a0e",
  "app/telas/descobrir.js": "f7d1abdca6f22bac60e8040aa9a9608d359d43315c2b67bbe7a66b225f21b84f",
  "app/telas/inicio.js": "9162daf2ec5b1a3834122cfd03524c05c6a1b9945f7d096bd5b142182d6c9948",
  "app/telas/linha.js": "8cb7737735ba20408c12c1c574fb3182a055a1d29f2925f7db90c451bf237cf5",
  "app/telas/mais.js": "751086f903309228624e4a36c0a566074cbec52dcd21d2e261d28054d016fc18",
  "app/telas/modulo.js": "3228ea3aeda4d4000d0140ec8aea5b2be6e7c38b3481fe5290e4e508f68bd604",
  "app/telas/praticar.js": "9eb2c9c153aee1e99267620785ea2b7d2c5e9281efb05e6ae80477e878c459b7",
  "app/telas/revisoes.js": "4e32addae2e0968e74de49d5f1fa3a34bb5080ee7201f2f702f9cdb5cc2defc8",
  "app/ui.js": "28ddf2dc0885f34ba5c2c2e7bc2a7f83ca44ec91a8fa15d60497e113f19fe6a6",
  "app/versao.js": "f41094f5ea00ede086e41d99df66de52a606d781854df1e1de7990ff9c4b9150",
  "dados/conteudo.json": "6073080e5445f20abf684de465dc6e1534aa12ad85dee425bf77572eab1c3500",
  "index.html": "e2e572fa7fdee6a451c0a7d730a41b0bd0f48fc4c3d983aaec5b4f2b458eda4b",
  "manifest.webmanifest": "e530edb907ae1f0035bc268e61726ad4ce70598d0dc03515f0fa4cf3fe9b7e4e",
  "renaissance/css/renaissance.css": "6c9fda14cdc048b0be72f48ab7891b3f07b735b35d45ad1b8b6ad4390b97ef74",
  "renaissance/fonts/hanken-grotesk-latin-ext-wght-normal.woff2": "12dadddaad87f0defcabe04e2ec1b536399a05d9cce84c3aa584efd47630fb0d",
  "renaissance/fonts/hanken-grotesk-latin-wght-italic.woff2": "eb56a40afa7bd2066ecd485c94d7970bfdda2b3f65f68fddeec41dde6d9e9783",
  "renaissance/fonts/hanken-grotesk-latin-wght-normal.woff2": "d13336905b9d4300fcc457ec86a8d1ae52b64ee16fa9e208c6e81e061af51c85",
  "renaissance/fonts/ibm-plex-mono-latin-400-normal.woff2": "8e78b2a9c6e08d97f5a6b1a8a3d1fd6859ee314e52eb23e5097e108e41128dbc",
  "renaissance/fonts/ibm-plex-mono-latin-500-normal.woff2": "4ae77c15808b998b83d3927645b467fd8e6da04a11394f33477a37dac67a99fd",
  "renaissance/fonts/ibm-plex-mono-latin-ext-400-normal.woff2": "3deb4459db7f875e541348cb8419d8d83ff873bfdc7d6bd5b66162c7a1202016",
  "renaissance/fonts/marcellus-latin-400-normal.woff2": "12cb13cfecccc112cbfea843c3cc485bab95f9918340b8eddb0c546b98a9ee62",
  "renaissance/fonts/marcellus-latin-ext-400-normal.woff2": "7ad1ddc1b3f26e572b160283fdb85ff681761ab85305aeb765a44393e57daa41",
  "renaissance/js/renaissance.js": "6419943e5d6433383e42363b57f43e93a13ef884696a919e9255875556c4ccf2",
  "renaissance/marca/apple-touch-icon.png": "e8b7e5cbf48dfd181ddb94157bc6a99658946f77db4916935aee4b973663eed8",
  "renaissance/marca/favicon-32.png": "4894fcbabb92085f24605c1aaf20e3dd5e0280083fc5ef35d7d3e1ea4ddd6de7",
  "renaissance/marca/favicon.svg": "8b381c11a66c690715c14ab1beb45976dffc04b760f5a2199dc077b13eaf6f43",
  "renaissance/marca/icon-192.png": "cca10a073923d53ec8ad0ff8bde9e975eb0876bb1b007217c125f0c1a282d5fc",
  "renaissance/marca/icon-512.png": "ec8369a30afe42a5c928cbb30c6341b724c42f1439803c3d32c824eae303b0a7",
  "renaissance/marca/maskable-192.png": "be9f3ea8e9be2a04b1f8e64a1de9402a11a70e3175b9055d8e582e2085d4cbe9",
  "renaissance/marca/maskable-512.png": "c372927e585920d8793324b53e2c10b395ea4fd2ff7e954a242f4412bc80e662",
  "renaissance/marca/monochrome-512.png": "a70e2ef51b4e5353273f2681a19cacdcac36bb2a999faf8da858696b47314bba"
};

function numeroDoCache(nome) {
  const m = new RegExp("^" + PREFIXO_CACHE + "(\\d+)$").exec(nome);
  return m ? Number(m[1]) : null;
}

const enderecoDe = (arquivo) => new URL(arquivo, self.registration.scope).href;

async function buscarConferido(arquivo) {
  // Algumas hospedagens redirecionam index.html para a pasta. O navegador recusa uma resposta redirecionada ao abrir
  // a página, por isso o arquivo é pedido pela pasta e a marca de redirecionamento é retirada.
  const pedido = arquivo === "index.html" ? self.registration.scope : enderecoDe(arquivo);
  let resp = await fetch(new Request(pedido, { cache: "no-store" }));
  if (resp.redirected) resp = new Response(await resp.blob(), { status: resp.status, headers: { "content-type": resp.headers.get("content-type") || "" } });
  if (!resp.ok) throw new Error(`${arquivo}: ${resp.status}`);
  const soma = await crypto.subtle.digest("SHA-256", await resp.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(soma), (b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== ESSENCIAIS[arquivo]) throw new Error(`${arquivo}: conteúdo diferente do esperado`);
  return resp;
}

async function completarCache() {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.keys(ESSENCIAIS).map(async (arquivo) => {
    if (await cache.match(enderecoDe(arquivo))) return;
    await cache.put(enderecoDe(arquivo), await buscarConferido(arquivo));
  }));
}

self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => {
    await caches.delete(CACHE); // sobra de uma instalação interrompida; o nome é desta versão
    await completarCache();
    // As versões 1 e 2 apagam qualquer cache da família que não seja o delas, inclusive este em espera.
    // Vindo delas, assume já. O código daquelas versões busca a rede primeiro, então não há mistura.
    const nomes = await caches.keys();
    if (nomes.some((n) => [1, 2].includes(numeroDoCache(n)))) await self.skipWaiting();
  })());
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil((async () => {
    await completarCache().catch(() => {}); // a versão 2 pode ter apagado algo no meio da troca
    // Só números menores: uma versão mais nova em espera não é tocada.
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => { const v = numeroDoCache(n); return v !== null && v < VERSAO; }).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (ev) => { if (ev.data === "atualizar") self.skipWaiting(); });

async function responderApp(arquivo) {
  const cache = await caches.open(CACHE);
  const endereco = enderecoDe(arquivo);
  const guardado = await cache.match(endereco);
  if (guardado) return guardado;
  const resp = await buscarConferido(arquivo);
  await cache.put(endereco, resp.clone()).catch(() => {});
  return resp;
}

// Áudios: o nome é o hash do roteiro, então nunca mudam.
async function responderAudio(req) {
  const cache = await caches.open(CACHE);
  const guardado = await cache.match(req);
  if (guardado) return guardado;
  const resp = await fetch(req);
  if (resp.status === 200) await cache.put(req, resp.clone());
  return resp;
}

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const escopo = self.registration.scope;
  // Só atende pedidos dentro do escopo deste app, nunca os de outros apps da origem.
  if (!req.url.startsWith(escopo)) return;
  // Pedidos parciais (Range), do tocador de áudio, vão direto para a rede.
  if (req.headers.has("range")) return;
  const caminho = new URL(req.url).pathname.slice(new URL(escopo).pathname.length);
  const arquivo = caminho === "" ? "index.html" : caminho;
  if (Object.hasOwn(ESSENCIAIS, arquivo)) ev.respondWith(responderApp(arquivo));
  else if (caminho.startsWith("audio/")) ev.respondWith(responderAudio(req));
});
