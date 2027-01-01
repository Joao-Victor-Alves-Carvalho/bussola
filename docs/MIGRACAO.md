# Manual de migração

São duas mudanças diferentes. A primeira acontece quando esta versão for publicada. A segunda, de endereço, está só
planejada.

## 1. Da Bússola para a Mnemosyne, no mesmo endereço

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
2. Publicar a mesma versão nos dois endereços.
3. Configurar no novo os cabeçalhos que o GitHub Pages não permite: `Content-Security-Policy` com
   `frame-ancestors 'none'` e `Strict-Transport-Security`.

### Em cada aparelho

1. No endereço antigo, feche as outras abas e exporte um backup **com senha**.
2. No endereço novo, instale o aplicativo, crie a senha se quiser e importe o arquivo em **Juntar**.
3. Ainda no novo, toque em **Conferir com um backup** e escolha o mesmo arquivo. Só siga se o resultado for "Tudo o que
   está no arquivo está aqui", com zero diferentes e zero faltando.
4. Abra pelo menos um registro de cada módulo e uma lição concluída.
5. No endereço antigo, pare de escrever. Não apague ainda.

### Critérios para desligar o antigo

Todos precisam ser verdadeiros: cada aparelho conferido no passo 3; um backup com senha guardado fora dos aparelhos e
testado em um navegador limpo; pelo menos 30 dias de uso do novo endereço; aprovação de João. Depois disso, use
**Apagar todos os dados** no endereço antigo, em cada aparelho.

### Como voltar

Enquanto o antigo estiver no ar, basta voltar a usá-lo. Se algo foi escrito no novo, exporte de lá e importe no antigo
em **Juntar**.

### O que já foi ensaiado

Os testes automáticos levam um backup entre duas origens locais diferentes e conferem registro por registro, com
arquivos da Bússola e da Mnemosyne. Falta ensaiar em aparelhos reais e com o endereço definitivo.
