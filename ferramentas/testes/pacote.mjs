// Site definitivo (padrão) ou pacote de teste (argumento "teste") numa origem HTTPS exclusiva, com os cabeçalhos do próprio pacote e uma hospedagem que redireciona
// /index.html para a raiz. Certificado local, gerado na hora.
import { execFileSync, execSync } from "node:child_process";
import { createServer } from "node:https";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { RAIZ, versao, servir, pw, MOTOR, contexto, checar, secao, encerrar, aguardar, ir, bruto, criarSenha, importar } from "./apoio.mjs";

const d = mkdtempSync(join(tmpdir(), "mnemosyne-zip-"));
const TESTE = process.argv[2] === "teste";
const site = join(d, "site");
if (TESTE) {
  execFileSync("python3", ["-I", "-m", "zipfile", "-e", RAIZ + "pacotes/mnemosyne-teste.zip", d]);
  execSync("sha256sum -c --quiet SHA256SUMS", { cwd: d });
} else execFileSync(process.execPath, [RAIZ + "ferramentas/publicar.mjs", site], { stdio: "ignore" });
execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout k.pem -out c.pem -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost`, { cwd: d, stdio: "ignore" });

const cabecalhos = Object.fromEntries(readFileSync(join(site, "_headers"), "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain" };
let fora = false;
const http = createServer({ key: readFileSync(join(d, "k.pem")), cert: readFileSync(join(d, "c.pem")) }, (req, res) => {
  if (fora) { req.socket.destroy(); return; }
  const caminho = new URL(req.url, "https://x").pathname;
  if (caminho === "/index.html") { res.writeHead(308, { ...cabecalhos, location: "/" }); res.end(); return; }
  const arq = join(site, caminho === "/" ? "index.html" : caminho);
  if (!existsSync(arq) || caminho === "/_headers") { res.writeHead(404, { ...cabecalhos, "content-type": TIPOS[".html"] }); res.end(readFileSync(join(site, "404.html"))); return; }
  res.writeHead(200, { ...cabecalhos, "content-type": TIPOS[extname(arq)] || "application/octet-stream" });
  res.end(readFileSync(arq));
});
await new Promise((r) => http.listen(0, "127.0.0.1", r));
// ENDERECO testa o mesmo roteiro em outro servidor, por exemplo o simulador da Cloudflare (wrangler pages dev).
const BASE = process.env.ENDERECO || `https://localhost:${http.address().port}/`;

const navegador = await pw[MOTOR].launch(MOTOR === "chromium" ? { args: ["--ignore-certificate-errors"] } : {});
const c = await contexto(navegador, { serviceWorkers: "allow", ignoreHTTPSErrors: true });
const p = await c.newPage();
const rede = async (ligada) => { fora = !ligada; if (process.env.ENDERECO) await c.setOffline(!ligada); };

secao("Origem HTTPS exclusiva");
await p.goto(BASE); await p.waitForSelector(".cartao-modulo");
checar(await p.evaluate(() => isSecureContext && location.pathname === "/"), "abre por HTTPS, na raiz");
checar((await p.locator("#avisos-fixos").textContent()).includes("Versão de teste") === TESTE, TESTE ? "avisa que é versão de teste" : "não traz a marca de teste");
{
  const r = await c.request.get(BASE), h = r.headers();
  checar(h["content-security-policy"]?.includes("frame-ancestors 'none'") && !!h["strict-transport-security"] && h["x-content-type-options"] === "nosniff" && h["cache-control"] === "no-cache", "cabeçalhos de segurança chegam na resposta", h);
  checar((await c.request.get(BASE + "app/nao-existe.js")).status() === 404, "arquivo que não existe responde 404, e não a página inicial");
}
await ir(p, "#/diario/novo"); await p.waitForSelector("#c-texto");
await p.fill("#c-texto", "Registro fictício sem cofre"); await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".registro");
checar((await bruto(p, "diario"))[0].texto === "Registro fictício sem cofre", "escreve sem criar senha: o cofre é opcional");

await aguardar(async () => p.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated" && !!navigator.serviceWorker.controller), "service worker ativo");
checar(true, "service worker instala com os cabeçalhos do pacote e o redirecionamento de index.html");
await rede(false);
await p.goto("about:blank"); await p.goto(BASE + "#/diario"); await p.waitForSelector(".item");
checar((await p.locator(".item").textContent()).includes("sem cofre"), "abre pela raiz e lê sem rede");
await p.goto("about:blank"); await p.goto(BASE + "index.html#/diario"); await p.waitForSelector(".item");
checar(true, "abre por index.html sem rede");
await rede(true);

await ir(p, "#/cofre"); await p.waitForSelector("#senha1");
checar((await p.locator("#tela").textContent()).includes("opcional neste endereço"), "a tela explica que a senha é opcional");
await criarSenha(p, "senha fictícia do pacote");
checar((await bruto(p, "diario")).every((r) => r.cifra), "quem quiser pode ligar o cofre, e o registro anterior é cifrado");

secao("Bússola no endereço atual");
{
  // A Bússola publicada, com dados fictícios, em outra origem. Só o arquivo de backup passa de um lado para o outro.
  const s = await servir({ "/bussola/": versao("a5bf589") });
  const cb = await contexto(navegador), b = await cb.newPage();
  await b.goto(s.url + "/bussola/#/licao/pas-does"); await b.waitForSelector(".corpo");
  await b.locator(".responder summary").first().click(); await b.fill("#r0", "Resposta fictícia da Bússola"); await b.click('[data-salvar="0"]'); await b.waitForSelector(".resposta");
  await ir(b, "#/ajustes"); await b.waitForSelector("[data-exportar]");
  const [baixado] = await Promise.all([b.waitForEvent("download"), b.click("[data-exportar]")]);
  const arq = join(d, "bussola.json"); await baixado.saveAs(arq);
  const antes = JSON.stringify(await bruto(b));
  await ir(p, "#/ajustes"); await p.waitForSelector("[data-importar]"); await importar(p, arq);
  checar((await bruto(p, "diario")).length === 2, "a origem nova recebe o backup da Bússola e mantém o que já tinha");
  await b.reload(); await b.waitForSelector(".grade-pilares, #tela h1");
  checar(JSON.stringify(await bruto(b)) === antes, "a Bússola continua abrindo no endereço dela, com os mesmos dados");
  await cb.close(); await s.fechar();
}
const violacoes = c.erros.filter((e) => !/Failed to load resource|ERR_/.test(e));
checar(!violacoes.length, "sem erros no console nem bloqueios da política de segurança", violacoes.slice(0, 3));
checar(!c.externos.filter((u) => !u.startsWith(BASE) && u !== "about:blank").length, "nenhuma chamada para fora");
await navegador.close(); http.closeAllConnections(); http.close();
encerrar(TESTE ? "Pacote de teste" : "Site definitivo");
