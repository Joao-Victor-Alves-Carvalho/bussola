// Regressão da Biblioteca, módulos, cofre, conflitos, exclusão, backup, privacidade e telas.
// Uso: node ferramentas/testes/app.mjs [parte]    (sem parte, roda todas; npm test roda em paralelo)
import { readFileSync, writeFileSync } from "node:fs";
import { servir, RAIZ, abrirNavegador, contexto, checar, secao, encerrar, aguardar, ir, bruto, criarSenha, baixar, importar, pw, MOTOR } from "./apoio.mjs";

const conteudo = JSON.parse(readFileSync(RAIZ + "dados/conteudo.json", "utf8"));
const licoes = conteudo.trilhas.flatMap((t) => t.licoes);
const quer = (parte) => !process.argv[2] || process.argv[2] === parte;
const navegador = await abrirNavegador();
const s = await servir({ "/": RAIZ, "/bussola/": RAIZ });
const EXCLUSIVA = s.url + "/", COMPARTILHADA = s.url + "/bussola/";
const todosErros = [], todosExternos = [];
const fechar = async (c) => { todosErros.push(...c.erros); todosExternos.push(...c.externos); await c.close(); };
const SENHA = "frase ficticia de teste";

async function novoRegistro(p, modulo, campos) {
  await ir(p, `#/${modulo}/novo`);
  await p.waitForSelector("form.ren-form");
  for (const [k, v] of Object.entries(campos)) {
    const c = p.locator(`#c-${k}`);
    if (await c.evaluate((e) => e.tagName === "SELECT")) await c.selectOption(v); else await c.fill(v);
  }
  await p.click("form.ren-form [type=submit]");
  await p.waitForSelector(".registro");
  return decodeURIComponent((await p.evaluate(() => location.hash)).split("/")[2]);
}
const h1 = (p) => p.locator("#tela h1").first().textContent();

