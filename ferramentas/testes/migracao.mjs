// Migração da Bússola publicada para a Mnemosyne, usando o código real das versões anteriores.
import { readFileSync } from "node:fs";
import { servir, RAIZ, versao, abrirNavegador, contexto, checar, secao, encerrar, aguardar, ir, bruto, criarSenha, baixar, importar } from "./apoio.mjs";

const PUBLICADA = versao("a5bf589"); // o que está no ar antes desta mudança
const navegador = await abrirNavegador();
const LOJAS_ANTIGAS = ["progresso", "diario", "checkins", "apostas", "identificacoes", "ajustes"];
const ordenado = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
const so = (b) => Object.fromEntries(LOJAS_ANTIGAS.map((l) => [l, b[l]]));

// Usa o aplicativo antigo de verdade e completa as gavetas que ele ainda não preenchia.
async function usarBussola(p) {
  await p.waitForSelector(".grade-pilares");
  for (const [licao, n, texto] of [["pas-does", 0, "Resposta fictícia um.\nCom duas linhas e acentuação: ção."], ["superestimulacao", 0, "Resposta fictícia dois"]]) {
    await ir(p, "#/licao/" + licao); await p.waitForSelector(".corpo");
    await p.locator(".responder summary").nth(n).click(); await p.fill("#r" + n, texto); await p.click(`[data-salvar="${n}"]`); await p.waitForSelector(".resposta");
  }
  await p.click("[data-concluir]"); await p.waitForTimeout(200);
  await p.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open("bussola");
    r.onsuccess = () => {
      const tx = r.result.transaction(["checkins", "apostas", "identificacoes", "diario"], "readwrite");
      tx.objectStore("checkins").put({ data: "2030-01-02", energia: 3 });
      tx.objectStore("apostas").put({ id: "aposta-1", texto: "Aposta fictícia", criadoEm: "2030-01-02T10:00:00.000Z" });
      tx.objectStore("identificacoes").put({ conceitoId: "ruminacao", em: "2030-01-02T10:00:00.000Z" });
      for (let i = 0; i < 300; i++) tx.objectStore("diario").put({ id: "antigo-" + i, criadoEm: new Date(Date.UTC(2029, 0, 1 + i, 2, 30)).toISOString(), texto: `Registro fictício ${i}`, tags: ["antigo"] });
      tx.oncomplete = () => { r.result.close(); ok(); };
    };
  }));
}
const exportarAntigo = async (p) => {
  await ir(p, "#/ajustes"); await p.waitForSelector("[data-exportar]");
  const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-exportar]")]);
  const arq = `${PUBLICADA}/backup-antigo.json`; await d.saveAs(arq); return arq;
};

