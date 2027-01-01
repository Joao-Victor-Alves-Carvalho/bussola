// Gera docs/capturas com dados fictícios. Uso: node ferramentas/capturas.mjs
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { servir, RAIZ, abrirNavegador, contexto, ir, importar, criarSenha, pw } from "./testes/apoio.mjs";

const SAIDA = RAIZ + "docs/capturas/";
mkdirSync(SAIDA, { recursive: true });
const em = (d) => d + "T15:00:00.000Z";
const r = (id, data, x) => ({ id, criadoEm: em(data), data, ...x });
const dados = {
  diario: [
    r("d1", "2030-03-12", { titulo: "Tarde na praça", texto: "Exemplo fictício. Fiquei uma hora lendo no banco perto do lago e voltei mais devagar.\n\nQuero repetir em outra semana.", tags: ["calma", "leitura"] }),
    r("d2", "2030-03-04", { texto: "Exemplo fictício. O ensaio do coral foi longo, mas a segunda parte fluiu.", tags: ["coral"], pergunta: "O que me deu energia e o que me tirou?" }),
    r("d3", "2030-02-20", { titulo: "Livro emprestado", texto: "Exemplo fictício. Comecei o livro que ganhei de presente.", tags: ["leitura"] })
  ],
  decisoes: [r("e1", "2029-08-10", { titulo: "Entrar no coral do bairro", contexto: "Exemplo fictício. Abriram vagas para iniciantes e os ensaios são às quartas.", alternativas: ["Esperar o próximo semestre", "Fazer aula individual"], motivos: "Cantar em grupo me anima mais do que sozinho.", expectativas: "Conhecer pessoas e ter uma noite fixa fora de casa.", tags: ["coral"], revisoes: [{ id: "v1", em: em("2030-02-10"), comoFoi: "Conheci três pessoas e faltei pouco.", aprendi: "O horário fixo ajudou mais do que eu imaginava.", avaliacao: "manteria" }] })],
  padroes: [r("p1", "2030-03-13", { titulo: "Leio mais quando saio de casa", fatos: ["Li 40 páginas na praça em 12 de março", "Em casa, na mesma semana, li 6"], hipoteses: ["Talvez o celular longe faça diferença", "Pode ser só o lugar novo"], situacao: "observando", refs: [{ loja: "diario", id: "d1" }, { loja: "diario", id: "d3" }], tags: ["leitura"] })],
  identidade: [r("i1", "2030-01-05", { tipo: "valor", titulo: "Curiosidade com calma", nota: "Exemplo fictício. Aprender sem pressa de terminar.", historico: [{ id: "h1", titulo: "Curiosidade", nota: "", de: "2027-01-01", ate: "2030-01-05", motivo: "Percebi que o ritmo importa tanto quanto o assunto." }] }), r("i2", "2029-11-01", { tipo: "limite", titulo: "Não marco nada aos domingos de manhã" })],
  acontecimentos: [r("a1", "2029-07-01", { titulo: "Mudança para o apartamento novo", precisao: "mes", texto: "Exemplo fictício.", refs: [{ loja: "decisoes", id: "e1" }] }), r("a2", "2028-05-01", { titulo: "Primeira viagem de trem", precisao: "ano", texto: "" })]
};
const arq = join(mkdtempSync(join(tmpdir(), "capturas-")), "ficticio.json");
writeFileSync(arq, JSON.stringify({ app: "bussola", formato: 1, exportadoEm: em("2030-03-15"), dados }));

const s = await servir({ "/": RAIZ, "/bussola/": RAIZ });
const navegador = await abrirNavegador();
const iphone = { ...pw.devices["iPhone 15"], defaultBrowserType: undefined, deviceScaleFactor: 2 };
const tab = { viewport: { width: 800, height: 1334 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true };
const perfis = [
  ["iphone", iphone, ["", "diario", "diario/d1", "decisoes/e1", "padroes/p1", "identidade/i1", "linha", "biblioteca", "licao/pas-does", "mais", "ajustes"]],
  ["iphone-escuro", { ...iphone, colorScheme: "dark" }, ["", "decisoes/e1"]],
  ["tab-retrato", tab, ["", "decisoes/novo"]],
  ["tab-paisagem", { ...tab, viewport: { width: 1334, height: 800 } }, ["diario", "padroes/p1"]],
  ["computador", { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }, ["", "revisoes", "decisoes/e1"]]
];
await Promise.all(perfis.map(async ([nome, op, telas]) => {
  const c = await contexto(navegador, op), p = await c.newPage();
  await p.goto(s.url + "/#/ajustes"); await p.waitForSelector("[data-importar]"); await importar(p, arq);
  for (const t of telas) {
    await ir(p, "#/" + t); await p.waitForSelector("#tela h1");
    if (t === "revisoes") { for (const [k, v] of [["a-de", "2030-02-01"], ["a-ate", "2030-02-28"], ["b-de", "2030-03-01"], ["b-ate", "2030-03-31"]]) await p.fill("#" + k, v); await p.selectOption("#idade", "0"); await p.click("#comparar [type=submit]"); await p.waitForSelector(".periodo-coluna"); await p.locator("#comparacao").scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, 300)); }
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${SAIDA}${nome}-${t.replace(/\//g, "-") || "inicio"}.png` });
  }
  await c.close();
}));
const c = await contexto(navegador, iphone), p = await c.newPage();
await p.goto(s.url + "/bussola/#/cofre"); await p.waitForSelector("#senha1"); await p.screenshot({ path: SAIDA + "iphone-criar-senha.png" });
await criarSenha(p, "frase ficticia de teste"); await p.click("[data-trancar]"); await p.waitForSelector("#senha"); await p.screenshot({ path: SAIDA + "iphone-trancado.png" });
await navegador.close(); await s.fechar();
console.log("Capturas em docs/capturas.");