// ------------------------------------------------------------------
if (quer("biblioteca")) {
  secao("Biblioteca: o que já existia");
  const c = await contexto(navegador, { viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  await p.goto(EXCLUSIVA);
  await p.waitForSelector(".cartao-modulo");
  checar((await p.locator(".cartao-modulo").count()) === 7, "início mostra os sete módulos");
  for (const r of ["biblioteca", "aprender", "praticar", "descobrir", "ajuda", "ajustes", "mais"]) {
    await ir(p, "#/" + r); await p.waitForSelector("#tela h1");
    checar(!(await h1(p)).includes("errado"), `tela ${r} abre`);
  }
  for (const t of conteudo.trilhas.filter((x) => x.status === "disponivel")) {
    await ir(p, "#/aprender/" + t.id);
    checar((await p.locator(".item-licao").count()) === t.licoes.length, `trilha ${t.id} lista ${t.licoes.length} lições`);
  }
  for (const id of licoes) {
    await ir(p, "#/licao/" + id);
    await p.waitForSelector(".corpo h2");
    const l = conteudo.licoes[id];
    checar((await h1(p)) === l.titulo && (await p.locator(".sinais li").count()) === l.sinais.length && (await p.locator(".pergunta").count()) === l.perguntas.length, `lição ${id} completa`);
  }
  await ir(p, "#/licao/" + licoes[0]);
  await p.locator(".responder summary").first().click();
  await p.fill("#r0", "Resposta fictícia da lição.");
  await aguardar(async () => (await bruto(p, "rascunhos")).length === 1, "rascunho da lição");
  await ir(p, "#/ajuda"); await ir(p, "#/licao/" + licoes[0]);
  checar((await p.inputValue("#r0")) === "Resposta fictícia da lição.", "resposta não salva volta como rascunho");
  await p.click('[data-salvar="0"]');
  await p.waitForSelector(".resposta");
  await p.click("[data-concluir]");
  await aguardar(async () => (await bruto(p, "progresso")).some((x) => x.concluidaEm), "lição concluída");
  await ir(p, "#/observar"); await p.waitForSelector(".item");
  checar((await p.evaluate(() => location.hash)) === "#/diario", "endereço antigo #/observar leva ao Diário");
  checar((await p.locator(".item").textContent()).includes("Resposta fictícia"), "reflexão da lição aparece no Diário");
  await p.locator(".item a").click(); await p.waitForSelector(".registro");
  checar((await p.locator(".registro").textContent()).includes(conteudo.licoes[licoes[0]].titulo), "reflexão mostra a lição de origem");
  await ir(p, "#/ajuda");
  checar((await p.locator('a[href="tel:188"]').count()) > 0, "ajuda tem o CVV 188");
  await fechar(c);
}

// ------------------------------------------------------------------
if (quer("modulos")) {
  secao("Módulos de registros");
  const c = await contexto(navegador, { viewport: { width: 1280, height: 800 } });
  const p = await c.newPage();
  await p.goto(EXCLUSIVA); await p.waitForSelector(".cartao-modulo");
  await ir(p, "#/diario/novo"); await p.waitForSelector("form.ren-form");
  await p.click("form.ren-form [type=submit]");
  checar((await p.locator("#c-texto-erro").isVisible()) && (await p.locator("#c-texto").getAttribute("aria-invalid")) === "true", "campo obrigatório avisa e recebe foco");
  const d1 = await novoRegistro(p, "diario", { titulo: "Caminhada na praça", texto: "Texto fictício sobre ação e café.\n\nSegundo parágrafo <b>sem HTML</b>.", tags: "#Calma, passeio", data: "2031-03-10" });
  checar((await p.locator(".corpo p").count()) === 2 && (await p.locator(".corpo b").count()) === 0, "texto é mostrado como texto, sem virar HTML");
  checar((await p.locator(".etiquetas").textContent()).includes("#calma"), "tags normalizadas");
  await novoRegistro(p, "diario", { texto: "Outro dia fictício.", tags: "trabalho", data: "2030-11-02", pergunta: "Que momento de hoje eu quero lembrar?" });
  await ir(p, "#/diario"); await p.waitForSelector(".grupo");
  checar((await p.locator(".grupo h2").allTextContents()).join("|") === "março de 2031|novembro de 2030", "diário em ordem cronológica, por mês");
  await p.fill("#f-busca", "acao cafe");
  checar((await p.locator(".item").count()) === 1, "busca ignora acentos e combina palavras");
  await p.fill("#f-busca", ""); await p.click(".mais-filtros summary");
  await p.selectOption("#f-tag", "trabalho");
  checar((await p.locator(".item").count()) === 1, "filtra por tag");
  await p.selectOption("#f-tag", ""); await p.fill("#f-de", "2031-01-01");
  checar((await p.locator(".item").count()) === 1, "filtra por data");
  await p.fill("#f-de", ""); await p.selectOption("#f-ordem", "antigos");
  checar((await p.locator(".grupo h2").first().textContent()) === "novembro de 2030", "inverte a ordem");

  // Decisão ligada ao diário, com releitura.
  await ir(p, "#/decisoes/novo"); await p.waitForSelector("form.ren-form");
  await p.fill("#c-titulo", "Trocar a estante de lugar"); await p.fill("#c-data", "2029-05-31");
  await p.fill("#c-contexto", "Contexto fictício"); await p.fill("#c-alternativas", "Deixar como está\n\nVender"); await p.fill("#c-motivos", "Mais luz"); await p.fill("#c-expectativas", "Ler mais");
  await p.click("[data-ligar]"); await p.fill("#busca-ref", "praça"); await p.check(".escolhas input"); await p.click("dialog .ren-button--primary");
  await p.waitForSelector("[data-refs] li");
  await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".registro");
  const dec = (await p.evaluate(() => location.hash)).split("/")[2];
  const t = await p.locator(".registro").textContent();
  checar(["Contexto fictício", "Vender", "Mais luz", "Ler mais", "Caminhada na praça"].every((x) => t.includes(x)), "decisão mostra contexto, alternativas, motivos, expectativa e ligação");
  await ir(p, `#/diario/${d1}`); await p.waitForSelector(".registro");
  checar((await p.locator(".registro").textContent()).includes("Citado em"), "registro mostra onde é citado");
  await ir(p, `#/decisoes/${dec}/rever`); await p.waitForSelector("#c-comoFoi");
  await p.fill("#c-comoFoi", "Deu certo, com ajustes."); await p.selectOption("#c-avaliacao", "manteria"); await p.click("form.ren-form [type=submit]");
  await p.waitForSelector(".registro .trecho");
  checar((await p.locator(".registro").textContent()).includes("Mais luz") && (await p.locator(".trecho").count()) === 1, "releitura é acrescentada sem mudar a decisão original");

  // Padrões: fatos e hipóteses separados.
  await ir(p, "#/padroes/novo"); await p.waitForSelector("#c-titulo"); await p.fill("#c-titulo", "Cansaço às sextas"); await p.click("form.ren-form [type=submit]");
  checar(await p.locator("#c-fatos-erro").isVisible(), "padrão exige ao menos um fato");
  await p.fill("#c-fatos", "Dormi cedo em três sextas"); await p.fill("#c-hipoteses", "Talvez a semana pese"); await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".registro");
  checar((await p.locator(".fatos").textContent()).includes("Dormi cedo") && !(await p.locator(".fatos").textContent()).includes("Talvez") && (await p.locator(".hipoteses").textContent()).includes("Não são conclusões"), "fatos e hipóteses em blocos separados e rotulados");

  // Identidade com histórico.
  const idn = await novoRegistro(p, "identidade", { tipo: "valor", titulo: "Curiosidade", data: "2030-01-01" });
  await ir(p, `#/identidade/${idn}/mudar`); await p.waitForSelector("#c-motivo");
  await p.fill("#c-titulo", "Curiosidade com calma"); await p.fill("#c-motivo", "Percebi outro ritmo"); await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".trecho");
  checar((await h1(p)) === "Curiosidade com calma" && (await p.locator(".trecho strong").textContent()) === "Curiosidade", "identidade guarda como era antes");

  // Linha do tempo.
  await novoRegistro(p, "linha", { titulo: "Mudança de cidade fictícia", data: "2028-07-01", precisao: "mes" });
  checar((await p.locator(".registro .topo-tela").textContent()).includes("julho de 2028") && !(await p.locator(".registro .topo-tela").textContent()).includes("1 de julho"), "acontecimento respeita a precisão da data");
  await ir(p, "#/linha"); await p.check("#com-decisoes");
  checar((await p.locator("#linha h2").allTextContents()).join() === "2029,2028", "linha do tempo junta decisões quando pedido");

  // Revisões.
  await ir(p, "#/revisoes"); await p.waitForSelector("#comparar");
  for (const [k, v] of [["a-de", "2030-11-01"], ["a-ate", "2030-11-30"], ["b-de", "2031-03-01"], ["b-ate", "2031-03-31"]]) await p.fill("#" + k, v);
  await p.click("#comparar [type=submit]"); await p.waitForSelector(".periodo-coluna");
  const cols = await p.locator("#comparacao .periodo-coluna").allTextContents();
  checar(cols[0].includes("#trabalho (1)") && cols[1].includes("Caminhada na praça") && !cols[0].includes("Caminhada"), "compara dois períodos");
  await p.selectOption("#idade", "0");
  checar((await p.locator("#antigas").textContent()).includes("Trocar a estante"), "recupera decisões antigas");
  await p.click("#guardar"); await p.waitForSelector("[name=a-de]");
  checar((await p.inputValue("[name=a-de]")) === "2030-11-01", "revisão nova leva os períodos escolhidos");
  await p.fill("#c-titulo", "Revisão fictícia"); await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".registro .periodo-coluna");
  checar(true, "revisão guardada mostra os períodos");

  // Busca geral e módulos ocultos.
  await ir(p, "#/buscar"); await p.fill("#busca-geral", "estante");
  checar((await p.locator("#achados li").count()) === 1, "busca geral encontra em outro módulo");
  const antes = await bruto(p, "decisoes");
  await ir(p, "#/ajustes"); await p.locator('[data-modulo="decisoes"]').uncheck();
  await aguardar(async () => !(await p.locator('.ren-nav [data-aba="decisoes"]').count()), "sumir da navegação");
  await ir(p, "#/buscar"); await p.fill("#busca-geral", "estante");
  checar((await p.locator("#achados li").count()) === 0, "módulo oculto sai da navegação e da busca");
  await ir(p, `#/decisoes/${dec}`);
  checar((await h1(p)) === "Módulo oculto", "endereço direto avisa que o módulo está oculto");
  checar(JSON.stringify(await bruto(p, "decisoes")) === JSON.stringify(antes), "ocultar não altera os dados");
  for (const m of ["diario", "padroes", "identidade", "linha", "biblioteca", "revisoes"]) { await ir(p, "#/ajustes"); await p.locator(`[data-modulo="${m}"]`).uncheck(); }
  await ir(p, "#/");
  checar(!(await h1(p)).includes("errado") && (await p.locator(".botao-ajuda").isVisible()), "com tudo oculto, o início e a ajuda continuam");
  await ir(p, "#/ajustes"); await p.locator('[data-modulo="decisoes"]').check();
  await ir(p, `#/decisoes/${dec}`); await p.waitForSelector(".registro");
  checar(true, "reativar traz tudo de volta");
  await p.locator("#tela").waitFor();
  checar(!/Caminhada|estante|Curiosidade/.test(await p.title()), "título da página não mostra conteúdo");
  await fechar(c);
}

