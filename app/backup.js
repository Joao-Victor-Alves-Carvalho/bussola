// Backup: montar, validar, comparar e planejar a importação. Não grava nada: quem grava é dados.aplicarPlano.
//
// Formato 1: Bússola. Formato 2: Mnemosyne, com contagens e SHA-256 para conferir o arquivo inteiro,
// e opcionalmente cifrado com senha. O campo app continua "bussola" porque identifica o formato, não a marca.

import * as dados from "./dados.js";
import { sha256, cifrarArquivo, decifrarArquivo } from "./cofre.js";

const AJUSTES_PORTATEIS = ["modulos"];
const LISTAS = ["tags", "refs", "alternativas", "fatos", "hipoteses", "historico", "revisoes"];
export const LIMITE_BYTES = 50 * 1024 * 1024;

// JSON com chaves em ordem: o mesmo conteúdo dá sempre o mesmo texto.
export function canonico(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canonico(x === undefined ? null : x)).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
}
const semControle = ({ rev, atualizadoEm, ...r }) => r;
const semLixeira = ({ lixeiraEm, ...r }) => semControle(r);

async function resumir(conteudo) {
  const contagens = {};
  for (const nome of dados.DE_BACKUP) contagens[nome] = (conteudo[nome] || []).length;
  return { contagens, sha256: await sha256(canonico(conteudo)) };
}

// Tudo o que há no aparelho, aberto em memória.
export async function lerAparelho() {
  const lidos = {};
  for (const nome of dados.DE_BACKUP) lidos[nome] = await dados.listarTudo(nome);
  return lidos;
}

export async function montar({ senha = null } = {}) {
  const lidos = await lerAparelho();
  const conteudo = {};
  let ilegiveis = 0;
  for (const nome of dados.DE_BACKUP) {
    const campo = dados.LOJAS[nome];
    conteudo[nome] = lidos[nome].filter((r) => !r.ilegivel).sort((a, b) => (a[campo] < b[campo] ? -1 : 1));
    ilegiveis += lidos[nome].length - conteudo[nome].length;
  }
  conteudo.ajustes = (await dados.listarTudo("ajustes")).filter((a) => AJUSTES_PORTATEIS.includes(a.chave));
  conteudo.lapides = (await dados.listarTudo("lapides")).sort((a, b) => (a.id < b.id ? -1 : 1));
  const resumo = await resumir(conteudo);
  const base = { app: "bussola", produto: "mnemosyne", formato: 2, exportadoEm: new Date().toISOString() };
  const arquivo = senha
    ? { ...base, cifrado: await cifrarArquivo({ resumo, dados: conteudo }, senha) }
    : { ...base, resumo, dados: conteudo };
  return { arquivo, resumo, ilegiveis };
}

const invalido = (msg) => { throw new Error(msg); };

export function precisaSenha(obj) { return !!(obj && obj.app === "bussola" && obj.cifrado); }

// Abre e confere o arquivo inteiro antes de qualquer gravação. Devolve { formato, exportadoEm, dados }.
export async function abrirArquivo(obj, senha = null) {
  if (!obj || typeof obj !== "object" || obj.app !== "bussola") invalido("Este arquivo não parece um backup da Mnemosyne nem da Bússola.");
  if (obj.formato !== 1 && obj.formato !== 2) invalido("Este backup foi feito por uma versão mais nova do aplicativo. Atualize antes de importar.");
  let corpo = obj;
  if (obj.cifrado) corpo = await decifrarArquivo(obj.cifrado, senha || "");
  const conteudo = corpo.dados;
  if (!conteudo || typeof conteudo !== "object" || Array.isArray(conteudo)) invalido("O backup está incompleto.");
  if (obj.formato === 2) {
    if (corpo.resumo?.sha256 !== (await resumir(conteudo)).sha256) invalido("O backup está incompleto ou foi alterado depois de exportado.");
  }
  for (const nome of [...dados.DE_BACKUP, "ajustes", "lapides"]) {
    const lista = conteudo[nome] ?? [];
    if (!Array.isArray(lista)) invalido(`Backup com formato inválido em "${nome}".`);
    const vistos = new Set();
    for (const r of lista) {
      const chave = r && typeof r === "object" ? r[dados.LOJAS[nome]] : null;
      if (typeof chave !== "string" || !chave || chave.length > 300) invalido(`Registro sem identificação em "${nome}".`);
      if (vistos.has(chave)) invalido(`Registro repetido em "${nome}".`);
      vistos.add(chave);
      if (r.cifra || r.ilegivel) invalido("O backup contém registros cifrados que não podem ser abertos.");
      if (nome !== "ajustes") conferirForma(nome, r);
    }
  }
  const limpo = {};
  for (const nome of dados.DE_BACKUP) limpo[nome] = conteudo[nome] || [];
  limpo.ajustes = (conteudo.ajustes || []).filter((a) => AJUSTES_PORTATEIS.includes(a.chave));
  limpo.lapides = conteudo.lapides || [];
  return { formato: obj.formato, exportadoEm: obj.exportadoEm, dados: limpo };
}

