// Roda todas as verificações, até 4 ao mesmo tempo. Uso: npm test   (NAVEGADOR=webkit para o outro motor)
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
const AQUI = new URL(".", import.meta.url).pathname;
const fila = [["aparelhos", "app"], ["modulos", "app"], ["cofre", "app"], ["biblioteca", "app"], ["conflitos", "app"], ["exclusao", "app"], ["tranca", "app"], ["privacidade", "app"], ["", "migracao"], ["", "sw"], ["", "atualizacao"], ["", "pacote"], ["teste", "pacote"]]
  .filter(([, a]) => existsSync(`${AQUI}${a}.mjs`));
const resumos = [];
let falhou = false;
async function trabalhar() {
  for (let t; (t = fila.shift());) {
    const [parte, arq] = t;
    const { codigo, saida } = await new Promise((ok) => {
      const f = spawn(process.execPath, [`${AQUI}${arq}.mjs`, ...(parte ? [parte] : [])]);
      let saida = "";
      f.stdout.on("data", (d) => { saida += d; }); f.stderr.on("data", (d) => { saida += d; });
      f.on("close", (codigo) => ok({ codigo, saida }));
    });
    console.log(saida.trimEnd());
    if (codigo) falhou = true;
    resumos.push((codigo ? "FALHOU  " : "passou  ") + (saida.match(/^.*verificações passaram\.$/m)?.[0] || `${arq} ${parte}: interrompido`));
  }
}
await Promise.all([1, 2, 3, 4].map(trabalhar));
console.log("\n==== Resumo\n" + resumos.join("\n"));
process.exit(falhou ? 1 : 0);
