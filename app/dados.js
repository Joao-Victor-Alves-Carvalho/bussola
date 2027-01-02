// Dados pessoais, guardados só neste dispositivo (IndexedDB). Nada aqui sai do aparelho,
// a não ser pelo backup que a própria pessoa exporta. Este módulo não conhece a interface.
//
// Regras que valem para toda gravação:
// - Registro íntimo tem `rev`. Quem edita informa a revisão que leu; se outra aba mudou no meio, a
//   gravação é recusada com ErroConflito e nada se perde.
// - Com o cofre ligado, registros íntimos são gravados cifrados.
// - Em endereço compartilhado, registro íntimo só é gravado com o cofre ligado.
// - Apagar manda para a lixeira. Apagar de vez é outro gesto e deixa só uma marca sem conteúdo.

import { ehOrigemCompartilhada } from "./origem.js";
import { criarCofre, abrirComSenha, trocarSenha, cifrar, decifrar } from "./cofre.js";

// O nome do banco continua "bussola": mudar o nome deixaria os dados existentes para trás.
const NOME_BANCO = "bussola";
// 1 = Bússola. 2 = Mnemosyne: só acrescenta gavetas, sem reescrever nenhum registro antigo.
const VERSAO_BANCO = 2;

export const LOJAS = {
  progresso: "licaoId",         // { licaoId, trilhaId, abertaEm, concluidaEm }
  diario: "id",                 // { id, criadoEm, data, titulo, texto, tags, pergunta, refs, origem? }
  checkins: "data",             // reservada desde a Bússola; sem tela
  apostas: "id",                // reservada desde a Bússola; sem tela
  identificacoes: "conceitoId", // reservada desde a Bússola; sem tela
  ajustes: "chave",             // { chave, valor } e o registro "cofre"
  decisoes: "id",
  padroes: "id",
  identidade: "id",
  acontecimentos: "id",
  revisoes: "id",
  rascunhos: "id",              // texto ainda não salvo, um por formulário aberto
  lapides: "id"                 // { id: "gaveta:chave", em }: o que foi apagado de vez, sem conteúdo
};

// Conteúdo íntimo: cifrado quando há cofre.
export const INTIMAS = ["diario", "checkins", "apostas", "identificacoes", "decisoes", "padroes", "identidade",
  "acontecimentos", "revisoes", "rascunhos"];
// O que entra no backup (rascunhos são passageiros; ajustes entram por lista em backup.js).
export const DE_BACKUP = ["progresso", ...INTIMAS.filter((n) => n !== "rascunhos")];

export class ErroConflito extends Error {
  // atual: a versão que está no banco, ou null se o registro foi apagado de vez.
  constructor(atual) { super("Este registro mudou em outra aba."); this.name = "ErroConflito"; this.atual = atual; }
}
export class ErroTrancado extends Error {
  constructor() { super("Os registros estão trancados."); this.name = "ErroTrancado"; }
}
export class ErroPrecisaCofre extends Error {
  constructor() { super("Neste endereço é preciso criar uma senha antes de escrever."); this.name = "ErroPrecisaCofre"; }
}
export class ErroCofreMudou extends Error {
  constructor() { super("A proteção foi alterada em outra aba. Recarregue a página."); this.name = "ErroCofreMudou"; }
}

// ---------- Conexão ----------

let conexao = null;
const ouvintes = { bloqueado: [], encerrado: [], mudou: [], trancado: [] };
export function aoOcorrer(evento, fn) { ouvintes[evento].push(fn); }
const avisar = (evento, dado) => ouvintes[evento].forEach((fn) => fn(dado));

