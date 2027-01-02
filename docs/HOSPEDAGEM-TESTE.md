# Versão de teste em origem exclusiva

Este pacote serve para testar a Mnemosyne em aparelhos reais, com **dados fictícios**, em um endereço HTTPS só dela.
Nada foi publicado. O endereço atual da Bússola não muda e continua funcionando.

O pacote é `pacotes/mnemosyne-teste.zip`, no repositório. A pasta `site/` é o que vai para a hospedagem.

## O que muda em relação ao código do repositório

Só a identificação: a versão termina em `-teste`, o nome instalado é "Mnemosyne teste" e um aviso pede dados fictícios.
O `sw.js` é refeito para conferir esses arquivos.

**O cofre é opcional neste endereço.** O aplicativo só exige senha em `*.github.io` ou fora da raiz do site. Para criar
uma, use *Mais › Ajustes › Criar senha*.

## Requisitos da hospedagem

1. Um endereço HTTPS **só da Mnemosyne**, com o aplicativo na **raiz** (`https://exemplo/`, e não `/mnemosyne/`).
   Nunca `github.io`. Um projeto novo no Cloudflare Pages ou no Netlify ganha um subdomínio próprio e serve.
2. Não publique outro aplicativo nesse endereço, nem antes nem depois.
3. Os cabeçalhos do arquivo `_headers`. Cloudflare Pages e Netlify leem esse arquivo. Em outro servidor, configure os
   mesmos valores à mão.
4. Desligue o que altera arquivos ou acrescenta scripts: estatísticas, Rocket Loader, ofuscação de e-mail, minificação.
   O service worker confere cada arquivo e recusa os que mudaram.
5. Não ligue domínio próprio ao GitHub Pages da Bússola: o endereço atual passaria a redirecionar e os dados de lá
   ficariam inacessíveis.

`Strict-Transport-Security` faz o navegador exigir HTTPS nesse endereço por um ano. É o esperado para um endereço
dedicado.

## Como publicar o teste (só com autorização de João)

1. Confira o pacote: `sha256sum -c mnemosyne-teste.zip.sha256`.
2. Descompacte e, na pasta criada, rode `sha256sum -c SHA256SUMS`.
3. Crie um projeto novo na hospedagem e envie o **conteúdo** de `site/`.
4. Confira os cabeçalhos: `curl -sI https://ENDERECO/ | grep -i -E 'content-security|strict-transport'`.
5. Abra o endereço. O Diário deve aceitar um registro sem pedir senha.

## Roteiro nos aparelhos

Repita no iPhone 15 (Safari) e no Galaxy Tab S6 Lite (Chrome). Anote o resultado de cada item.

1. Instalar na tela de início e abrir pelo ícone. Conferir nome, símbolo e tela cheia.
2. Escrever um registro fictício, fechar o aplicativo, abrir em modo avião e ler o registro.
3. Em modo avião, escrever outro registro.
4. Começar um texto, usar o Voltar e recuperar o rascunho. Conferir se o teclado não cobre o campo.
5. Criar a senha, guardar o código, trancar, destrancar e recuperar pelo código. Anotar quanto demora.
6. Exportar um backup com senha, achar o arquivo e usar **Conferir com um backup**.
7. Importar um backup **fictício** da Bússola em Juntar e conferir.
8. Abrir o seletor de aplicativos: o texto não deve aparecer na miniatura.
9. Girar a tela e passar pelas telas com leitor de tela (VoiceOver ou TalkBack).
10. Quando houver um segundo pacote, tocar em **Atualizar** enquanto escreve e conferir o texto.

Ao terminar, use **Apagar todos os dados** e remova o projeto de teste, se não for mais usado. Levar dados reais é outra
etapa, descrita em [MIGRACAO.md](https://github.com/Joao-Victor-Alves-Carvalho/bussola/blob/claude/mnemosyne/docs/MIGRACAO.md).
