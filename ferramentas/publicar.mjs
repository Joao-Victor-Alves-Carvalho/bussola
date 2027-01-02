// Build da publicação definitiva. A Cloudflare Pages roda este comando e serve a pasta publicar/.
// Não envia nada para lugar nenhum. Falha se o sw.js não corresponder aos arquivos.
//
//   node ferramentas/publicar.mjs [pasta]     a pasta indicada precisa estar vazia ou não existir
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { montarSite } from "./montar-site.mjs";

const RAIZ = new URL("..", import.meta.url).pathname;
execFileSync(process.execPath, [RAIZ + "ferramentas/carimbar-sw.mjs", "--verificar"], { stdio: "inherit" });
const destino = process.argv[2] ? resolve(process.argv[2]) : RAIZ + "publicar";
if (!process.argv[2]) rmSync(destino, { recursive: true, force: true });
else if (existsSync(destino) && readdirSync(destino).length) { console.error("A pasta indicada não está vazia."); process.exit(1); }
console.log(`Pronto para publicar: ${montarSite(destino)} arquivos em ${destino}`);
