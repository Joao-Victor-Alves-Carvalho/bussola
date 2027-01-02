# HANDOFF

**Comece por [PUBLICACAO.md](PUBLICACAO.md):** estado, commit definitivo, configuração da Cloudflare, pendências, backup e
rollback. O roteiro dos aparelhos é [INSTALACAO.md](INSTALACAO.md). Abaixo fica o histórico que levou até ali.

A etapa de publicação acrescentou o build (`npm run publicar`), a `404.html`, a comparação do número do service worker com
a branch `producao` e os testes do site definitivo. Nenhum arquivo do aplicativo mudou.

O PR #2 **não deve entrar na `main`** enquanto a Bússola estiver em uso: a `main` publica o endereço atual dela.

---

Histórico em três partes: a correção do WebKit, o pacote de teste e a revisão independente, que continua valendo. **Nada foi publicado, não houve merge e nenhum dado real foi usado.** O endereço atual da Bússola não mudou.

## 1. Falha da execução 53195872490 no WebKit

**Era defeito real do aplicativo.** Ao tocar em **Atualizar**, o app pedia `location.reload()` uma única vez, quando o
service worker novo assumia. No WebKit, trocar de tela logo depois cancela essa recarga sem avisar. O worker novo ficava
ativo e o cache antigo já tinha sido apagado, mas a tela continuava na versão antiga até ser recarregada à mão.

- **Evidência.** `ferramentas/testes/atualizacao.mjs` foi enviado antes da correção, no commit `77ba0d5`. No WebKit,
  sem nenhum toque não houve falha. Com troca de tela logo depois da troca do worker, 1 de 5 falhou: o registro mostra
  a troca do worker, a navegação 7 ms depois e nenhum `pagehide`. No Chromium não ocorre.
- **Efeito.** Não havia perda de registros. A pessoa via a versão antiga e podia recarregar.
- **Correção.** `recarregarApp`, em `app/main.js`, pede a recarga de novo a cada navegação e a cada 3 segundos, até a
  página sair. O rascunho é guardado antes de cada tentativa. Se não der para guardar, a atualização para e o texto fica.
