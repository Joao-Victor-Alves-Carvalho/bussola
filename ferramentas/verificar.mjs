// Verificações sem navegador: conteúdo em dia, identidade íntegra, service worker carimbado e nenhum endereço externo no código.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
const RAIZ = new URL("..", import.meta.url).pathname;
const erros = [];
const ler = (f) => readFileSync(RAIZ + f);

const trava = JSON.parse(ler("renaissance/renaissance.lock.json"));
for (const [f, soma] of Object.entries(trava.arquivos)) {
  if (createHash("sha256").update(ler("renaissance/" + f)).digest("hex") !== soma) erros.push(`renaissance/${f} foi alterado: atualize pelo script oficial do renaissance-design.`);
}

const andar = (p) => readdirSync(RAIZ + p).flatMap((f) => (statSync(`${RAIZ}${p}/${f}`).isDirectory() ? andar(`${p}/${f}`) : [`${p}/${f}`]));
for (const f of ["index.html", "sw.js", ...andar("app")]) {
  const t = ler(f).toString();
  for (const u of t.match(/https?:\/\/[^\s"'`<)]+/g) || []) {
    // Só links que a pessoa escolhe abrir, na tela de ajuda.
    if (!(f === "app/telas/ajuda.js" && /cvv\.org\.br|cadastro\.cfp\.org\.br/.test(u))) erros.push(`${f}: endereço externo ${u}`);
  }
  if (/\beval\(|new Function\(|localStorage|sessionStorage/.test(t)) erros.push(`${f}: uso não permitido (eval, localStorage ou sessionStorage)`);
}

const antes = ler("dados/conteudo.json").toString();
execFileSync(process.execPath, [RAIZ + "ferramentas/montar-conteudo.mjs"], { stdio: "ignore" });
if (ler("dados/conteudo.json").toString() !== antes) erros.push("dados/conteudo.json estava velho e foi regenerado. Revise e carimbe de novo.");

try { process.stdout.write(execFileSync(process.execPath, [RAIZ + "ferramentas/carimbar-sw.mjs", "--verificar"])); } catch (e) { erros.push("carimbar-sw --verificar falhou"); }
try { process.stdout.write(execFileSync(process.execPath, [RAIZ + "ferramentas/empacotar.mjs", "--verificar"])); } catch (e) { erros.push("empacotar --verificar falhou"); }
if (erros.length) { console.error(erros.join("\n")); process.exit(1); }
console.log(`Identidade ${trava.versao} íntegra, conteúdo em dia, sem chamadas externas.`);