// ------------------------------------------------------------------
if (quer("conflitos")) {
  secao("Rascunhos e conflitos entre abas");
  const c = await contexto(navegador);
  const a = await c.newPage(), b = await c.newPage();
  await a.goto(EXCLUSIVA); await b.goto(EXCLUSIVA); await a.waitForSelector(".cartao-modulo"); await b.waitForSelector(".cartao-modulo");
  await ir(a, "#/diario/novo"); await a.waitForSelector("#c-texto"); await a.fill("#c-texto", "Rascunho fictício");
  await a.goBack(); await aguardar(async () => (await bruto(a, "rascunhos")).length === 1, "rascunho ao voltar");
  await ir(a, "#/diario"); await a.waitForSelector(".bloco-rascunhos summary"); await a.click(".bloco-rascunhos summary"); await a.click(".bloco-rascunhos a"); await a.waitForSelector("#c-texto");
  checar((await a.inputValue("#c-texto")) === "Rascunho fictício", "botão Voltar não perde o texto");
  await a.click("form.ren-form [type=submit]"); await a.waitForSelector(".registro");
  checar((await bruto(a, "rascunhos")).length === 0, "salvar descarta o rascunho");
  const id = (await a.evaluate(() => location.hash)).split("/")[2];
  const editar = async (p, texto) => { await ir(p, `#/diario/${id}/editar`); await p.waitForSelector("#c-texto"); await p.fill("#c-texto", texto); };
  const salvar = (p) => p.click("form.ren-form [type=submit]");

  await editar(a, "Versão A"); await editar(b, "Versão B");
  await salvar(a); await a.waitForSelector(".registro");
  checar((await b.inputValue("#c-texto")) === "Versão B", "gravação em outra aba não mexe no formulário aberto");
  await salvar(b); await b.waitForSelector("dialog");
  checar((await b.locator("dialog").textContent()).includes("Versão A"), "conflito mostra a versão da outra aba");
  await b.click("text=Guardar as duas"); await b.waitForSelector(".registro");
  let textos = (await bruto(a, "diario")).map((r) => r.texto).sort();
  checar(textos.join() === "Versão A,Versão B", "guardar as duas mantém as duas", textos);

  await editar(a, "Versão C"); await editar(b, "Versão D"); await salvar(a); await a.waitForSelector(".registro"); await salvar(b); await b.click("text=Ficar com a minha"); await b.waitForSelector(".registro");
  const linhas = await bruto(a, "diario");
  checar(linhas.find((r) => r.id === id).texto === "Versão D" && linhas.some((r) => r.texto === "Versão C" && r.lixeiraEm), "ficar com a minha manda a outra para a lixeira");

  await editar(b, "Texto depois de apagar");
  await ir(a, `#/diario/${id}`); await a.waitForSelector("[data-lixeira]"); await a.click("[data-lixeira]"); await aguardar(async () => (await a.evaluate(() => location.hash)) === "#/diario", "voltar à lista");
  await ir(a, "#/lixeira"); await a.click("[data-esvaziar]"); await a.click("dialog .ren-button--danger"); await a.waitForSelector(".vazio");
  await salvar(b); await b.click("text=Guardar como novo"); await b.waitForSelector(".registro");
  checar(!(await bruto(a, "diario")).some((r) => r.id === id) && (await b.locator(".corpo").textContent()).includes("Texto depois de apagar"), "registro apagado em outra aba não perde o texto nem ressuscita o antigo");
  await fechar(c);
}