let backupAntigo, antes;
secao("Atualização no mesmo endereço");
{
  const s = await servir({ "/bussola/": PUBLICADA });
  const c = await contexto(navegador);
  const velha = await c.newPage();
  await velha.goto(s.url + "/bussola/");
  await usarBussola(velha);
  backupAntigo = await exportarAntigo(velha);
  antes = so(await bruto(velha));
  checar(antes.diario.length === 302 && antes.progresso.length === 2, "dados criados pelo aplicativo publicado");

  // Aba antiga aberta durante a atualização.
  s.pastas["/bussola/"] = RAIZ;
  const nova = await c.newPage();
  await nova.goto(s.url + "/bussola/");
  await nova.locator('[data-id="bloqueado"]').waitFor();
  checar((await nova.locator("#avisos-fixos").textContent()).includes("Feche as outras abas"), "aba antiga aberta: a nova avisa e espera");
  await velha.close();
  await nova.waitForSelector(".cartao-modulo");
  checar(!(await nova.locator('[data-id="bloqueado"]').count()), "fechada a aba antiga, continua sozinha");
  const depois = await bruto(nova);
  checar(ordenado(so(depois)) === ordenado(antes), "nenhum registro antigo foi alterado pela atualização");
  checar(["decisoes", "padroes", "identidade", "acontecimentos", "revisoes", "rascunhos", "lapides"].every((l) => depois[l]?.length === 0), "gavetas novas criadas vazias");

  await ir(nova, "#/diario"); await nova.waitForSelector(".filtros");
  checar((await nova.locator("#f-total").textContent()) === "302 registros", "diário mostra todos os registros antigos, mesmo antes da senha");
  await ir(nova, "#/licao/superestimulacao"); await nova.waitForSelector(".resposta");
  checar((await nova.locator("[data-concluir]").textContent()).includes("Concluída"), "progresso e respostas continuam na lição");
  await ir(nova, "#/diario/antigo-0/editar");
  checar((await nova.locator("#tela h1").textContent()) === "Criar senha", "editar registro antigo em endereço dividido pede senha");

  await criarSenha(nova, "frase ficticia de teste");
  const cifrado = await bruto(nova);
  checar(!/fictíci/.test(JSON.stringify(cifrado)) && cifrado.diario.length === 302 && cifrado.diario.every((r) => r.cifra), "criar senha cifra também os registros antigos");
  await ir(nova, "#/ajustes"); await nova.waitForSelector("[data-exportar]");
  const novo = JSON.parse(readFileSync(await baixar(nova), "utf8"));
  const semAbertura = (l, lista) => ordenado(lista.map(({ abertaEm, ...r }) => (l === "progresso" ? r : { ...r, ...(abertaEm && { abertaEm }) })));
  for (const l of LOJAS_ANTIGAS.filter((x) => x !== "ajustes")) checar(semAbertura(l, novo.dados[l]) === semAbertura(l, antes[l]), `depois de cifrar, ${l} é igual ao original, campo por campo`);
  await nova.setInputFiles("[data-conferir]", backupAntigo); await nova.waitForSelector("[data-comparacao]");
  checar((await nova.locator("dialog").textContent()).includes("Tudo o que está no arquivo está aqui"), "backup da Bússola confere com os dados migrados");
  await nova.click("dialog button");
  await ir(nova, "#/diario/antigo-0/editar"); await nova.waitForSelector("#c-texto");
  checar((await nova.inputValue("#c-data")) === "2028-12-31", "registro antigo sem data usa o dia local em que foi criado");
  await nova.fill("#c-texto", "Editado depois"); await nova.click("form.ren-form [type=submit]"); await nova.waitForSelector(".registro");
  checar((await nova.locator(".corpo").textContent()) === "Editado depois", "registro antigo pode ser editado");
  const erros = c.erros; await c.close(); await s.fechar();
  checar(!erros.length, "sem erros no console", erros.slice(0, 3));
}

secao("Retorno ao código antigo depois da atualização");
{
  const s = await servir({ "/bussola/": RAIZ });
  const c = await contexto(navegador);
  const p = await c.newPage(); await p.goto(s.url + "/bussola/"); await p.waitForSelector(".cartao-modulo");
  s.pastas["/bussola/"] = PUBLICADA;
  await p.reload(); await p.waitForSelector("text=Algo deu errado");
  checar(true, "o aplicativo antigo não abre o banco novo (por isso o retorno é só para frente)");
  s.pastas["/bussola/"] = RAIZ; await p.reload(); await p.waitForSelector(".cartao-modulo");
  checar(true, "voltando à Mnemosyne, abre normalmente");
  await c.close(); await s.fechar();
}

secao("Mudança para outro endereço (ensaio do plano)");
{
  const s = await servir({ "/": RAIZ });
  const c = await contexto(navegador);
  const p = await c.newPage(); await p.goto(s.url + "/#/ajustes"); await p.waitForSelector("[data-importar]");
  const r = await importar(p, backupAntigo);
  const b = await bruto(p);
  checar(r.includes("305 novos") && ordenado({ ...so(b), ajustes: [] }) === ordenado({ ...antes, ajustes: [] }), "backup da Bússola entra inteiro em origem exclusiva", r);
  await p.setInputFiles("[data-conferir]", backupAntigo); await p.waitForSelector("[data-comparacao]");
  checar((await p.locator("[data-comparacao]").textContent()).includes("Iguais: 307"), "conferência fecha a conta: 305 registros e 2 lições");
  await c.close(); await s.fechar();
}
await navegador.close();
encerrar("Migração");
