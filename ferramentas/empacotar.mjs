// Monta o pacote de teste para hospedagem HTTPS em origem exclusiva: pacotes/mnemosyne-teste.zip.
// Só junta arquivos. Não publica nada. O mesmo código gera sempre o mesmo arquivo.
//
//   node ferramentas/empacotar.mjs             gera o pacote
//   node ferramentas/empacotar.mjs --verificar falha se o pacote guardado não corresponder ao código
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32 } from "node:zlib";
import { montarSite } from "./montar-site.mjs";

const RAIZ = new URL("..", import.meta.url).pathname;
const DESTINO = RAIZ + "pacotes/mnemosyne-teste.zip";
const obra = mkdtempSync(join(tmpdir(), "mnemosyne-pacote-"));
const site = join(obra, "site");

montarSite(site, { teste: true });
cpSync(RAIZ + "docs/HOSPEDAGEM-TESTE.md", join(obra, "LEIA-ME.md"));

// Zip sem compressão e com data fixa, para ser reproduzível em qualquer máquina.
const andar = (p) => readdirSync(join(obra, p)).sort().flatMap((f) => (statSync(join(obra, p, f)).isDirectory() ? andar(`${p}/${f}`) : [`${p}/${f}`]));
const arquivos = ["LEIA-ME.md", ...andar("site")];
const soma = (b) => createHash("sha256").update(b).digest("hex");
writeFileSync(join(obra, "SHA256SUMS"), arquivos.map((f) => `${soma(readFileSync(join(obra, f)))}  ${f}\n`).join(""));
function zip(nomes) {
  const partes = [], indice = [];
  let pos = 0;
  for (const nome of nomes) {
    const corpo = readFileSync(join(obra, nome)), n = Buffer.from(nome);
    const comum = Buffer.alloc(26);
    comum.writeUInt16LE(20, 0); comum.writeUInt16LE(0x800, 2); comum.writeUInt16LE(0, 4); // versão, nomes UTF-8, sem compressão
    comum.writeUInt16LE(0, 6); comum.writeUInt16LE(0x21, 8); // 1980-01-01 00:00
    comum.writeUInt32LE(crc32(corpo), 10); comum.writeUInt32LE(corpo.length, 14); comum.writeUInt32LE(corpo.length, 18); comum.writeUInt16LE(n.length, 22);
    partes.push(Buffer.from("PK\x03\x04", "latin1"), comum, n, corpo);
    const fim = Buffer.alloc(14); fim.writeUInt32LE((0o100644 << 16) >>> 0, 6); fim.writeUInt32LE(pos, 10);
    indice.push(Buffer.from("PK\x01\x02\x14\x03", "latin1"), comum, fim, n);
    pos += 30 + n.length + corpo.length;
  }
  const dir = Buffer.concat(indice), rabo = Buffer.alloc(22);
  rabo.write("PK\x05\x06", 0, "latin1"); rabo.writeUInt16LE(nomes.length, 8); rabo.writeUInt16LE(nomes.length, 10); rabo.writeUInt32LE(dir.length, 12); rabo.writeUInt32LE(pos, 16);
  return Buffer.concat([...partes, dir, rabo]);
}
const pacote = zip([...arquivos, "SHA256SUMS"]);

if (process.argv.includes("--verificar")) {
  if (!existsSync(DESTINO) || !readFileSync(DESTINO).equals(pacote)) { console.error("pacotes/mnemosyne-teste.zip está velho. Rode: npm run empacotar"); process.exit(1); }
  console.log(`Pacote de teste em dia: ${soma(pacote)}`);
} else {
  mkdirSync(dirname(DESTINO), { recursive: true });
  writeFileSync(DESTINO, pacote);
  writeFileSync(DESTINO + ".sha256", `${soma(pacote)}  mnemosyne-teste.zip\n`);
  console.log(`${DESTINO.slice(RAIZ.length)}: ${arquivos.length} arquivos, ${(pacote.length / 1024).toFixed(0)} KB\n${soma(pacote)}`);
}
