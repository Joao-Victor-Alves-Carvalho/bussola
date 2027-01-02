# Mnemosyne

Memória pessoal e autoconhecimento: diário, decisões, padrões, identidade, linha do tempo, revisões e uma biblioteca
educativa. Faz parte do ecossistema pessoal Renaissance e nasceu como **Bússola**, nome que continua no repositório, no
endereço e nos identificadores técnicos.

É um espaço de registro. Não faz diagnóstico, não classifica a personalidade, não usa IA e não substitui psicólogo.

## Como funciona

- **PWA** em HTML, CSS e JavaScript puros, sem framework e sem compilação. Funciona sem internet.
- **Os dados ficam só no aparelho.** Não há conta, nuvem, estatísticas nem rastreamento, e nenhum outro aplicativo é
  atendido. Aparelhos não se sincronizam: o backup, em *Mais › Ajustes*, é o caminho.
- **Em endereço dividido com outros aplicativos**, como o GitHub Pages, é preciso criar uma senha antes de escrever. Os
  registros são cifrados no aparelho.
- **Módulos** podem ser ocultados e reativados sem perder nada.

## Documentos

- [Arquitetura](docs/ARQUITETURA.md): módulos, dados, proteção e limites
- [Manual de migração](docs/MIGRACAO.md): da Bússola, e o plano para endereço exclusivo
- [Publicação](docs/PUBLICACAO.md): Cloudflare Pages, pendências, backup e rollback
- [Instalação](docs/INSTALACAO.md): roteiro para iPhone e tablet
- [Versão de teste](docs/HOSPEDAGEM-TESTE.md): pacote para hospedagem HTTPS em origem exclusiva
- [Relatório](docs/RELATORIO.md): o que foi feito e testado
- [Capturas](docs/capturas), com dados fictícios
- [HANDOFF](docs/HANDOFF.md): resumo para a revisão independente

## Comandos

```
npm run servir              # http://localhost:8000
npm test                    # verificações e testes (Playwright com Chromium)
NAVEGADOR=webkit npm test   # o mesmo, no motor WebKit
npm run conteudo            # depois de editar conteudo/
npm run carimbar            # depois de mudar qualquer arquivo do app
npm run publicar            # build definitivo, em publicar/ (o que a Cloudflare roda)
npm run empacotar           # refazer o pacote de teste, depois de carimbar
```

O service worker serve os arquivos do cache. Ao desenvolver, carimbe de novo ou use uma janela anônima.

## Identidade

`renaissance/` é uma cópia do Renaissance Design System 0.2.0, feita pelo script oficial. O símbolo e o logotipo têm
direitos reservados. As fontes seguem a licença OFL, incluída na pasta.

## Quando buscar ajuda

CVV: ligue **188** ou acesse [cvv.org.br](https://cvv.org.br). Em emergência, SAMU **192**.
