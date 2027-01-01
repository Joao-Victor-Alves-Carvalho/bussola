# Arquitetura da Mnemosyne

A Mnemosyne é a evolução da Bússola: uma PWA sem framework, sem compilação e sem servidor. Os dados pessoais ficam só
no aparelho. Não há conta, nuvem, estatísticas, chamadas externas nem IA.

## Nomes que não mudaram

| Nome técnico | Por que continua |
| --- | --- |
| Banco IndexedDB `bussola` | Mudar o nome deixaria os dados existentes para trás |
| Caches `bussola-v<número>` | É o que permite limpar só o que é deste app, com outros apps na mesma origem |
| `app: "bussola"` no backup | Identifica o formato, e mantém a leitura dos backups antigos |
| Endereço, `start_url` e `scope` | Definem a instalação. Mudar o endereço é outro projeto (ver [MIGRACAO.md](MIGRACAO.md)) |

## Camadas

| Arquivo | Papel |
| --- | --- |
| `app/main.js` | Rotas, tranca, véu, avisos entre abas, atualização |
| `app/modulos.js` | Os sete módulos e os campos de cada um, e quais estão ocultos |
| `app/telas/` | Telas. Não acessam o banco direto |
| `app/formulario.js` | Formulário comum, rascunho automático, escolha em caso de conflito |
| `app/registros.js` | Data, busca em memória e ligações entre registros |
| `app/dados.js` | Única porta do IndexedDB: revisão, cifra, lixeira, exclusão |
| `app/cofre.js` | Cifra, só com WebCrypto |
| `app/backup.js` | Montar, validar, comparar e planejar importações. Não grava |
| `app/origem.js` | Diz se o endereço é dividido com outros aplicativos |
| `sw.js` | Uso sem internet e atualização |
| `renaissance/` | Identidade 0.2.0, copiada pelo script oficial. Não editar |

## Módulos

| Módulo | Gaveta | Observação |
| --- | --- | --- |
| Diário | `diario` | As reflexões das lições continuam aqui |
| Decisões | `decisoes` | As releituras se somam; a decisão original não muda |
| Padrões | `padroes` | Fatos obrigatórios; hipóteses em campo e bloco separados |
| Identidade | `identidade` | "Registrar mudança" guarda a descrição anterior |
| Linha do tempo | `acontecimentos` | Data exata, só o mês ou só o ano |
| Biblioteca | `progresso` | Conteúdo público em `dados/conteudo.json` |
| Revisões | `revisoes` | Compara períodos. Sem meta, nota ou notificação |

O aplicativo não infere nada. Não há pontuação, classificação nem sugestão sobre a pessoa. A comparação de períodos só
conta e lista o que foi escrito.

Ocultar um módulo o tira da navegação, do início, da busca e dos endereços diretos. Os dados continuam no banco, na
lixeira e no backup.

## Dados

Banco `bussola`, versão 2. A mudança só **acrescenta** gavetas: `decisoes`, `padroes`, `identidade`, `acontecimentos`,
`revisoes`, `rascunhos` e `lapides`. Nenhum registro antigo é reescrito; o que falta neles é resolvido na leitura.

- **Revisão.** Cada registro íntimo tem `rev`. Ao salvar, a transação confere se a revisão lida ainda é a do banco. Se
  outra aba mudou no meio, nada é gravado e a pessoa escolhe: guardar as duas versões, ficar com a sua (a outra vai
  para a lixeira) ou continuar editando.
- **Rascunho.** O texto em edição é guardado meio segundo depois da última tecla, ao trocar de tela, ao sair do app e
  antes de trancar.
- **Entre abas.** O `BroadcastChannel` leva só a palavra `mudou` ou `cofre`, nunca conteúdo.
- **Exclusão.** Primeiro a lixeira, sem prazo. "Apagar de vez" remove o registro e o rascunho e deixa uma marca com o
  identificador e a data, para um backup antigo não trazer de volta sem pedido. "Apagar tudo" remove inclusive as marcas.

## Proteção

**O problema.** O navegador separa os sites por origem, não por pasta. Em `github.io`, todos os sites da mesma conta
dividem a origem, e o código de um pode abrir o IndexedDB do outro. Escopo de service worker não impede isso.

**O que foi feito.** Em endereço dividido (`*.github.io` ou qualquer pasta fora da raiz), o aplicativo só grava
registros íntimos com a senha criada. Em origem exclusiva, a senha é opcional.

- Uma chave aleatória AES-GCM de 256 bits cifra cada registro, com gaveta, identificador e revisão autenticados.
- A senha embrulha essa chave com PBKDF2-SHA-256 e 600 mil iterações. Um código de recuperação de 120 bits embrulha a
  mesma chave.
- A chave aberta fica só na memória de cada aba. O app tranca por botão ou depois de 5 minutos em segundo plano.

**O que fica legível no banco, mesmo com senha:** quantidade de registros por gaveta, identificadores, número de
revisões, progresso das lições, módulos ocultos, data do último backup e marcas de exclusão.

**O que a cifra não resolve:**

- Um aplicativo mal-intencionado na mesma origem, rodando junto, pode interferir na página aberta, apagar o banco ou
  trocar o service worker. A solução completa é a origem exclusiva.
- Registros que já existiam sem cifra podem deixar restos no disco até o navegador reaproveitar o espaço.
- Sem a senha e sem o código, só um backup acessível permite recuperar os registros incluídos nele. Veja o [HANDOFF](HANDOFF.md#senha-e-recuperação).
- O véu reduz a exposição no seletor de aplicativos, mas quem tira a miniatura é o sistema. Precisa ser conferido no
  aparelho.

Outras medidas: Content Security Policy sem origem externa e sem código embutido, recusa de abrir dentro de outra
página, títulos e endereços sem conteúdo, e nenhuma resposta a pedidos de outros aplicativos. Não há integração com o
ecossistema nesta etapa.

## Backup

Formato 2, com contagens e SHA-256 do conteúdo, e cifra opcional com senha própria. Lê também o formato 1, da Bússola.

- O arquivo inteiro é validado antes de qualquer gravação, e a importação acontece em uma transação.
- **Juntar** (padrão) preserva os registros locais. Preferências de módulos são restauradas onde ainda não existem. Se um registro for diferente nos dois lados, ficam as duas versões quando a gaveta permite.
  Importar o mesmo arquivo de novo não duplica.
- **Substituir** deixa o aparelho como o arquivo. O que só existia aqui vai para a lixeira.
- **Conferir com um backup** só lê, e diz quantos registros são iguais, diferentes ou faltam.

O SHA-256 detecta arquivo cortado ou corrompido. Não prova autoria: quem edita um arquivo sem senha pode recalculá-lo.

## Uso sem internet e atualização

- `sw.js` traz a lista de arquivos com o SHA-256 de cada um. Uma versão só instala se tudo bater.
- Os arquivos do app vêm do cache da própria versão, então nunca se misturam duas versões.
- A versão nova espera o toque em **Atualizar**. A exceção é a chegada a partir das versões 1 e 2: elas apagariam o
  cache de quem espera, por isso o novo service worker assume na hora.
- Só são apagados caches `bussola-v<número>` com número **menor** que o atual.

## Ferramentas

| Comando | Faz |
| --- | --- |
| `npm test` | Verificações sem navegador e todos os testes |
| `npm run verificar` | Identidade íntegra, conteúdo em dia, `sw.js` carimbado, nenhum endereço externo |
| `npm run carimbar` | Atualiza a lista do `sw.js`. Com `-- --nova`, soma 1 ao número |
| `npm run capturas` | Refaz `docs/capturas` com dados fictícios |