// ------------------------------------------------------------------
if (quer("exclusao")) {
  secao("Lixeira e exclusão definitiva");
  const c = await contexto(navegador);
  const p = await c.newPage();
  await p.goto(EXCLUSIVA); await p.waitForSelector(".cartao-modulo");
  const id = await novoRegistro(p, "diario", { titulo: "Apagável", texto: "Segredo fictício" });
  await ir(p, "#/ajustes"); const bk = await baixar(p);
  await ir(p, `#/diario/${id}`); await p.click("[data-lixeira]"); await p.waitForTimeout(200);
  checar((await bruto(p, "diario"))[0].texto === "Segredo fictício", "ir para a lixeira não apaga");
  await ir(p, "#/lixeira"); await p.click("[data-restaurar]"); await p.waitForSelector(".vazio");
  await ir(p, `#/diario/${id}`); await p.waitForSelector(".registro"); checar(true, "restaurar traz de volta");
  await p.click("[data-lixeira]"); await p.waitForTimeout(200); await ir(p, "#/lixeira"); await p.click("[data-apagar]"); await p.click("dialog .ren-button--danger"); await p.waitForSelector(".vazio");
  const tudo = await bruto(p);
  checar(!JSON.stringify(tudo).includes("Segredo") && tudo.lapides.length === 1 && Object.keys(tudo.lapides[0]).sort().join() === "em,id", "apagar de vez remove o conteúdo e deixa só uma marca");
  await ir(p, "#/ajustes");
  const r = await importar(p, bk);
  checar(r.includes("ignorado") && (await bruto(p, "diario")).length === 0, "backup antigo não ressuscita o que foi apagado de vez", r);
  await importar(p, bk, { trazer: true });
  checar((await bruto(p, "diario")).length === 1, "a pessoa pode pedir para trazer de volta");
  await p.click("[data-apagar]"); await p.click("dialog .ren-button--danger");
  checar(await p.locator("#palavra-erro").isVisible(), "apagar tudo exige a palavra");
  await p.fill("#palavra", "apagar"); await p.click("dialog .ren-button--danger");
  await aguardar(async () => Object.values(await bruto(p)).every((l) => !l.length), "banco vazio");
  checar(true, "apagar tudo esvazia todas as gavetas");
  await fechar(c);
}

