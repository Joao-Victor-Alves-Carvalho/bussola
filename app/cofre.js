// Cifra dos registros íntimos. Só funções puras sobre o WebCrypto: não conhece o banco nem a tela.
//
// - Uma chave de dados aleatória (AES-GCM 256) cifra cada registro.
// - A senha não cifra os registros: ela embrulha a chave de dados (PBKDF2-SHA-256).
//   Por isso trocar a senha não exige regravar nada.
// - Um código de recuperação embrulha a mesma chave. Sem senha e sem código, os dados não voltam.
// - A chave aberta vive só na memória da aba.

export const ITERACOES = 600000;
export const SENHA_MINIMA = 10;
const texto = new TextEncoder();
const leitor = new TextDecoder("utf-8", { fatal: true });

export class ErroSenha extends Error {
  constructor() { super("Senha ou código incorreto."); this.name = "ErroSenha"; }
}

export function paraBase64(bytes) {
  const b = new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function deBase64(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
const aleatorio = (n) => crypto.getRandomValues(new Uint8Array(n));

async function derivar(segredo, sal, iteracoes, usos) {
  const base = await crypto.subtle.importKey("raw", texto.encode(segredo.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteracoes },
    base, { name: "AES-GCM", length: 256 }, false, usos);
}

async function selar(chave, bytes, contexto) {
  const iv = aleatorio(12);
  const dados = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: texto.encode(contexto) }, chave, bytes);
  return { iv: paraBase64(iv), dados: paraBase64(dados) };
}
async function abrirSelo(chave, selo, contexto) {
  return new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: deBase64(selo.iv), additionalData: texto.encode(contexto) }, chave, deBase64(selo.dados)));
}

const importarChave = (bruta) => crypto.subtle.importKey("raw", bruta, "AES-GCM", false, ["encrypt", "decrypt"]);

async function embrulhar(bruta, segredo, id, papel) {
  const sal = aleatorio(16);
  const chave = await derivar(segredo, sal, ITERACOES, ["encrypt"]);
  return { sal: paraBase64(sal), iteracoes: ITERACOES, ...(await selar(chave, bruta, `cofre|${id}|${papel}`)) };
}
async function desembrulhar(pacote, segredo, id, papel) {
  // Limite: um arquivo adulterado não pode travar o aparelho pedindo iterações demais.
  if (!(pacote.iteracoes >= 100000 && pacote.iteracoes <= 5000000)) throw new ErroSenha();
  try {
    const chave = await derivar(segredo, deBase64(pacote.sal), pacote.iteracoes, ["decrypt"]);
    return await abrirSelo(chave, pacote, `cofre|${id}|${papel}`);
  } catch (e) { throw new ErroSenha(); }
}

// Código com 120 bits, sem letras que se confundem (I, L, O, U).
const ALFABETO = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function novoCodigo() {
  const letras = Array.from(aleatorio(24), (b) => ALFABETO[b & 31]).join("");
  return letras.match(/.{4}/g).join("-");
}
export function limparCodigo(c) {
  return c.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
}

export async function criarCofre(senha, id) {
  const bruta = aleatorio(32);
  const codigo = novoCodigo();
  const registro = {
    chave: "cofre", versao: 1, id,
    senha: await embrulhar(bruta, senha, id, "senha"),
    codigo: await embrulhar(bruta, limparCodigo(codigo), id, "codigo")
  };
  return { registro, codigo, sessao: { id, chave: await importarChave(bruta) } };
}

export async function abrirComSenha(registro, senha) {
  return { id: registro.id, chave: await importarChave(await desembrulhar(registro.senha, senha, registro.id, "senha")) };
}

// Recebe a senha atual ou o código e devolve um cofre com senha e código novos, com a mesma chave de dados.
export async function trocarSenha(registro, { senhaAtual, codigo }, senhaNova) {
  const bruta = codigo != null
    ? await desembrulhar(registro.codigo, limparCodigo(codigo), registro.id, "codigo")
    : await desembrulhar(registro.senha, senhaAtual, registro.id, "senha");
  const novo = novoCodigo();
  return {
    registro: {
      ...registro,
      senha: await embrulhar(bruta, senhaNova, registro.id, "senha"),
      codigo: await embrulhar(bruta, limparCodigo(novo), registro.id, "codigo")
    },
    codigo: novo,
    sessao: { id: registro.id, chave: await importarChave(bruta) }
  };
}

// O contexto (gaveta, chave e revisão) impede trocar um registro cifrado por outro sem que se perceba.
export const cifrar = (sessao, valor, contexto) => selar(sessao.chave, texto.encode(JSON.stringify(valor)), contexto);
export async function decifrar(sessao, selo, contexto) {
  return JSON.parse(leitor.decode(await abrirSelo(sessao.chave, selo, contexto)));
}

// Arquivo de backup protegido por senha própria.
export async function cifrarArquivo(valor, senha) {
  const sal = aleatorio(16);
  const chave = await derivar(senha, sal, ITERACOES, ["encrypt"]);
  return { sal: paraBase64(sal), iteracoes: ITERACOES, ...(await selar(chave, texto.encode(JSON.stringify(valor)), "backup")) };
}
export async function decifrarArquivo(pacote, senha) {
  if (!(pacote.iteracoes >= 100000 && pacote.iteracoes <= 5000000)) throw new ErroSenha();
  try {
    const chave = await derivar(senha, deBase64(pacote.sal), pacote.iteracoes, ["decrypt"]);
    return JSON.parse(leitor.decode(await abrirSelo(chave, pacote, "backup")));
  } catch (e) { throw new ErroSenha(); }
}

export async function sha256(t) {
  const h = await crypto.subtle.digest("SHA-256", texto.encode(t));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}