function abrir() {
  if (conexao) return conexao;
  const abertura = new Promise((resolve, reject) => {
    const pedido = indexedDB.open(NOME_BANCO, VERSAO_BANCO);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      for (const [loja, chave] of Object.entries(LOJAS)) {
        if (!db.objectStoreNames.contains(loja)) db.createObjectStore(loja, { keyPath: chave });
      }
    };
    // Uma aba com a versão antiga segura o banco. O pedido segue sozinho quando ela for fechada.
    pedido.onblocked = () => avisar("bloqueado", true);
    pedido.onsuccess = () => {
      const db = pedido.result;
      db.onversionchange = () => { db.close(); conexao = null; avisar("encerrado"); };
      db.onclose = () => { conexao = null; };
      avisar("bloqueado", false);
      resolve(db);
    };
    pedido.onerror = () => reject(pedido.error);
  });
  conexao = abertura.catch((erro) => { conexao = null; throw erro; });
  return conexao;
}

const esperar = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

// Executa fn(tx) e só termina quando a transação foi concluída no disco. Erro em fn desfaz tudo.
// Dentro de fn só se espera pelo próprio banco: esperar outra coisa encerraria a transação.
async function transacao(lojas, modo, fn) {
  const db = await abrir();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(lojas, modo);
    let valor, erro;
    tx.oncomplete = () => resolve(valor);
    tx.onabort = () => reject(erro || tx.error || new Error("Gravação cancelada."));
    Promise.resolve().then(() => fn(tx)).then((v) => { valor = v; }, (e) => { erro = e; try { tx.abort(); } catch (_) { reject(e); } });
  });
}

// ---------- Aviso entre abas ----------
// Outros apps da mesma origem também podem ouvir o canal: por ele nunca passa conteúdo, só "algo mudou".

const canal = typeof BroadcastChannel === "function" ? new BroadcastChannel("bussola-dados") : null;
if (canal) canal.onmessage = async (ev) => {
  if (ev.data === "cofre") { await reconhecerCofre(); avisar("mudou", "cofre"); }
  if (ev.data === "mudou") avisar("mudou", "dados");
};
const anunciar = (o = "mudou") => canal?.postMessage(o);

// ---------- Cofre ----------

let registroCofre = null;
let sessao = null;
let cofreLido = false;

async function reconhecerCofre() {
  registroCofre = (await transacao(["ajustes"], "readonly", (tx) => esperar(tx.objectStore("ajustes").get("cofre")))) || null;
  if (sessao && sessao.id !== registroCofre?.id) sessao = null;
  cofreLido = true;
}

export async function estadoCofre() {
  if (!cofreLido) await reconhecerCofre();
  const compartilhada = ehOrigemCompartilhada();
  return {
    compartilhada,
    ligado: !!registroCofre,
    aberto: !registroCofre || !!sessao,
    precisaCriar: compartilhada && !registroCofre
  };
}

export async function destrancar(senha) {
  await reconhecerCofre();
  if (registroCofre) sessao = await abrirComSenha(registroCofre, senha);
}
export function trancar() {
  if (!registroCofre) return;
  sessao = null;
  avisar("trancado");
}

const contexto = (nome, chave, rev) => `${nome}|${chave}|${rev || 0}`;

async function paraDisco(nome, registro, s = sessao) {
  if (!s || !INTIMAS.includes(nome)) return registro;
  const campo = LOJAS[nome];
  return { [campo]: registro[campo], rev: registro.rev || 0, cifra: await cifrar(s, registro, contexto(nome, registro[campo], registro.rev)) };
}
async function doDisco(nome, linha, s = sessao) {
  if (!linha || !linha.cifra) return linha;
  if (!s) throw new ErroTrancado();
  return decifrar(s, linha.cifra, contexto(nome, linha[LOJAS[nome]], linha.rev));
}