function conferirForma(nome, r) {
  const erro = () => invalido(`Registro com formato inválido em "${nome}".`);
  if (["diario", "decisoes", "padroes", "identidade", "acontecimentos", "revisoes"].includes(nome)) {
    if (typeof r.criadoEm !== "string" || Number.isNaN(Date.parse(r.criadoEm))) erro();
    for (const k of ["titulo", "texto", "data", "nota", "contexto", "motivos", "expectativas", "lixeiraEm"]) {
      if (r[k] != null && typeof r[k] !== "string") erro();
    }
    for (const k of LISTAS) if (r[k] != null && !Array.isArray(r[k])) erro();
    for (const k of ["tags", "alternativas", "fatos", "hipoteses"]) if ((r[k] || []).some((x) => typeof x !== "string")) erro();
    for (const k of ["refs", "historico", "revisoes"]) if ((r[k] || []).some((x) => !x || typeof x !== "object")) erro();
  }
  if (r.rev != null && !(Number.isInteger(r.rev) && r.rev >= 0)) erro();
}

// modo "juntar": nada do aparelho é alterado. Versões diferentes do mesmo registro ficam as duas.
// modo "substituir": o aparelho fica como o backup, e o que sairia vai para a lixeira.
export async function planejar(backup, lidos, lapides, { modo = "juntar", trazerApagados = false } = {}) {
  const plano = { gravar: [], ajustes: [], lapidesNovas: [], lapidesRetiradas: [] };
  const conta = { novos: 0, iguais: 0, versoes: 0, lixeira: 0, apagados: 0, mantidos: 0 };
  const em = new Date().toISOString();
  const marcas = new Set(lapides.map((l) => l.id));
  const resumo8 = async (r) => (await sha256(canonico(semLixeira(r)))).slice(0, 8);

  for (const nome of dados.DE_BACKUP.filter((n) => n !== "progresso")) {
    const campo = dados.LOJAS[nome];
    const aqui = new Map(lidos[nome].map((r) => [r[campo], r]));
    const noBackup = new Set(backup.dados[nome].map((r) => r[campo]));
    for (const r of backup.dados[nome]) {
      const marca = `${nome}:${r[campo]}`;
      if (marcas.has(marca)) {
        if (!trazerApagados) { conta.apagados++; continue; }
        plano.lapidesRetiradas.push(marca);
      }
      const local = aqui.get(r[campo]);
      if (!local || local.ilegivel) {
        plano.gravar.push({ nome, registro: local ? { ...r, rev: Math.max(r.rev || 0, (local.rev || 0) + 1) } : r });
        conta.novos++;
      } else if (modo === "juntar") {
        if (canonico(semLixeira(r)) === canonico(semLixeira(local))) { conta.iguais++; continue; }
        if (campo !== "id") { conta.mantidos++; continue; } // a chave é a data ou o conceito: não cabem dois
        const id = `${r.id}~${await resumo8(r)}`; // o mesmo arquivo importado de novo não duplica
        if (aqui.has(id) || marcas.has(`${nome}:${id}`) || noBackup.has(id)) { conta.iguais++; continue; }
        plano.gravar.push({ nome, registro: { ...r, id, rev: 1, conflitoDe: r.id } });
        conta.versoes++;
      } else {
        if (canonico(semControle(r)) === canonico(semControle(local))) { conta.iguais++; continue; }
        if (campo === "id" && canonico(semLixeira(r)) !== canonico(semLixeira(local))) {
          const id = `${local.id}~${await resumo8(local)}`;
          if (!aqui.has(id) && !noBackup.has(id) && !marcas.has(`${nome}:${id}`)) {
            plano.gravar.push({ nome, registro: { ...local, id, rev: 1, conflitoDe: local.id, lixeiraEm: em } });
            conta.lixeira++;
          }
        }
        plano.gravar.push({ nome, registro: { ...r, rev: (local.rev || 0) + 1 } });
        conta.versoes++;
      }
    }
    if (modo === "substituir") {
      for (const local of lidos[nome]) {
        if (noBackup.has(local[campo]) || local.lixeiraEm || local.ilegivel) continue;
        plano.gravar.push({ nome, registro: { ...local, rev: (local.rev || 0) + 1, lixeiraEm: em } });
        conta.lixeira++;
      }
    }
  }

  // Progresso não tem versões em conflito: uma lição concluída em qualquer dos lados está concluída.
  const progressoAqui = new Map(lidos.progresso.map((p) => [p.licaoId, p]));
  const maior = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
  for (const p of backup.dados.progresso) {
    const l = progressoAqui.get(p.licaoId);
    const registro = !l || modo === "substituir" ? { ...l, ...p }
      : { ...p, ...l, abertaEm: maior(l.abertaEm, p.abertaEm) || null, concluidaEm: l.concluidaEm || p.concluidaEm || null };
    if (!l || canonico(registro) !== canonico(l)) plano.gravar.push({ nome: "progresso", registro });
  }
  if (modo === "substituir") plano.ajustes = backup.dados.ajustes;
  // Uma exclusão definitiva feita no outro aparelho não apaga nada aqui; só impede que um backup antigo a desfaça.
  for (const l of backup.dados.lapides) {
    const corte = l.id.indexOf(":");
    const nome = l.id.slice(0, corte);
    const existe = lidos[nome]?.some((r) => r[dados.LOJAS[nome]] === l.id.slice(corte + 1));
    if (!marcas.has(l.id) && !existe) plano.lapidesNovas.push(l);
  }
  return { plano, conta };
}

