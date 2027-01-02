# Mnemosyne (antes Bússola): como trabalhar neste projeto

App pessoal de memória e autoconhecimento (PWA local-first; Bússola no GitHub Pages, Mnemosyne na Cloudflare Pages). Idioma do usuário: português do Brasil.
Projeto independente da Jornada do Herói: **não misture os dois repositórios**. Só ideias podem ser reaproveitadas.
Leia `docs/ARQUITETURA.md` antes de mudar dados, senha, backup ou service worker.
Este repositório é público. A especificação original do usuário tem dados pessoais e não vai para cá.

## Regras que não se quebram
- Nunca use dados reais em testes, capturas, documentos ou commits. Agentes não leem o diário nem backups reais.
- Nada de diagnóstico, classificação automática, IA, metas obrigatórias ou notificações de cobrança.
- Nenhum outro aplicativo pesquisa ou lê registros. O aviso entre abas não leva conteúdo.
- Não mude o nome do banco (`bussola`), dos caches (`bussola-v<n>`), nem o endereço, `start_url` e `scope`.
- Mudança de endereço só com o plano de `docs/MIGRACAO.md` e a aprovação do usuário.
- A `main` publica a Bússola, que tem dados reais: **a Mnemosyne não entra na `main`** até o fim da migração. Ela sai da
  branch `producao` (`docs/PUBLICACAO.md`).
- Merge e publicação só com autorização explícita.

## Regras de conteúdo
- Tom acolhedor, direto e sem jargão, como um amigo que estudou o assunto.
- Educativo, **nunca diagnóstico**: "você pode se identificar", nunca "você tem".
- Cite autores e marque `evidencia`: `consolidado`, `com-bom-suporte` ou `popular-mas-debatido`. Seja honesto sobre os debates.
- Não invente estudos, números ou títulos de livros. Na dúvida, cite menos.
- A tela "Quando buscar ajuda" (`app/telas/ajuda.js`) é fixa e precisa estar sempre a um toque.

## Nova lição
1. Crie `conteudo/trilhas/<pasta>/<NN-nome>.md` no formato descrito no topo de `ferramentas/montar-conteudo.mjs`.
   Use de 3 a 5 sinais e de 1 a 3 perguntas. O texto deve ter de 5 a 10 minutos de leitura (a duração é calculada sozinha).
2. Rode `npm run conteudo` e `npm run carimbar`. O primeiro valida e gera `dados/conteudo.json` (commite os dois).

## Código
- Sem framework e sem build: módulos ES em `app/`. Os dados passam só por `app/dados.js`; as telas não acessam o banco.
- Campo ou módulo novo: descreva em `app/modulos.js`. Gaveta nova: aumente `VERSAO_BANCO`, só acrescente, e cubra em
  `ferramentas/testes/migracao.mjs`. Conteúdo íntimo entra em `INTIMAS`.
- Todo texto do usuário passa por `esc()` antes de virar HTML.
- Visual: classes `ren-*`. `renaissance/` não se edita; atualize pelo script do renaissance-design.
- Nada de analytics, CDNs ou chamadas externas. Tudo local.
- Depois de mudar qualquer arquivo do app: `npm run carimbar` e `npm run empacotar`. Antes do commit: `npm test`.
- Service worker: a origem do GitHub Pages é dividida com outros apps. O `sw.js` só pode ler, gravar e apagar caches
  `bussola-v<número>`, e só apaga números menores. Uma vez por publicação: `npm run carimbar -- --nova`.
  **Nunca** restaure um `sw.js` anterior; a correção é sempre uma versão nova.

## Áudio (fase 2)
- Mesmo modelo da Jornada: o roteiro (`# Narração`) é gerado uma única vez em `audio/<hash>.mp3`, e o hash considera roteiro, voz e ajustes. Só gera o que for novo ou tiver mudado. Antes de gerar em lote, mostrar a estimativa de caracteres.
- A chave fica em `.env` (`ELEVENLABS_API_KEY`) e nunca é commitada. No ambiente da nuvem, o proxy injeta a chave para api.elevenlabs.io.
- O `voice_id` escolhido fica em `config/voz.json` (pode virar a voz da Joy).