// Lê todas as gavetas íntimas, converte em memória e grava numa transação só, conferindo antes de gravar
// que nada mudou enquanto a conversão era feita. Ou converte tudo, ou nada.
async function converterTudo(novaSessao, novoRegistro, anterior, sessaoAnterior) {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const linhas = {};
    for (const nome of INTIMAS) linhas[nome] = await linhasDe(nome);
    const prontas = {};
    for (const nome of INTIMAS) {
      prontas[nome] = await Promise.all(linhas[nome].map(async (l) => paraDisco(nome, await doDisco(nome, l, sessaoAnterior), novaSessao)));
    }
    const ok = await transacao([...INTIMAS, "ajustes"], "readwrite", async (tx) => {
      const atual = await esperar(tx.objectStore("ajustes").get("cofre"));
      if (JSON.stringify(atual || null) !== JSON.stringify(anterior)) throw new ErroCofreMudou();
      for (const nome of INTIMAS) {
        const agora = await esperar(tx.objectStore(nome).getAll());
        if (JSON.stringify(agora) !== JSON.stringify(linhas[nome])) return false;
      }
      for (const nome of INTIMAS) for (const l of prontas[nome]) tx.objectStore(nome).put(l);
      if (novoRegistro) tx.objectStore("ajustes").put(novoRegistro);
      else tx.objectStore("ajustes").delete("cofre");
      return true;
    });
    if (ok) {
      registroCofre = novoRegistro;
      sessao = novaSessao;
      anunciar("cofre");
      return;
    }
  }
  throw new Error("Os registros estavam sendo alterados em outra aba. Feche as outras abas e tente de novo.");
}

// Devolve o código de recuperação, que só é mostrado uma vez.
export async function ligarCofre(senha) {
  await reconhecerCofre();
  if (registroCofre) throw new ErroCofreMudou();
  const novo = await criarCofre(senha, novoId());
  await converterTudo(novo.sessao, novo.registro, null, null);
  pedirPersistencia();
  return novo.codigo;
}

export async function desligarCofre(senha) {
  if (ehOrigemCompartilhada()) throw new ErroPrecisaCofre();
  await destrancar(senha);
  if (registroCofre) await converterTudo(null, null, registroCofre, sessao);
}

export async function mudarSenha(quem, senhaNova) {
  await reconhecerCofre();
  const anterior = registroCofre;
  const novo = await trocarSenha(anterior, quem, senhaNova);
  await transacao(["ajustes"], "readwrite", async (tx) => {
    const atual = await esperar(tx.objectStore("ajustes").get("cofre"));
    if (JSON.stringify(atual) !== JSON.stringify(anterior)) throw new ErroCofreMudou();
    tx.objectStore("ajustes").put(novo.registro);
  });
  registroCofre = novo.registro;
  sessao = novo.sessao;
  anunciar("cofre");
  return novo.codigo;
}

// ---------- Leitura ----------

const linhasDe = (nome) => transacao([nome], "readonly", (tx) => esperar(tx.objectStore(nome).getAll()));

export async function obter(nome, chave) {
  if (!cofreLido) await reconhecerCofre();
  return doDisco(nome, await transacao([nome], "readonly", (tx) => esperar(tx.objectStore(nome).get(chave))));
}

// Inclui o que está na lixeira: cada tela decide. Um registro danificado não derruba os outros:
// vem como { [chave], ilegivel: true }.
export async function listarTudo(nome) {
  if (!cofreLido) await reconhecerCofre();
  const linhas = await linhasDe(nome);
  const s = sessao;
  return Promise.all(linhas.map(async (l) => {
    try { return await doDisco(nome, l, s); } catch (e) {
      if (e instanceof ErroTrancado) throw e;
      return { [LOJAS[nome]]: l[LOJAS[nome]], rev: l.rev, ilegivel: true };
    }
  }));
}
export async function listar(nome) {
  return (await listarTudo(nome)).filter((r) => !r.lixeiraEm && !r.ilegivel);
}

// ---------- Gravação ----------

async function conferirCofre(tx, sessaoDaGravacao) {
  const c = await esperar(tx.objectStore("ajustes").get("cofre"));
  if (sessaoDaGravacao !== sessao || (c?.id || null) !== (sessaoDaGravacao?.id || null)) throw sessao || !registroCofre ? new ErroCofreMudou() : new ErroTrancado();
}

async function exigirEscrita(nome) {
  if (!INTIMAS.includes(nome)) return;
  const e = await estadoCofre();
  if (e.precisaCriar) throw new ErroPrecisaCofre();
  if (!e.aberto) throw new ErroTrancado();
}

