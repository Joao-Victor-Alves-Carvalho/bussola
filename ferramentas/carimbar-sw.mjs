// Grava em sw.js a lista dos arquivos do app com o SHA-256 de cada um.
// O service worker só instala uma versão se todos os arquivos recebidos baterem com a lista.
//
//   node ferramentas/carimbar-sw.mjs             atualiza a lista
//   node ferramentas/carimbar-sw.mjs --nova      atualiza a lista e soma 1 ao número (uma vez por publicação)
//   node ferramentas/carimbar-sw.mjs --verificar falha se a lista estiver velha ou o número já foi publicado
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";

const RAIZ = new URL("..", import.meta.url).pathname;
const andar = (pasta) => readdirSync(RAIZ + pasta).flatMap((f) => {
  const p = `${pasta}/${f}`;
  return statSync(RAIZ + p).isDirectory() ? andar(p) : [p];
});
// Fora do offline: arquivos da identidade que nenhuma tela usa.
const FORA = /^renaissance\/(icons\/|renaissance\.lock\.json|css\/tema\.css|fonts\/.*\.txt|marca\/(logotipo|icon\.svg|simbolo|manifest\.partial))/;
const arquivos = ["index.html", "manifest.webmanifest", "dados/conteudo.json", ...andar("app"), ...andar("renaissance")].filter((f) => !FORA.test(f)).sort();
const lista = Object.fromEntries(arquivos.map((f) => [f, createHash("sha256").update(readFileSync(RAIZ + f)).digest("hex")]));

const antes = readFileSync(RAIZ + "sw.js", "utf8");
let sw = antes.replace(/const ESSENCIAIS = \{[\s\S]*?\n};/, `const ESSENCIAIS = ${JSON.stringify(lista, null, 2)};`);
if (process.argv.includes("--nova")) sw = sw.replace(/const VERSAO = (\d+);/, (_, n) => `const VERSAO = ${Number(n) + 1};`);

if (process.argv.includes("--verificar")) {
  const erros = [];
  if (sw !== antes) erros.push("A lista de arquivos em sw.js está velha. Rode: node ferramentas/carimbar-sw.mjs");
  const numero = (t) => Number((t.match(/const VERSAO = (\d+);/) || t.match(/PREFIXO_CACHE \+ "(\d+)"/) || [])[1]);
  // main publica a Bússola (GitHub Pages); producao publica a Mnemosyne (Cloudflare Pages).
  for (const ramo of ["main", "producao"]) {
    let publicado = "";
    try { publicado = execSync(`git show origin/${ramo}:sw.js`, { cwd: RAIZ, stdio: ["ignore", "pipe", "ignore"] }).toString(); } catch (e) { console.log(`Aviso: origin/${ramo} indisponível; o número não foi comparado com ela.`); }
    if (publicado && publicado !== antes && !(numero(antes) > numero(publicado))) erros.push(`sw.js mudou, mas o número ${numero(antes)} já foi publicado em ${ramo}. Rode com --nova.`);
  }
  if (erros.length) { console.error(erros.join("\n")); process.exit(1); }
  console.log(`sw.js em dia: versão ${numero(antes)}, ${arquivos.length} arquivos.`);
} else {
  writeFileSync(RAIZ + "sw.js", sw);
  console.log(`sw.js: ${arquivos.length} arquivos, ${(arquivos.reduce((n, f) => n + statSync(RAIZ + f).size, 0) / 1024).toFixed(0)} KB.`);
}
