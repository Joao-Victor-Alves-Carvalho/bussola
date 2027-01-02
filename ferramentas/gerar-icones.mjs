// Gera app/icones.js com os traços oficiais de renaissance/icons e o símbolo de renaissance/marca.
// Uso: node ferramentas/gerar-icones.mjs   (depois de atualizar a pasta renaissance/)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const RAIZ = new URL("..", import.meta.url).pathname;
const miolo = (arq) => readFileSync(RAIZ + arq, "utf8").replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").trim();
const icones = Object.fromEntries(readdirSync(RAIZ + "renaissance/icons").sort()
  .map((f) => [f.replace(".svg", ""), miolo("renaissance/icons/" + f)]));
writeFileSync(RAIZ + "app/icones.js", `// Gerado por ferramentas/gerar-icones.mjs a partir de renaissance/. Não editar.
export const SIMBOLO = ${JSON.stringify(miolo("renaissance/marca/simbolo.svg"))};
export const ICONES = ${JSON.stringify(icones, null, 1)};
`);
console.log(`app/icones.js: ${Object.keys(icones).length} ícones.`);