// ------------------------------------------------------------------
let arquivoClaro, arquivoCifrado;
if (quer("cofre")) {
  secao("Senha: endereço dividido com outros aplicativos");
  const c = await contexto(navegador);
  const p = await c.newPage();
  await p.goto(COMPARTILHADA); await p.waitForSelector(".cartao-modulo");
  await ir(p, "#/diario/novo");
  checar((await h1(p)) === "Criar senha", "não deixa escrever sem senha em endereço dividido");
  await ir(p, "#/licao/" + licoes[0]);
  checar((await p.locator("textarea").count()) === 0 && (await p.locator("#tela").textContent()).includes("Crie uma senha"), "lição lê normalmente e pede senha para responder");
  await ir(p, "#/cofre"); await p.fill("#senha1", "curta"); await p.click("form [type=submit]");
  checar(await p.locator("#senha1-erro").isVisible(), "recusa senha curta");
  const codigo = await criarSenha(p, SENHA);
  checar(/^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/.test(codigo), "mostra o código de recuperação");
  await novoRegistro(p, "diario", { titulo: "Título sigiloso", texto: "Conteúdo sigiloso fictício", tags: "sigilo" });
  await novoRegistro(p, "decisoes", { titulo: "Decisão sigilosa", motivos: "Motivo sigiloso" });
  await ir(p, "#/padroes/novo"); await p.waitForSelector("#c-titulo"); await p.fill("#c-titulo", "Rascunho sigiloso"); await aguardar(async () => (await bruto(p, "rascunhos")).length === 1, "rascunho cifrado");
  const cru = JSON.stringify(await bruto(p));
  checar(!/sigilos|sigilo|Motivo/i.test(cru) && !cru.includes(codigo) && !cru.includes(SENHA), "nada legível no banco: registros, rascunho, senha e código");
  await ir(p, "#/ajustes"); arquivoClaro = await baixar(p); arquivoCifrado = await baixar(p, "senha do arquivo ficticia");
  checar(!/sigilos/i.test(readFileSync(arquivoCifrado, "utf8")) && /Conteúdo sigiloso/.test(readFileSync(arquivoClaro, "utf8")), "backup com senha é ilegível; sem senha, é legível");

  await ir(p, "#/diario"); await p.waitForSelector(".item"); await p.click("[data-trancar]"); await p.waitForSelector("#senha");
  checar(!(await p.locator("body").innerHTML()).includes("sigilos"), "trancar tira o conteúdo da tela");
  await ir(p, "#/ajuda"); checar((await h1(p)) === "Quando buscar ajuda", "ajuda abre com tudo trancado");
  await ir(p, "#/licao/" + licoes[1]); checar((await p.locator(".corpo").count()) === 1, "lição abre com tudo trancado");
  await ir(p, "#/diario"); await p.fill("#senha", "senha errada ficticia"); await p.click("form [type=submit]"); await p.locator("#senha-erro").waitFor();
  checar(true, "senha errada é recusada");
  await p.fill("#senha", SENHA); await p.click("form [type=submit]"); await p.waitForSelector(".item"); checar(true, "senha certa destranca");

  const outra = await c.newPage(); await outra.goto(COMPARTILHADA); await outra.waitForSelector("#senha");
  checar(true, "a chave não passa de uma aba para outra");
  await outra.fill("#senha", SENHA); await outra.click("form [type=submit]"); await outra.waitForSelector(".cartao-modulo");

  // Troca de um registro cifrado por outro: a leitura acusa.
  await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("bussola"); r.onsuccess = () => { const tx = r.result.transaction("diario", "readwrite"), s = tx.objectStore("diario"); s.getAll().onsuccess = (ev) => s.put({ ...ev.target.result[0], id: "trocado" }); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
  await ir(p, "#/lixeira"); await p.waitForSelector(".ren-card");
  checar((await p.locator(".ren-card").textContent()).includes("danificado"), "registro adulterado não derruba o app e aparece como danificado");
  await p.click("[data-apagar]"); await p.click("dialog .ren-button--danger"); await p.waitForSelector(".vazio");

  await ir(p, "#/cofre"); await p.fill("#atual", SENHA); await p.fill("#senha1", "outra frase ficticia"); await p.fill("#senha2", "outra frase ficticia"); await p.click("#trocar [type=submit]");
  const codigo2 = (await p.locator("[data-codigo]").textContent({ timeout: 30000 })).trim(); await p.check("#guardei"); await p.click("dialog button");
  await p.reload(); await p.waitForSelector("#senha"); await ir(p, "#/recuperar"); await p.waitForSelector("#codigo");
  await p.fill("#codigo", codigo); await p.fill("#senha1", "terceira frase ficticia"); await p.fill("#senha2", "terceira frase ficticia"); await p.click("form [type=submit]"); await p.locator("#codigo-erro").waitFor({ timeout: 30000 });
  checar(true, "código antigo deixa de valer após a troca");
  await p.fill("#codigo", codigo2.toLowerCase().replace(/-/g, " ")); await p.click("form [type=submit]"); await p.locator("[data-codigo]").waitFor({ timeout: 30000 }); await p.check("#guardei"); await p.click("dialog button");
  await aguardar(async () => (await h1(p)) !== "Recuperar acesso", "sair da recuperação");
  await ir(p, "#/diario"); await p.waitForSelector(".filtros");
  checar((await p.locator(".item").textContent()).includes("Título sigiloso"), "código novo recupera o acesso sem perder registros");
  await fechar(c);
}

// ------------------------------------------------------------------
if (quer("tranca")) {
  secao("Tranca automática e véu");
  const c = await contexto(navegador);
  const p = await c.newPage();
  await p.addInitScript(() => {
    window.__agora = 0; const real = Date.now.bind(Date); Date.now = () => real() + window.__agora;
    window.__v = "visible"; Object.defineProperty(document, "visibilityState", { get: () => window.__v });
    window.__mudar = (v) => { window.__v = v; document.dispatchEvent(new Event("visibilitychange")); };
  });
  await p.goto(COMPARTILHADA + "#/cofre"); await p.waitForSelector("#senha1"); await criarSenha(p, SENHA);
  await ir(p, "#/diario/novo"); await p.waitForSelector("#c-texto"); await p.fill("#c-texto", "Texto no meio da frase");
  await p.evaluate(() => window.__mudar("hidden"));
  checar(await p.locator("#veu").isVisible(), "véu cobre a tela ao sair do app");
  await p.evaluate(() => window.__mudar("visible")); await p.waitForTimeout(100);
  checar(!(await p.locator("#veu").isVisible()) && (await p.inputValue("#c-texto")) === "Texto no meio da frase", "volta rápida mantém tudo");
  await p.fill("#c-texto", "Texto no meio da frase, continuado");
  await p.evaluate(() => { window.__mudar("hidden"); window.__agora = 6 * 60000; window.__mudar("visible"); });
  await p.waitForSelector("#senha"); checar(true, "tranca depois de 5 minutos fora");
  await p.fill("#senha", SENHA); await p.click("form [type=submit]"); await p.waitForSelector("#c-texto");
  checar((await p.inputValue("#c-texto")) === "Texto no meio da frase, continuado", "destrancar devolve o texto que estava sendo escrito");
  await fechar(c);
}

// ------------------------------------------------------------------
if (quer("cofre")) {
  secao("Backup entre endereços diferentes");
  const s2 = await servir({ "/": RAIZ });
  const c = await contexto(navegador);
  const p = await c.newPage();
  await p.goto(s2.url + "/#/ajustes"); await p.waitForSelector("[data-importar]");
  await p.setInputFiles("[data-importar]", arquivoCifrado); await p.fill("#bks", "senha errada"); await p.click("dialog .ren-button--primary"); await p.locator("dialog .ren-error:visible").waitFor({ timeout: 30000 });
  checar(true, "senha errada do arquivo é recusada e pode tentar de novo");
  await p.keyboard.press("Escape"); await p.locator("dialog").waitFor({ state: "detached" });
  await importar(p, arquivoCifrado, { senha: "senha do arquivo ficticia" });
  await p.setInputFiles("[data-conferir]", arquivoClaro); await p.waitForSelector("[data-comparacao]");
  const comp = await p.locator("dialog").textContent();
  checar(comp.includes("Tudo o que está no arquivo está aqui") && comp.includes("Diferentes: 0"), "conferência confirma a cópia completa em outra origem", comp);
  await p.click("dialog button"); await p.locator("dialog").waitFor({ state: "detached" });
  const r = await importar(p, arquivoClaro);
  checar(!r.includes("novo") && !r.includes("versões"), "importar o mesmo arquivo de novo não duplica", r);

  // Mudança dos dois lados.
  const id = (await bruto(p, "diario"))[0].id;
  await ir(p, `#/diario/${id}/editar`); await p.waitForSelector("#c-texto"); await p.fill("#c-texto", "Mudado aqui"); await p.click("form.ren-form [type=submit]"); await p.waitForSelector(".registro");
  await ir(p, "#/ajustes"); await importar(p, arquivoClaro); await importar(p, arquivoClaro);
  let d = await bruto(p, "diario");
  checar(d.length === 2 && d.some((x) => x.texto === "Mudado aqui") && d.some((x) => x.texto === "Conteúdo sigiloso fictício" && x.conflitoDe === id), "juntar guarda as duas versões, uma vez só");
  await importar(p, arquivoClaro, { modo: "substituir" });
  d = await bruto(p, "diario");
  checar(d.find((x) => x.id === id).texto === "Conteúdo sigiloso fictício" && d.some((x) => x.texto === "Mudado aqui" && x.lixeiraEm), "substituir manda o que saiu para a lixeira");

  const antes = JSON.stringify(await bruto(p, "diario"));
  const bom = JSON.parse(readFileSync(arquivoClaro, "utf8"));
  const ruins = {
    "adulterado": JSON.stringify({ ...bom, dados: { ...bom.dados, diario: [] } }),
    "cortado": readFileSync(arquivoClaro, "utf8").slice(0, 300),
    "de outro app": JSON.stringify({ app: "outro", formato: 1, dados: {} }),
    "de versão futura": JSON.stringify({ ...bom, formato: 9 }),
    "com campo de tipo errado": JSON.stringify({ app: "bussola", formato: 1, dados: { diario: [{ id: "x", criadoEm: "2030-01-01", texto: { a: 1 } }] } })
  };
  for (const [nome, txt] of Object.entries(ruins)) {
    const arq = arquivoClaro.replace(/[^/]+$/, "ruim.json"); writeFileSync(arq, txt);
    await p.setInputFiles("[data-importar]", arq);
    await p.locator(".ren-toasts .ren-notice--danger").last().waitFor();
    checar(JSON.stringify(await bruto(p, "diario")) === antes && !(await p.locator("dialog").count()), `arquivo ${nome} é recusado sem alterar nada`);
    await p.reload(); await p.waitForSelector("[data-importar]");
  }
  // Texto hostil num backup não vira código.
  const hostil = { app: "bussola", formato: 1, exportadoEm: "2030-01-01T00:00:00Z", dados: { diario: [{ id: 'x"><img src=x onerror=window.__xss=1>', criadoEm: "2030-01-01T00:00:00Z", texto: "<script>window.__xss=1</script><img src=x onerror=window.__xss=1>", tags: ["<svg onload=window.__xss=1>"], origem: { tipo: "licao", licaoId: "inexistente", pergunta: "<b>p</b>" } }] } };
  const arqH = arquivoClaro.replace(/[^/]+$/, "hostil.json"); writeFileSync(arqH, JSON.stringify(hostil));
  await importar(p, arqH); await ir(p, "#/diario"); await p.waitForSelector(".item"); await p.locator(".item a", { hasText: "<b>p</b>" }).click(); await p.waitForSelector(".registro");
  checar(!(await p.evaluate(() => window.__xss)) && (await p.locator("#tela img").count()) === 0, "conteúdo hostil importado aparece como texto");
  await fechar(c); await s2.fechar();
}

// ------------------------------------------------------------------
if (quer("privacidade")) {
  secao("Privacidade");
  const c = await contexto(navegador);
  const p = await c.newPage();
  s.trocas.set("/moldura.html", `<!doctype html><iframe src="/" width="600" height="600"></iframe>`);
  await p.goto(s.url + "/moldura.html");
  const quadro = p.frames()[1];
  await aguardar(async () => (await quadro.evaluate(() => document.body.textContent)).includes("não abre dentro de outra página"), "recusa do iframe");
  checar(true, "não abre dentro de outra página");
  const ouvinte = await c.newPage(); await ouvinte.goto(s.url + "/manifest.webmanifest");
  await ouvinte.evaluate(() => { window.__msgs = []; new BroadcastChannel("bussola-dados").onmessage = (e) => window.__msgs.push(e.data); });
  const app = await c.newPage(); await app.goto(EXCLUSIVA); await app.waitForSelector(".cartao-modulo");
  await novoRegistro(app, "diario", { texto: "Não pode vazar pelo canal" });
  await app.evaluate(() => { window.postMessage({ tipo: "pesquisar", termo: "vazar" }, "*"); new BroadcastChannel("bussola-dados").postMessage({ tipo: "pesquisar", termo: "vazar" }); });
  await app.waitForTimeout(300);
  const msgs = await ouvinte.evaluate(() => window.__msgs);
  checar(msgs.length > 0 && msgs.every((m) => m === "mudou" || m === "cofre" || m.tipo === "pesquisar"), "aviso entre abas não leva conteúdo e pedidos de fora não têm resposta", msgs);
  checar((await app.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))) === "{}", "nada em localStorage ou sessionStorage");
  await fechar(c);
}

