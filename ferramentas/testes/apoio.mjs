// Apoio dos testes: servidor local, navegador e verificações. Todos os dados são fictícios.
// NAVEGADOR=webkit troca o motor (usado na integração contínua). O padrão é o Chromium.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { execSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";

const require = createRequire(import.meta.url);
function carregarPlaywright() {
  for (const nome of ["playwright", "@playwright/test"]) { try { return require(nome); } catch (e) { /* tenta o próximo */ } }
  return require(join(execSync("npm root -g").toString().trim(), "playwright"));
}
export const pw = carregarPlaywright();
export const MOTOR = process.env.NAVEGADOR || "chromium";
export const abrirNavegador = () => pw[MOTOR].launch();
export const RAIZ = new URL("../..", import.meta.url).pathname;

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

// Cada chamada é uma origem nova (porta livre). pastas: { "/prefixo/": diretório }, que podem ser trocadas em uso.
export async function servir(pastas) {
  const s = { pastas, fora: false, trocas: new Map() };
  const http = createServer((req, res) => {
    if (s.fora) { req.socket.destroy(); return; }
    const caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const prefixo = Object.keys(s.pastas).sort((a, b) => b.length - a.length).find((p) => caminho.startsWith(p));
    let arq = prefixo && join(s.pastas[prefixo], normalize("/" + caminho.slice(prefixo.length)));
    if (arq && caminho.endsWith("/")) arq = join(arq, "index.html");
    const trocado = s.trocas.get(caminho);
    if (trocado == null && (!arq || !existsSync(arq))) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TIPOS[caminho.endsWith("/") ? ".html" : extname(arq || caminho)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(trocado ?? readFileSync(arq));
  });
  await new Promise((r) => http.listen(0, "127.0.0.1", r));
  s.url = `http://localhost:${http.address().port}`;
  s.fechar = () => { http.closeAllConnections(); return new Promise((r) => http.close(r)); };
  return s;
}

// Versão publicada do app, tirada do histórico do Git.
export function versao(commit) {
  const pasta = mkdtempSync(join(tmpdir(), "mnemosyne-teste-"));
  execSync(`git -C "${RAIZ}" archive ${commit} | tar -x -C "${pasta}"`, { shell: "/bin/bash" });
  return pasta;
}

// Uma versão futura: cópia deste código com outro número e uma mudança visível.
export function futura() {
  const d = mkdtempSync(join(tmpdir(), "mnemosyne-futura-"));
  for (const f of ["app", "dados", "renaissance", "ferramentas", "index.html", "manifest.webmanifest", "sw.js"]) cpSync(RAIZ + f, join(d, f), { recursive: true });
  writeFileSync(join(d, "app/versao.js"), 'export const VERSAO = "9.9.9";\n');
  execSync("node ferramentas/carimbar-sw.mjs --nova", { cwd: d });
  return d;
}

let falhas = 0, total = 0;
export function checar(ok, nome, detalhe = "") {
  total++;
  if (!ok) falhas++;
  console.log(`${ok ? "ok   " : "FALHA"} ${nome}${!ok && detalhe !== "" ? ` (${typeof detalhe === "string" ? detalhe : JSON.stringify(detalhe)})` : ""}`);
}
export const secao = (t) => console.log(`\n== ${t}`);
export function encerrar(nome) {
  console.log(`\n${nome} [${MOTOR}]: ${total - falhas}/${total} verificações passaram.`);
  process.exit(falhas ? 1 : 0);
}

// Espera uma condição. waitForFunction não aguarda funções assíncronas, por isso o laço aqui.
export async function aguardar(fn, oQue = "condição", ms = 15000) {
  const fim = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => false);
    if (v) return v;
    if (Date.now() > fim) throw new Error("Tempo esgotado: " + oQue);
    await new Promise((r) => setTimeout(r, 60));
  }
}

// Contexto sem service worker, a não ser quando o teste é sobre ele.
export async function contexto(navegador, opcoes = {}) {
  const c = await navegador.newContext({ serviceWorkers: "block", locale: "pt-BR", timezoneId: "America/Sao_Paulo", ...opcoes });
  c.erros = [];
  c.externos = [];
  c.on("page", (p) => {
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => c.erros.push("pageerror: " + e.message));
    p.on("console", (m) => { if (m.type() === "error") c.erros.push("console: " + m.text()); });
    p.on("request", (r) => { if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) c.externos.push(r.url()); });
  });
  return c;
}

export async function ir(p, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForTimeout(150);
}

// Conteúdo bruto do IndexedDB, como outro app da mesma origem o veria.
export const bruto = (p, loja) => p.evaluate((l) => new Promise((ok, erro) => {
  const r = indexedDB.open("bussola");
  r.onerror = () => erro(r.error);
  r.onsuccess = () => {
    const db = r.result;
    const nomes = l ? [l] : [...db.objectStoreNames];
    const tx = db.transaction(nomes), saida = {};
    for (const n of nomes) tx.objectStore(n).getAll().onsuccess = (ev) => { saida[n] = ev.target.result; };
    tx.oncomplete = () => { db.close(); ok(l ? saida[l] : saida); };
  };
}), loja);

export async function criarSenha(p, senha) {
  await p.fill("#senha1", senha);
  await p.fill("#senha2", senha);
  await p.click("form [type=submit]");
  const codigo = (await p.locator("[data-codigo]").textContent({ timeout: 30000 })).trim();
  await p.check("#guardei");
  await p.click("dialog button");
  await p.locator("dialog").waitFor({ state: "detached" });
  return codigo;
}
export async function baixar(p, senha = null) {
  await p.click("[data-exportar]");
  if (senha) { await p.fill("#bk1", senha); await p.fill("#bk2", senha); } else await p.uncheck("#com-senha");
  const [d] = await Promise.all([p.waitForEvent("download", { timeout: 30000 }), p.click("dialog .ren-button--primary")]);
  const caminho = join(mkdtempSync(join(tmpdir(), "mnemosyne-bk-")), d.suggestedFilename());
  await d.saveAs(caminho);
  return caminho;
}
export async function importar(p, arquivo, { modo = "juntar", senha = null, trazer = false } = {}) {
  await p.setInputFiles("[data-importar]", arquivo);
  if (senha) { await p.fill("#bks", senha); await p.click("dialog .ren-button--primary"); }
  await p.locator("[name=modo]").first().waitFor({ timeout: 30000 });
  await p.check(`[name=modo][value=${modo}]`);
  if (trazer) await p.check("#trazer");
  await p.click("dialog .ren-button--primary");
  const r = await p.locator("[data-resultado]").textContent({ timeout: 30000 });
  await p.click("dialog button");
  await p.locator("dialog").waitFor({ state: "detached" });
  return r;
}
