// Monta o pacote de teste para hospedagem HTTPS em origem exclusiva: pacotes/mnemosyne-teste.zip.
// Só junta arquivos. Não publica nada. O mesmo código gera sempre o mesmo arquivo.
//
//   node ferramentas/empacotar.mjs             gera o pacote
//   node ferramentas/empacotar.mjs --verificar falha se o pacote guardado não corresponder ao código
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32 } from "node:zlib";

const RAIZ = new URL("..", import.meta.url).pathname;
const DESTINO = RAIZ + "pacotes/mnemosyne-teste.zip";
const obra = mkdtempSync(join(tmpdir(), "mnemosyne-pacote-"));
const site = join(obra, "site");

// 1. Copia o que o app usa, marca como teste e refaz a lista conferida do service worker.
for (const f of ["app", "dados", "renaissance", "index.html", "manifest.webmanifest", "sw.js", "ferramentas/carimbar-sw.mjs"]) cpSync(RAIZ + f, join(obra, "fonte", f), { recursive: true });
const fonte = join(obra, "fonte");
const versao = readFileSync(join(fonte, "app/versao.js"), "utf8").replace(/VERSAO = "([^"]+)"/, 'VERSAO = "$1-teste"');
writeFileSync(join(fonte, "app/versao.js"), versao);
const manifesto = JSON.parse(readFileSync(join(fonte, "manifest.webmanifest"), "utf8"));
Object.assign(manifesto, { name: "Mnemosyne (teste)", short_name: "Mnemosyne teste" });
writeFileSync(join(fonte, "manifest.webmanifest"), JSON.stringify(manifesto, null, 2) + "\n");
execFileSync(process.execPath, [join(fonte, "ferramentas/carimbar-sw.mjs")], { stdio: "ignore" });

// 2. Só entram os arquivos da lista do service worker, ele próprio e as licenças das fontes.
const sw = readFileSync(join(fonte, "sw.js"), "utf8");
const lista = [...sw.matchAll(/^ {2}"([^"]+)": "[0-9a-f]{64}"/gm)].map((m) => m[1]);
const licencas = readdirSync(join(fonte, "renaissance/fonts")).filter((f) => f.endsWith(".txt")).map((f) => "renaissance/fonts/" + f);
for (const f of ["sw.js", ...lista, ...licencas]) { mkdirSync(dirname(join(site, f)), { recursive: true }); cpSync(join(fonte, f), join(site, f)); }

// 3. Cabeçalhos no formato de Cloudflare Pages e Netlify. A política repete a do index.html e acrescenta o que só vale em cabeçalho.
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
cpSync(RAIZ + "docs/HOSPEDAGEM-TESTE.md", join(obra, "LEIA-ME.md"));

// 4. Zip sem compressão e com data fixa, para ser reproduzível em qualquer máquina.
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
