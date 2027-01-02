// Junta em uma pasta só os arquivos que vão para a hospedagem. Usado por publicar.mjs (definitivo) e empacotar.mjs (teste).
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const RAIZ = new URL("..", import.meta.url).pathname;
const PAGINA_404 = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Página não encontrada</title><link rel="stylesheet" href="/renaissance/css/renaissance.css"></head>
<body class="ren-root"><main class="ren-main"><h1>Página não encontrada</h1><p><a href="/">Abrir a Mnemosyne</a></p></main></body></html>
`;

export function montarSite(site, { teste = false } = {}) {
  const fonte = mkdtempSync(join(tmpdir(), "mnemosyne-fonte-"));
  for (const f of ["app", "dados", "renaissance", "index.html", "manifest.webmanifest", "sw.js", "ferramentas/carimbar-sw.mjs"]) cpSync(RAIZ + f, join(fonte, f), { recursive: true });
  if (teste) {
    // Marca como teste e refaz a lista conferida do service worker. O site definitivo vai exatamente como está no repositório.
    writeFileSync(join(fonte, "app/versao.js"), readFileSync(join(fonte, "app/versao.js"), "utf8").replace(/VERSAO = "([^"]+)"/, 'VERSAO = "$1-teste"'));
    const manifesto = JSON.parse(readFileSync(join(fonte, "manifest.webmanifest"), "utf8"));
    Object.assign(manifesto, { name: "Mnemosyne (teste)", short_name: "Mnemosyne teste" });
    writeFileSync(join(fonte, "manifest.webmanifest"), JSON.stringify(manifesto, null, 2) + "\n");
    execFileSync(process.execPath, [join(fonte, "ferramentas/carimbar-sw.mjs")], { stdio: "ignore" });
  }

  // Só entram os arquivos da lista do service worker, ele próprio e as licenças das fontes.
  const sw = readFileSync(join(fonte, "sw.js"), "utf8");
  const lista = [...sw.matchAll(/^ {2}"([^"]+)": "[0-9a-f]{64}"/gm)].map((m) => m[1]);
  const licencas = readdirSync(join(fonte, "renaissance/fonts")).filter((f) => f.endsWith(".txt")).map((f) => "renaissance/fonts/" + f);
  const arquivos = ["sw.js", ...lista, ...licencas];
  for (const f of arquivos) { mkdirSync(dirname(join(site, f)), { recursive: true }); cpSync(join(fonte, f), join(site, f)); }

  // Sem uma 404.html, a Cloudflare responde com o index.html e código 200 para qualquer arquivo que falte.
  writeFileSync(join(site, "404.html"), PAGINA_404);

  // Cabeçalhos no formato de Cloudflare Pages e Netlify. A política repete a do index.html e acrescenta o que só vale em cabeçalho.
  const csp = readFileSync(join(fonte, "index.html"), "utf8").match(/Content-Security-Policy" content="([^"]+)"/)[1];
  writeFileSync(join(site, "_headers"), `/*
  Content-Security-Policy: ${csp}; frame-ancestors 'none'
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-cache
`);
  return arquivos.length + 2;
}
