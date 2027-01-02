# Publicação definitiva na Cloudflare Pages

## Estado

**Pronta para publicar, ainda não publicada.** Atualizado em 2 de janeiro de 2027.

| Item | Situação |
| --- | --- |
| Código definitivo | commit `677b7c4`, no [PR #2](https://github.com/Joao-Victor-Alves-Carvalho/bussola/pull/2) (`claude/mnemosyne`). Os commits seguintes são só de documentação |
| O que o PR #2 reúne | a `main` atual (com o PR #1), a evolução do Claude Code, a revisão do Codex e as correções do WebKit. Não há outro PR aberto nem conflito |
| Versões | aplicativo 2.0.0, service worker 4, identidade Renaissance Design 0.2.0 |
| Sincronização e integrações | não existem no código. A política de segurança só permite conexões com o próprio endereço |
| Bússola | intacta no GitHub Pages, que publica a `main` (`a5bf589`) |

## Não faça o merge do PR #2 na `main`

O GitHub Pages publica a `main` sozinho. O merge trocaria a Bússola pela Mnemosyne no endereço que tem registros reais,
e a mudança do banco não tem volta. A Mnemosyne sai da branch **`producao`**, e a `main` fica como está até o fim da
migração.

## Ações manuais indispensáveis

### 1. Preparar a branch (GitHub)

1. Criar a branch `producao` a partir da `main`.
2. No PR #2, trocar a base de `main` para `producao`, tirar do rascunho e fazer o merge.

Isso não publica nada enquanto a Cloudflare não estiver ligada.

### 2. Criar o projeto (Cloudflare)

Em **Workers & Pages › Create application › Pages › Connect to Git**. Os nomes do painel podem variar um pouco. Se a tela
pedir "Deploy command", é o fluxo de Workers: volte e escolha **Pages**.

Ao ligar o GitHub, escolha **Only select repositories** e marque só `bussola`.

| Campo | Valor |
| --- | --- |
| Project name | `mnemosyne` ou outro. **Define o endereço `<nome>.pages.dev`. Escolha antes de usar:** os dados ficam presos ao endereço |
| Production branch | `producao` |
| Framework preset | None |
| Build command | `npm run publicar` |
| Build output directory | `publicar` |
| Root directory | vazio |
| Variável `SKIP_DEPENDENCY_INSTALL` | `1` (o projeto não tem dependências) |
| Versão do Node | 22, já definida em `.node-version` |
| Functions, bancos, outras variáveis e segredos | nenhum |

### 3. Ajustar depois de criar

1. **Settings › Builds › Branch control › Preview branch: None.** Sem isso, cada branch ganha um endereço público próprio.
2. **Web Analytics: desligado.** Ele acrescenta um script ao `index.html`. O service worker confere cada arquivo e
   recusaria a instalação.
3. Não ponha Cloudflare Access na frente do endereço: a tela de login impede a atualização do service worker.
4. Com domínio próprio, use um subdomínio só da Mnemosyne, desligue Rocket Loader, ofuscação de e-mail e qualquer
   recurso que altere páginas, e ligue-o **só a este projeto**, nunca ao GitHub Pages da Bússola.

### 4. Conferir a publicação

1. `curl -sI https://ENDERECO/` deve mostrar `content-security-policy` com `frame-ancestors 'none'`,
   `strict-transport-security` e `cache-control: no-cache`.
2. `curl -sI https://ENDERECO/app/nao-existe.js` deve responder 404.
3. Num computador com o repositório e o Playwright: `ENDERECO=https://ENDERECO/ node ferramentas/testes/pacote.mjs`. Usa
   dados fictícios e um perfil descartável.
4. Seguir [INSTALACAO.md](INSTALACAO.md), começando pelo ensaio com dados fictícios.

Use sempre o endereço principal. Cada publicação também tem um endereço com código (`abc123.<nome>.pages.dev`), que é
outra origem: registros escritos ali não aparecem no principal.

## Cabeçalhos

O build gera `_headers` para todos os arquivos: a política do `index.html` mais `frame-ancestors 'none'`, HSTS de um ano,
`nosniff`, `X-Frame-Options: DENY`, `no-referrer`, câmera, microfone e localização bloqueados, isolamento de origem,
`noindex` e `no-cache`. A fonte é `ferramentas/montar-site.mjs`. A `404.html` existe porque, sem ela, a Cloudflare
responde com a página inicial para arquivos que faltam.

O endereço é público: quem tiver o link abre o aplicativo vazio. Os registros não saem do aparelho. A Cloudflare vê o que
qualquer hospedagem vê, como IP e horário de acesso.

## Testes

Só com dados fictícios.

- No commit `677b7c4`, **202/202 no Chromium e 202/202 no WebKit**
  ([execução](https://github.com/Joao-Victor-Alves-Carvalho/bussola/actions/runs/53271113873)). Inclui a instalação do
  site definitivo por HTTPS, o uso sem rede, o cofre opcional e a importação de um backup da Bússola publicada
- O site definitivo também passou, 14/14 no Chromium, no servidor local da própria Cloudflare (`wrangler pages dev`
  4.177.0), com o redirecionamento de `/index.html`, a 404 e o `_headers` reais.
- O build de um clone limpo e raso, como o da Cloudflare, saiu idêntico ao local.
- **Não testado:** a Cloudflare de verdade e os aparelhos físicos.

## Pendências impeditivas

Para publicar:

1. Autorização de João para criar `producao` e fazer o merge do PR #2 nela.
2. Criar o projeto na Cloudflare. Esta sessão não tem acesso à conta.
3. Escolher o endereço: `<nome>.pages.dev` ou domínio próprio. Trocar depois exige outra migração.

Para usar com dados reais, além dessas: concluir o ensaio de [INSTALACAO.md](INSTALACAO.md) em cada aparelho.

## Backup

- A hospedagem não guarda nenhum registro. **Voltar uma versão não recupera dados; só o arquivo de backup recupera.**
- Antes de migrar, exporte a Bússola em cada aparelho e guarde o arquivo fora dele.
- Com a Mnemosyne em uso, exporte um backup com senha antes de cada atualização e periodicamente. Guarde a senha do
  arquivo e o código de recuperação fora do aparelho.
- A Bússola fica no ar e com os dados dela até cumprir os critérios de [MIGRACAO.md](MIGRACAO.md).

## Atualização e rollback

**Atualizar:** trabalhar numa branch `claude/**`, rodar uma vez `npm run carimbar -- --nova` e depois
`npm run empacotar`, abrir PR para `producao` e fazer o merge com os testes verdes. O `npm run verificar` acusa quando o
número já foi publicado em `main` ou `producao`.

**Se algo der errado, a correção é sempre uma versão com número maior:**

1. Reverter o commit com problema (`git revert`) numa branch nova.
2. Rodar `npm run carimbar -- --nova` e `npm run empacotar`.
3. Fazer o merge em `producao`. Os aparelhos mostram o aviso **Atualizar**.

**Não use "Rollback to this deployment" na Cloudflare.** Ele republica um `sw.js` com número menor, e um código antigo
pode não abrir um banco mais novo. Se o site publicado estiver quebrado, os aparelhos que já têm o aplicativo continuam
com a versão guardada enquanto a correção não chega.

**Na primeira publicação,** se algo falhar antes da migração, não há o que desfazer: a Bússola continua no endereço dela.
Não apague o projeto da Cloudflare depois que houver registros nele.
