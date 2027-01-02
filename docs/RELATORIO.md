# Relatório da evolução para Mnemosyne

Branch `claude/mnemosyne`, a partir da `main` em `a5bf589`. Sem merge, sem publicação e sem mudança em outros
repositórios. Identidade: renaissance-design no commit `9678910980824b1224ed5889b590817146a35118`, versão 0.2.0.

## O que foi preservado

- As três trilhas, as quatro lições e as práticas, sem nenhuma mudança em `conteudo/` e `dados/`.
- Reflexões, progresso e as gavetas que a Bússola já tinha reservado, mesmo sem tela (`checkins`, `apostas`,
  `identificacoes`).
- Os endereços internos antigos. `#/observar` agora leva ao Diário.
- A leitura dos backups da Bússola.
- O isolamento de caches publicado no PR #1, agora mais restrito.

**Áudios:** não há nenhum arquivo de áudio no repositório nem na versão publicada. Eram da fase 2, que não começou. O
service worker continua preparado para `audio/`.

## O que foi acrescentado

Os oito itens pedidos: Diário, Decisões, Padrões, Identidade, Linha do tempo, Biblioteca, Revisões e configuração de
módulos. Além deles, o que a privacidade exigiu: senha com código de recuperação, lixeira, exclusão definitiva,
rascunho automático, aviso de conflito entre abas, backup cifrado e conferível.

## Riscos encontrados e corrigidos

| Risco | Correção |
| --- | --- |
| O `sw.js` publicado (versão 2) apaga qualquer cache `bussola-v<n>` diferente do seu, inclusive o de uma versão nova em espera | A versão 3 assume na hora quando vem da 1 ou da 2, confere o cache ao ativar e só apaga números menores |
| Código novo e antigo podiam se misturar, porque cada arquivo vinha da rede separadamente | Cada versão é baixada inteira e conferida por SHA-256 |
| Importar backup substituía tudo sem volta | Juntar é o padrão; substituir manda para a lixeira |
| Uma aba podia sobrescrever a outra | Revisão conferida na gravação |
| Aba antiga aberta travava a atualização do banco em silêncio | A tela pede para fechar as outras abas e continua sozinha |
| Ao voltar depois de 5 minutos, a tranca podia descartar um rascunho ainda em gravação (achado nos testes) | Trancar espera a gravação terminar |
| Dois toques rápidos nos módulos podiam se desfazer (achado nos testes) | Uma mudança por vez |

## Testes

Níveis conforme o Core: 1, navegador de computador; 2, emulação; 3, motor WebKit; 4, aparelho físico.

| Conjunto | Chromium (níveis 1 e 2) | WebKit (nível 3) |
| --- | --- | --- |
| Biblioteca | 20/20 | 20/20 |
| Módulos | 29/29 | 29/29 |
| Rascunhos e conflitos | 9/9 | 9/9 |
| Lixeira e exclusão | 9/9 | 9/9 |
| Senha e backup | 28/28 | 28/28 |
| Tranca e véu | 6/6 | 6/6 |
| Privacidade | 5/5 | 5/5 |
| Aparelhos emulados | 9/9 | 9/9 |
| Migração | 22/22 | 22/22 |
| Service worker | 21/21 | 21/21 |
| **Total** | **158/158** | **158/158** |

Resultado da integração contínua no commit `46a6238`. Os documentos vieram depois, sem mudança no aplicativo.

**Uma falha investigada.** Na primeira execução no WebKit, três verificações de "caches de outros aplicativos intactos"
falharam: os caches continuavam lá, mas sem as entradas. Um controle sem a Mnemosyne mostrou que esse motor perde o que
uma página grava na Cache Storage se ela fecha em seguida. Era a preparação do teste. Agora os caches são criados pelo
service worker do outro aplicativo, como na vida real, e conferidos antes de a Mnemosyne entrar. Com um `sw.js` alterado
de propósito para apagar demais, o teste falha.

As sete telas emuladas: iPhone 15 (retrato, paisagem e tema escuro), Tab S6 Lite (retrato e paisagem), computador de
1366 px e tela de 320 px. Em cada uma, 20 telas foram abertas para conferir rolagem lateral e alvos de toque de 44 px.

O teste de migração usa o **código publicado de verdade**, tirado do Git, para criar os dados, e compara cada registro
depois da atualização e da cifra. Todos os dados são fictícios.

Para repetir: `npm test`, com Playwright 1.63.0. O WebKit roda em `.github/workflows/testes.yml`, que só testa.

## Não verificado

- **Aparelhos físicos (nível 4).** iPhone 15 e Galaxy Tab S6 Lite. Emular um iPhone no WebKit para Linux não é o Safari
  do iOS.
- No aparelho: instalação, troca de ícone, véu no seletor de aplicativos, teclado sobre o formulário, exportação de
  arquivo pelo app instalado, tempo de abertura com a senha e leitores de tela.
- A atualização no endereço real do GitHub Pages. Foi simulada em `/bussola/`, ao lado de uma Alexandria fictícia.
- Revisão de segurança por outra pessoa. A cifra usa só o WebCrypto, mas o desenho merece essa leitura.
- Uso com muitos milhares de registros. O teste mais pesado tem cerca de 300.

## Limites conhecidos

- Em origem dividida, a senha protege o que está guardado, não a página aberta. Ver
  [ARQUITETURA.md](ARQUITETURA.md#proteção).
- Trancar vale para a aba em que se toca; outra aba aberta tranca pelo próprio tempo.
- A arquitetura do Core pede origem própria antes do primeiro registro real. A senha obrigatória reduz o risco, mas não
  cumpre essa regra. É uma decisão de João.
- O repositório é público e agora contém o símbolo e o logotipo, de direitos reservados, que estão em um repositório
  privado.
