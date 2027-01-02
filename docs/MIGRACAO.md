# Manual de migração

Há dois caminhos. A atualização no mesmo endereço só se aplica se a Mnemosyne for publicada ali.
Para uso real, recomenda-se manter a Bússola no endereço atual e importar os backups diretamente na nova
origem exclusiva. A decisão de hospedagem depende de aprovação.

**Caminho escolhido: o 2**, com a Mnemosyne na Cloudflare Pages. Veja [PUBLICACAO.md](PUBLICACAO.md) e o passo a passo em
[INSTALACAO.md](INSTALACAO.md).

## 1. Da Bússola para a Mnemosyne, no mesmo endereço (não usar)

### Antes de publicar

1. Em **cada aparelho** com a Bússola, abra Ajustes e toque em **Exportar backup**. Os aparelhos não se sincronizam:
   cada um tem os seus dados.
2. Confira que o arquivo existe e guarde-o fora do aparelho. Ele não tem senha, então escolha um lugar seguro.
3. Só então autorize o merge. O GitHub Pages publica a `main` automaticamente.

### No aparelho

1. Abra o aplicativo com internet. Se aparecer **Feche as outras abas**, feche as abas antigas; a atualização continua
   sozinha.
2. Abra o Diário e veja se os registros estão lá. Eles aparecem antes mesmo de criar a senha.
3. Em **Mais › Ajustes › Criar senha**, crie a senha e guarde o código de recuperação fora do aparelho. Os registros
   antigos são cifrados nessa hora.
4. Em Ajustes, use **Conferir com um backup** com o arquivo do primeiro passo. O resultado esperado é "Tudo o que está
   no arquivo está aqui".
5. Exporte um backup novo, com senha. O antigo, sem senha, pode ser apagado depois disso.

O nome e o ícone na tela de início podem demorar a mudar. No iPhone, o ícone só muda reinstalando. **Não remova o
aplicativo antes de ter um backup conferido:** remover apaga os dados.

### Se algo der errado

- **Não volte ao código antigo.** O banco passa para a versão 2 e a Bússola não consegue mais abri-lo. Os dados não se
  perdem, mas o aplicativo antigo mostra erro. Além disso, nenhum `sw.js` anterior pode voltar: o da fase 1 apaga caches
  de outros aplicativos.
- A correção é sempre uma versão nova, com número maior no `sw.js` (`npm run carimbar -- --nova`).
- Para recuperar os dados: com a correção no ar, importe o backup em **Juntar**.

## 2. Para uma origem exclusiva (plano, não executado)

Origem exclusiva é um endereço usado só pela Mnemosyne, por exemplo um subdomínio próprio. É a solução completa para o
isolamento. **Nada disto foi feito, e não deve ser feito sem a aprovação de João.**

O navegador não leva dados de uma origem para outra. O caminho é o arquivo de backup, e o endereço antigo precisa
continuar funcionando até cada aparelho ser conferido.

### Preparação

1. Escolher o endereço e confirmar que nada mais será publicado nele. Um domínio próprio ligado só a este repositório
   serve. **Cuidado:** ao ligar um domínio próprio ao GitHub Pages, o endereço `github.io` passa a redirecionar, e os
   dados antigos ficam inacessíveis pela tela. Por isso o endereço novo deve sair de **outra** hospedagem ou de outro
   repositório, com o antigo no ar.
2. Disponibilizar a Mnemosyne na origem nova depois da aprovação. Manter a Bússola na origem antiga é suficiente,
   pois a Mnemosyne lê seu formato de backup. Se já houver uma Mnemosyne no endereço antigo, conservar essa
   instalação acessível. Verificar HTTPS, escopo do service worker, instalação e offline na nova origem.
3. Configurar no novo os cabeçalhos que o GitHub Pages não permite: `Content-Security-Policy` com
   `frame-ancestors 'none'` e `Strict-Transport-Security`.

### Em cada aparelho

1. Inventarie cada aparelho, navegador e perfil com dados. Se o app instalado e o navegador mostrarem acervos
   diferentes, trate-os como fontes distintas. Feche as demais abas e exporte um arquivo de cada fonte,
   identificando o aparelho e a data. Guarde uma cópia fora do aparelho. A Bússola exporta sem senha, por isso
   armazene esse arquivo em local protegido. Na Mnemosyne, exporte com senha e guarde a senha separadamente.
2. Abra a nova origem no perfil ou PWA que vai usar. Se quiser cifrar os dados locais, crie a senha antes de
   importar e guarde o código atual de recuperação fora do aparelho. Importe em **Juntar**. Use um perfil
   limpo por fonte para conservar acervos separados. Em uma consolidação, confira manualmente as versões
   preservadas quando o mesmo identificador tiver conteúdo diferente.
3. Toque em **Conferir com um backup** e escolha o mesmo arquivo. Em destino limpo, espere zero faltas, diferenças,
   registros ilegíveis, preferências diferentes e marcas de exclusão ausentes. Registre o resultado por fonte.
4. Abra um registro de cada módulo usado e uma lição concluída. Termine e salve rascunhos antes de exportar,
   pois eles não entram no backup. Gere um backup cifrado do destino e teste a senha em outro perfil limpo.
5. Pare de registrar no endereço antigo depois de conferir o destino. Preserve a instalação e o arquivo de origem
   durante a transição.

### Critérios para desligar o antigo

Todos precisam ser verdadeiros: cada aparelho conferido no passo 3; um backup com senha guardado fora dos aparelhos e
testado em um navegador limpo; pelo menos 30 dias de uso do novo endereço; aprovação de João. Depois disso, use
**Apagar todos os dados** no endereço antigo, em cada aparelho.

### Como voltar

O endereço antigo continua acessível para consulta e pode voltar a ser usado. Preserve também tudo o que foi
escrito no novo endereço em um backup cifrado. A Bússola antiga não lê o backup da Mnemosyne. Se a origem
antiga já estiver com a Mnemosyne, **Juntar** permite trazer de volta as novas entradas; confira cada arquivo
antes de retomar. Veja a tabela de senhas e recuperação no [HANDOFF](HANDOFF.md).

### O que já foi ensaiado

Os testes automáticos levam um backup entre duas origens locais diferentes e conferem registro por registro, com
arquivos da Bússola e da Mnemosyne. Falta ensaiar em aparelhos reais e com o endereço definitivo.