// ------------------------------------------------------------------
if (quer("aparelhos")) {
  secao("Aparelhos emulados: sem rolagem lateral, alvos de toque, tema");
  const TELAS = ["", "diario", "diario/novo", "decisoes", "decisoes/novo", "padroes/novo", "identidade", "linha", "revisoes", "biblioteca", "aprender", "licao/" + licoes[0], "praticar", "descobrir", "mais", "buscar", "lixeira", "ajustes", "cofre", "ajuda"];
  const ip = pw.devices["iPhone 15"], { defaultBrowserType, ...iphone } = ip;
  const tab = { viewport: { width: 800, height: 1334 }, deviceScaleFactor: 1.5, hasTouch: true, ...(MOTOR === "chromium" ? { isMobile: true } : {}) };
  const perfis = {
    "iPhone 15, retrato": { ...iphone }, "iPhone 15, paisagem": { ...pw.devices["iPhone 15 landscape"], defaultBrowserType: undefined },
    "Tab S6 Lite, retrato": tab, "Tab S6 Lite, paisagem": { ...tab, viewport: { width: 1334, height: 800 } },
    "computador 1366": { viewport: { width: 1366, height: 768 } }, "tela estreita 320": { viewport: { width: 320, height: 640 }, hasTouch: true },
    "iPhone 15, escuro": { ...iphone, colorScheme: "dark" }
  };
  for (const [nome, op] of Object.entries(perfis)) {
    const c = await contexto(navegador, op);
    const p = await c.newPage();
    await p.goto(EXCLUSIVA); await p.waitForSelector(".cartao-modulo");
    const problemas = [];
    for (const t of TELAS) {
      await ir(p, "#/" + t); await p.waitForSelector("#tela h1");
      const r = await p.evaluate(() => {
        const sobra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const toque = matchMedia("(pointer: coarse)").matches;
        const pequenos = !toque ? [] : [...document.querySelectorAll("button, .ren-button, .ren-nav__item, .ren-input, summary, .ren-choice")].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim().slice(0, 20) || e.id);
        return { sobra, pequenos };
      });
      if (r.sobra > 0) problemas.push(`${t || "início"}: sobra ${r.sobra}px`);
      if (r.pequenos.length) problemas.push(`${t || "início"}: alvo pequeno ${[...new Set(r.pequenos)].join("; ")}`);
    }
    checar(!problemas.length, `${nome}: ${TELAS.length} telas`, problemas.join(" | "));
    await fechar(c);
  }
}

checar(!todosErros.length, "nenhum erro no console", todosErros.slice(0, 5));
checar(!todosExternos.length, "nenhuma chamada para fora", todosExternos.slice(0, 5));
await navegador.close(); await s.fechar();
encerrar("App" + (process.argv[2] ? " " + process.argv[2] : ""));