export async function importar(backup, opcoes) {
  const lidos = await lerAparelho();
  const lapides = await dados.listarTudo("lapides");
  const modulos = await dados.obter("ajustes", "modulos");
  const { plano, conta } = await planejar(backup, lidos, lapides, opcoes);
  if (!modulos && opcoes?.modo !== "substituir") plano.ajustes = backup.dados.ajustes;
  await dados.aplicarPlano(plano, lidos, lapides, modulos);
  return conta;
}

// Só lê: diz se o que está no aparelho bate com o arquivo. É a prova usada na mudança de endereço.
// Reabrir uma lição muda a data de abertura, e isso não é diferença: no progresso vale a conclusão.
export async function comparar(backup) {
  const igual = (nome, l, x) => (nome === "progresso" ? !x.concluidaEm || !!l.concluidaEm : canonico(semControle(l)) === canonico(semControle(x)));
  const lidos = await lerAparelho();
  const r = { iguais: 0, diferentes: 0, faltam: 0, soAqui: 0, ilegiveis: 0 };
  for (const nome of dados.DE_BACKUP) {
    const campo = dados.LOJAS[nome];
    const aqui = new Map(lidos[nome].map((x) => [x[campo], x]));
    for (const x of backup.dados[nome]) {
      const l = aqui.get(x[campo]);
      aqui.delete(x[campo]);
      if (!l) r.faltam++;
      else if (l.ilegivel) r.ilegiveis++;
      else if (igual(nome, l, x)) r.iguais++;
      else r.diferentes++;
    }
    r.soAqui += aqui.size;
  }
  r.ajustesDiferentes = 0;
  for (const ajuste of backup.dados.ajustes) {
    const local = await dados.obter("ajustes", ajuste.chave);
    if (canonico(local) !== canonico(ajuste)) r.ajustesDiferentes++;
  }
  const marcas = new Set((await dados.listarTudo("lapides")).map((l) => l.id));
  r.marcasFaltam = backup.dados.lapides.filter((l) => !marcas.has(l.id)).length;
  return r;
}