// novo: o registro não pode existir ainda. Sem `novo`, registro.rev precisa ser a revisão que está no banco.
// rascunho: id do rascunho a descartar na mesma transação.
export async function salvar(nome, registro, { novo = false, rascunho = null } = {}) {
  if (!INTIMAS.includes(nome)) {
    await transacao([nome], "readwrite", (tx) => esperar(tx.objectStore(nome).put(registro)));
    pedirPersistencia();
    return registro;
  }
  await exigirEscrita(nome);
  const campo = LOJAS[nome];
  const pronto = { ...registro, rev: (registro.rev || 0) + 1, atualizadoEm: new Date().toISOString() };
  const sessaoDaGravacao = sessao;
  const linha = await paraDisco(nome, pronto, sessaoDaGravacao);
  const conflito = await transacao([nome, "ajustes", "rascunhos"], "readwrite", async (tx) => {
    await conferirCofre(tx, sessaoDaGravacao);
    const atual = await esperar(tx.objectStore(nome).get(registro[campo]));
    if (novo ? atual : (!atual || (atual.rev || 0) !== (registro.rev || 0))) return { atual: atual || null };
    tx.objectStore(nome).put(linha);
    if (rascunho) tx.objectStore("rascunhos").delete(rascunho);
    return null;
  });
  if (conflito) throw new ErroConflito(await doDisco(nome, conflito.atual));
  pedirPersistencia();
  if (nome !== "rascunhos") anunciar();
  return pronto;
}

export async function salvarRascunho(id, valores) {
  await exigirEscrita("rascunhos");
  const sessaoDaGravacao = sessao;
  const linha = await paraDisco("rascunhos", { id, em: new Date().toISOString(), valores }, sessaoDaGravacao);
  await transacao(["rascunhos", "ajustes"], "readwrite", async (tx) => {
    await conferirCofre(tx, sessaoDaGravacao);
    tx.objectStore("rascunhos").put(linha);
  });
}
export const descartarRascunho = (id) =>
  transacao(["rascunhos"], "readwrite", (tx) => esperar(tx.objectStore("rascunhos").delete(id)));

// ---------- Lixeira e exclusão definitiva ----------

export const paraLixeira = (nome, registro) => salvar(nome, { ...registro, lixeiraEm: new Date().toISOString() });
export function restaurar(nome, registro) {
  const { lixeiraEm, ...resto } = registro;
  return salvar(nome, resto);
}

// itens: [{ nome, chave }]. Apaga também os rascunhos desses registros.
export async function apagarDeVez(itens) {
  const em = new Date().toISOString();
  const lojas = [...new Set(itens.map((i) => i.nome)), "lapides", "rascunhos"];
  await transacao([...new Set(lojas)], "readwrite", (tx) => {
    for (const { nome, chave } of itens) {
      tx.objectStore(nome).delete(chave);
      tx.objectStore("lapides").put({ id: `${nome}:${chave}`, em });
      tx.objectStore("rascunhos").delete(`${nome}/${chave}`);
      tx.objectStore("rascunhos").delete(IDBKeyRange.bound(`${nome}/${chave}/`, `${nome}/${chave}/\uffff`));
    }
  });
  anunciar();
}

// Volta ao estado de um aparelho novo, inclusive sem cofre e sem marcas de exclusão.
export async function apagarTudo() {
  const nomes = Object.keys(LOJAS);
  await transacao(nomes, "readwrite", (tx) => { for (const nome of nomes) tx.objectStore(nome).clear(); });
  registroCofre = null;
  sessao = null;
  anunciar("cofre");
}

