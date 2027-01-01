// Módulos do aplicativo. Ocultar um módulo só o tira das telas: os dados continuam guardados e no backup.
import * as dados from "./dados.js";

const linha = (nome, rotulo, extra = {}) => ({ nome, rotulo, tipo: "linha", ...extra });
const texto = (nome, rotulo, extra = {}) => ({ nome, rotulo, tipo: "texto", ...extra });
const lista = (nome, rotulo, extra = {}) => ({ nome, rotulo, tipo: "lista", ...extra });
const TAGS = { nome: "tags", rotulo: "Tags", tipo: "tags", dica: "Separe por espaço ou vírgula. Exemplo: cansaço trabalho" };
const REFS = { nome: "refs", rotulo: "Ligado a", tipo: "refs" };
const data = (rotulo) => ({ nome: "data", rotulo, tipo: "data" });

export const TIPOS_IDENTIDADE = { valor: "Valor", principio: "Princípio", caracteristica: "Característica percebida", preferencia: "Preferência", limite: "Limite" };
export const SITUACOES_PADRAO = { observando: "Ainda observando", sentido: "Faz sentido para mim", descartada: "Descartei" };
export const PRECISOES = { dia: "Dia exato", mes: "Só o mês", ano: "Só o ano" };
export const AVALIACOES = { manteria: "Decidiria igual", mudaria: "Decidiria diferente", incerto: "Ainda não sei" };

export const MODULOS = [
  {
    id: "diario", nome: "Diário", loja: "diario", icone: "editar", novo: "Escrever", um: "registro do diário",
    descricao: "Registros livres, com data e tags.",
    vazio: "Nenhum registro ainda. Escreva o que quiser, do tamanho que quiser.",
    campos: [
      linha("titulo", "Título (opcional)", { max: 160 }),
      data("Data"),
      { nome: "pergunta", rotulo: "Pergunta (opcional)", tipo: "pergunta" },
      texto("texto", "Texto", { obrigatorio: true, alto: true }),
      TAGS, REFS
    ]
  },
  {
    id: "decisoes", nome: "Decisões", loja: "decisoes", icone: "mapa", novo: "Registrar decisão", um: "decisão",
    descricao: "O que você decidiu, por quê e o que esperava.",
    vazio: "Nenhuma decisão registrada. Anotar os motivos agora ajuda a entender a escolha depois.",
    campos: [
      linha("titulo", "Decisão tomada", { obrigatorio: true, max: 200 }),
      data("Data"),
      texto("contexto", "Contexto", { dica: "O que estava acontecendo." }),
      lista("alternativas", "Alternativas consideradas", { dica: "Uma por linha." }),
      texto("motivos", "Motivos"),
      texto("expectativas", "O que você espera que aconteça"),
      TAGS, REFS
    ]
  },
  {
    id: "padroes", nome: "Padrões", loja: "padroes", icone: "padroes", novo: "Anotar padrão", um: "padrão",
    descricao: "Observações que se repetem, com fatos e hipóteses em separado.",
    vazio: "Nenhum padrão anotado. Quando notar algo que se repete, registre os fatos antes de explicar.",
    campos: [
      linha("titulo", "O que se repete", { obrigatorio: true, max: 200 }),
      lista("fatos", "Fatos", { obrigatorio: true, dica: "O que aconteceu, sem interpretação. Um por linha." }),
      lista("hipoteses", "Hipóteses", { dica: "O que talvez explique. São possibilidades suas, não conclusões. Uma por linha." }),
      { nome: "situacao", rotulo: "Como você vê isso hoje", tipo: "escolha", opcoes: SITUACOES_PADRAO },
      { ...REFS, rotulo: "Registros em que isso aparece" }, TAGS
    ]
  },
  {
    id: "identidade", nome: "Identidade", loja: "identidade", icone: "onda", novo: "Acrescentar", um: "item de identidade",
    descricao: "Valores, princípios, preferências e limites, nas suas palavras.",
    vazio: "Nada aqui ainda. Este espaço é descrito por você e pode mudar quando você mudar.",
    campos: [
      { nome: "tipo", rotulo: "Tipo", tipo: "escolha", opcoes: TIPOS_IDENTIDADE },
      linha("titulo", "Nas suas palavras", { obrigatorio: true, max: 300 }),
      texto("nota", "Por que isso importa (opcional)"),
      data("Percebo isso desde"),
      REFS
    ]
  },
  {
    id: "linha", nome: "Linha do tempo", loja: "acontecimentos", icone: "calendario", novo: "Acrescentar acontecimento", um: "acontecimento",
    descricao: "Acontecimentos que marcaram, ligados a decisões e reflexões.",
    vazio: "Nenhum acontecimento ainda.",
    campos: [
      linha("titulo", "O que aconteceu", { obrigatorio: true, max: 200 }),
      data("Quando"),
      { nome: "precisao", rotulo: "Precisão da data", tipo: "escolha", opcoes: PRECISOES },
      texto("texto", "Detalhes (opcional)"),
      TAGS, REFS
    ]
  },
  {
    id: "biblioteca", nome: "Biblioteca", icone: "lista",
    descricao: "Lições, práticas e conceitos para se entender melhor."
  },
  {
    id: "revisoes", nome: "Revisões", loja: "revisoes", icone: "conexoes", novo: "Escrever revisão", um: "revisão",
    descricao: "Comparar períodos e reencontrar decisões antigas, quando quiser.",
    vazio: "Nenhuma revisão guardada.",
    campos: [
      linha("titulo", "Título", { obrigatorio: true, max: 200 }),
      { nome: "a", rotulo: "Primeiro período", tipo: "periodo" },
      { nome: "b", rotulo: "Segundo período", tipo: "periodo" },
      texto("texto", "O que você percebeu", { alto: true }),
      REFS
    ]
  }
];

export const porId = (id) => MODULOS.find((m) => m.id === id);
export const porLoja = (loja) => MODULOS.find((m) => m.loja === loja);

// Uma mudança por vez, e toda leitura espera a gravação em curso: dois toques rápidos não se desfazem.
let gravando = Promise.resolve();
async function lerOcultos() {
  const v = await dados.ajuste("modulos", {});
  return new Set((Array.isArray(v?.ocultos) ? v.ocultos : []).filter((id) => porId(id)));
}
export async function ocultos() {
  await gravando.catch(() => {});
  return lerOcultos();
}
export function definirOculto(id, oculto) {
  gravando = gravando.catch(() => {}).then(async () => {
    const o = await lerOcultos();
    if (oculto) o.add(id); else o.delete(id);
    await dados.guardarAjuste("modulos", { ocultos: [...o] });
  });
  return gravando;
}
export async function visiveis() {
  const o = await ocultos();
  return MODULOS.filter((m) => !o.has(m.id));
}

// Perguntas facultativas do diário. Abertas, sem resposta certa.
export const PERGUNTAS = [
  "O que ocupou a minha cabeça hoje?",
  "O que me deu energia e o que me tirou?",
  "O que eu senti e ainda não disse a ninguém?",
  "Que momento de hoje eu quero lembrar?",
  "O que eu faria de novo do mesmo jeito?",
  "O que está pedindo mais tempo antes de uma decisão?",
  "Do que eu precisei e não pedi?",
  "O que mudou desde a última vez que escrevi?"
];