- **Resultado.** No commit `0112d94`, **186/186 no Chromium e 186/186 no WebKit**, em duas execuções de cada
  ([uma delas](https://github.com/Joao-Victor-Alves-Carvalho/bussola/actions/runs/53266658495)). As duas situações que falhavam foram repetidas 12 vezes por execução no WebKit, 48 ao
  todo, sem nenhuma falha.

## 2. Pacote de teste para origem HTTPS exclusiva

- Arquivo: [`pacotes/mnemosyne-teste.zip`](../pacotes/mnemosyne-teste.zip), SHA-256 no arquivo ao lado. Instruções e
  roteiro para os aparelhos: [HOSPEDAGEM-TESTE.md](HOSPEDAGEM-TESTE.md).
- É gerado por `npm run empacotar`, sempre idêntico para o mesmo código, e `npm run verificar` acusa se ficar velho.
- **O cofre é opcional** na raiz de uma origem exclusiva. No `github.io` continua obrigatório para escrever. Essa regra
  não mudou.
- O pacote se identifica como teste e pede dados fictícios. Traz os cabeçalhos de segurança para Cloudflare Pages e
  Netlify.
- **Defeito encontrado ao preparar:** em hospedagem que redireciona `/index.html` para `/`, como o Cloudflare Pages, o
  app instalado não abria mais (`ERR_FAILED`). Corrigido em `buscarConferido`, no `sw.js`.
- Os testes do pacote usam HTTPS local com certificado provisório. **A hospedagem real não foi testada.**

Revise primeiro: `recarregarApp` em `app/main.js`, `buscarConferido` em `sw.js` e `ferramentas/empacotar.mjs`.

## 3. Revisão independente anterior

A revisão partiu de `af688719200cbd0656434ef476d7d02e413c6ff7` em `claude/mnemosyne`.
A Bússola publicada usada nos ensaios é `a5bf589`. O endereço, a hospedagem, a visibilidade e os identificadores técnicos foram preservados.

**Recomendação:** aprovar para revisão em PR. Condicionar a publicação para uso real à origem HTTPS exclusiva,
à autorização para distribuir os ativos da marca e à validação em iPhone 15 e Galaxy Tab S6 Lite físicos.

### Resultados e correções

- **Bússola e identidade.** `conteudo/` e `dados/` são idênticos aos da base. A suíte cobre biblioteca, lições,
  práticas, reflexões, progresso e rotas antigas. O verificador confirma a integridade do Renaissance Design
  0.2.0. Os testes de telas cobrem os modos claro e escuro, alvos de toque e ausência de rolagem lateral.
- **Módulos.** A suíte cobre Diário, Decisões, Padrões, Identidade, Linha do tempo, Biblioteca e Revisões.
  Ocultar remove o módulo da navegação e da busca e bloqueia o acesso direto. Os registros continuam no banco e
  no backup. Uma restauração por **Juntar** recupera as preferências de módulos se o destino ainda não tiver
  preferências próprias. A conferência indica diferenças de preferências e marcas de exclusão ausentes.
- **Migração.** O banco v2 acrescenta gavetas. Os testes usam a Bússola real para criar dados fictícios e comparam
  cada registro depois da atualização. Uma aba antiga bloqueia a migração até ser fechada. Uma falha na abertura
  do armazenamento permite tentar de novo na mesma aba. Um aborto durante a primeira gravação cifrada reverte
  toda a conversão. Uma falha de cota ao sair do formulário mantém o texto em edição até ser possível gravar.
- **Backup e concorrência.** A importação detecta alterações concorrentes de progresso, marcas de exclusão e
  preferências que seriam gravadas. A conversão confere se a configuração do cofre ainda é a esperada. A suíte
  cobre backups antigos, arquivos inválidos, senha de arquivo incorreta, repetição de importação, lixeira
  e restauração em perfil limpo e entre origens diferentes.
- **Privacidade e offline.** IndexedDB guarda registros e rascunhos cifrados quando o cofre está ligado.
  Os testes verificam que o conteúdo fictício fica fora do cache, dos erros capturados e das mensagens entre
  abas. A exportação exige ação e confirmação. A versão cifrada foi conferida sem conteúdo legível. A opção
  de exportar sem senha cria um arquivo legível por quem tem acesso a ele. Nenhuma integração externa ou com
  Joi Hub está ativa. O service worker v4 mantém o escopo e a família de caches da Bússola. Quando falta
  uma entrada, só aceita da rede o arquivo que corresponde à versão ativa.

### Senha e recuperação

| Situação | Resultado |
| --- | --- |
| Senha incorreta do cofre | A tentativa é recusada. A senha correta continua válida. |
| Senha esquecida, código atual disponível e banco intacto | O código permite criar outra senha e recuperar os registros locais. Guarde o novo código fora do aparelho. |
| Senha alterada | A senha anterior e o código anterior deixam de abrir o cofre local. Cada backup existente conserva a própria senha. |
| Senha e código atuais perdidos, backup acessível | Restaure os registros contidos no arquivo. Alterações posteriores e rascunhos ficam de fora. Confira o arquivo antes de usar **Apagar todos os dados** para recomeçar nesse perfil. |
| Senha e código atuais perdidos, sem backup acessível | Os registros cifrados do banco ficam irrecuperáveis. Metadados legíveis, como progresso, preferências e marcas de exclusão, podem continuar no banco. |
| Banco apagado ou navegador reinstalado sem os dados | Só um backup acessível permite restaurar registros. O código abre o cofre associado ao banco original. |
| Senha do arquivo perdida | O código do cofre não abre o arquivo. Exporte novamente se ainda tiver acesso aos registros originais. |

O cofre protege os registros armazenados quando fechado e continua opcional na raiz de uma origem exclusiva.
Recomenda-se oferecê-lo como escolha explícita nesse endereço, explicando recuperação e incentivando o backup cifrado.
Em origem compartilhada a política atual exige senha para novas escritas. Registros legados continuam legíveis
até concluir a ativação do cofre. Outros aplicativos da mesma origem compartilham permissões do navegador.
A conversão não assegura remoção de resíduos antigos do disco. A tranca vale por aba. Se a gravação do rascunho
falhar, a tentativa de trancar é interrompida para preservar a edição. A validação de privacidade cobre o fluxo
do aplicativo e não inclui perícia no disco, arquivos temporários do sistema operacional ou o seletor de apps.

### Execução e limites

- **169/169 em Chromium e 169/169 em WebKit** com Playwright 1.63.0 no GitHub Actions.
  O código executável e os testes foram verificados no commit `8810b0f`.
  [Execução completa](https://github.com/Joao-Victor-Alves-Carvalho/bussola/actions/runs/53195628477)
- No ambiente local, Chromium passou todos os casos. O WebKit passou os conjuntos de aplicativo e migração
  e os cinco casos novos de offline executados isoladamente. A execução local completa de service worker
  apresentou interrupções do motor e um timeout na troca de worker. O CI passou os 26 casos desse conjunto.
- A matriz de emulação inclui iPhone 15, Tab S6 Lite e computador. A suíte de service worker corta a rede no
  servidor local e cobre leitura, fontes, gravação com cofre e releitura depois de recarregar.
- Ficam pendentes em aparelhos físicos a instalação na tela inicial, o arranque offline pelo ícone, o teclado,
  o véu no seletor de apps, exportar e reimportar pelo seletor de arquivos, leitores de tela e tempo de
  desbloqueio. A falha de armazenamento foi injetada no navegador. O teste não mede resistência a perda de energia,
  limpeza pelo sistema operacional ou perda do aparelho.
- O volume ensaiado é de cerca de 300 registros. A origem de produção e os cabeçalhos definitivos ainda precisam
  de validação. O [relatório original](RELATORIO.md) descreve a entrega anterior a esta revisão.

### Decisões para aprovação

1. Escolher uma origem HTTPS dedicada, por exemplo um subdomínio próprio reservado à Mnemosyne. Manter o endereço
   atual em paralelo, sem redirecionar, até o aceite por aparelho. Priorizar a publicação só na origem nova, com
   importação direta de backups da Bússola.
2. Confirmar a política de cofre opcional nessa origem e a distribuição dos símbolos e logotipos Renaissance
   no repositório público. A visibilidade e os ativos atuais foram preservados.
3. Autorizar eventual publicação depois da validação física. Usar o [manual de migração](MIGRACAO.md)
   para inventariar cada perfil e aparelho, conferir os backups e só depois decidir quando desligar o endereço antigo.