// Aplica um plano de importação (backup.js) de uma vez, se o banco ainda estiver como quando foi lido.
export async function aplicarPlano(plano, lidos, lapides, modulos) {
  if (plano.gravar.some((g) => INTIMAS.includes(g.nome))) await exigirEscrita("diario");
  const sessaoDaGravacao = sessao;
  const prontos = await Promise.all(plano.gravar.map(async (g) => ({
    nome: g.nome, linha: await paraDisco(g.nome, g.registro, sessaoDaGravacao)
  })));
  const nomes = [...DE_BACKUP, "ajustes", "lapides"];
  await transacao(nomes, "readwrite", async (tx) => {
    await conferirCofre(tx, sessaoDaGravacao);
    const marcasAtuais = await esperar(tx.objectStore("lapides").getAll());
    const modulosAtuais = await esperar(tx.objectStore("ajustes").get("modulos"));
    const mudou = () => new Error("Os dados mudaram em outra aba durante a importação. Tente de novo.");
    if (JSON.stringify(marcasAtuais) !== JSON.stringify(lapides) ||
        (plano.ajustes.length && JSON.stringify(modulosAtuais) !== JSON.stringify(modulos))) throw mudou();
    for (const nome of DE_BACKUP) {
      const campo = LOJAS[nome];
      const agora = await esperar(tx.objectStore(nome).getAll());
      if (nome === "progresso") {
        if (JSON.stringify(agora) !== JSON.stringify(lidos[nome])) throw mudou();
        continue;
      }
      const antes = new Map(lidos[nome].map((r) => [r[campo], r.rev || 0]));
      if (agora.length !== antes.size || agora.some((l) => antes.get(l[campo]) !== (l.rev || 0))) {
        throw mudou();
      }
    }
    for (const { nome, linha } of prontos) tx.objectStore(nome).put(linha);
    for (const a of plano.ajustes) tx.objectStore("ajustes").put(a);
    for (const id of plano.lapidesRetiradas) tx.objectStore("lapides").delete(id);
    for (const l of plano.lapidesNovas) tx.objectStore("lapides").put(l);
  });
  pedirPersistencia();
  anunciar();
}

// ---------- Utilidades ----------

export function novoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Pede ao navegador para não apagar os dados quando faltar espaço (importante no iPhone).
let persistenciaPedida = false;
export async function pedirPersistencia() {
  if (persistenciaPedida || !navigator.storage?.persist) return;
  persistenciaPedida = true;
  try { await navigator.storage.persist(); } catch (e) { /* sem suporte: segue o jogo */ }
}

export async function estadoArmazenamento() {
  const estado = { persistente: null, usadoMB: null };
  try {
    if (navigator.storage?.persisted) estado.persistente = await navigator.storage.persisted();
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      estado.usadoMB = e.usage != null ? e.usage / 1024 / 1024 : null;
    }
  } catch (e) { /* ignora */ }
  return estado;
}

export async function ajuste(chave, padrao = null) {
  const r = await obter("ajustes", chave);
  return r ? r.valor : padrao;
}
export const guardarAjuste = (chave, valor) => salvar("ajustes", { chave, valor });

// ---------- Atalhos das lições ----------

// Lê e grava na mesma transação: duas abas na mesma lição não desfazem o progresso uma da outra.
async function mudarProgresso(licao, mudanca) {
  return transacao(["progresso"], "readwrite", async (tx) => {
    const s = tx.objectStore("progresso");
    const atual = (await esperar(s.get(licao.id))) || { licaoId: licao.id, trilhaId: licao.trilha };
    const novo = { ...atual, ...mudanca };
    s.put(novo);
    return novo;
  });
}
export async function registrarAbertura(licao) {
  pedirPersistencia();
  return mudarProgresso(licao, { abertaEm: new Date().toISOString() });
}
export const marcarConcluida = (licao, concluida) =>
  mudarProgresso(licao, { concluidaEm: concluida ? new Date().toISOString() : null });

export async function reflexoesDaLicao(licaoId) {
  return (await listar("diario"))
    .filter((e) => e.origem?.tipo === "licao" && e.origem.licaoId === licaoId)
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
}

export const salvarReflexao = (licao, pergunta, texto) => salvar("diario", {
  id: novoId(),
  criadoEm: new Date().toISOString(),
  texto,
  tags: ["reflexão"],
  origem: { tipo: "licao", licaoId: licao.id, trilhaId: licao.trilha, pergunta }
}, { novo: true });
