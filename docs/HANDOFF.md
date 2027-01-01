# HANDOFF para revisão independente

**Tarefa:** evoluir a Bússola para Mnemosyne. **Branch:** `claude/mnemosyne`, a partir de `a5bf589`.
**Situação:** em andamento. Falta explicar três falhas do isolamento de caches no WebKit (ver RELATORIO). Sem pull request, sem merge e sem publicação.

Leia nesta ordem: [RELATORIO.md](RELATORIO.md), [ARQUITETURA.md](ARQUITETURA.md), [MIGRACAO.md](MIGRACAO.md) e
[capturas](capturas).

## Onde olhar com mais atenção

1. `app/dados.js`: `salvar`, `converterTudo`, `aplicarPlano` e `apagarDeVez`. Um erro aqui perde dados.
2. `app/cofre.js`: derivação, dados autenticados, troca de senha e recuperação.
3. `app/backup.js`: `abrirArquivo` e `planejar`, principalmente as marcas de exclusão no modo Substituir.
4. `sw.js`: a passagem das versões 1 e 2 para a 3, e a regra de só apagar números menores.
5. `app/formulario.js` e `app/main.js`: ordem entre rascunho, tranca e troca de tela.
6. Todo HTML montado com texto do usuário precisa passar por `esc()`.

## Como reproduzir

```
npm test                      # Chromium
NAVEGADOR=webkit npm test     # WebKit, se instalado; na nuvem roda no GitHub Actions
npm run capturas
```

## Decisões que dependem de João

1. **Publicar no `github.io` ou esperar a origem exclusiva?** O Core pede origem própria antes do primeiro registro
   real. Recomendação: fazer a origem exclusiva primeiro. Se publicar antes, só com a senha, que o aplicativo já exige.
2. **Símbolo e logotipo em repositório público.** Confirmar que pode, ou tornar o repositório privado. Atenção: no plano
   gratuito do GitHub, o Pages não publica a partir de repositório privado.
3. **Teste nos aparelhos** antes do merge, com dados fictícios.

## Antes de qualquer merge

- Exportar um backup da Bússola em cada aparelho. Depois da atualização, o código antigo não abre mais o banco.
- Conferir com `npm run verificar` se o número do `sw.js` é maior que o publicado.
- Não restaurar nenhum `sw.js` anterior. O retorno é sempre uma versão nova.

## Para atualizar no renaissance-core (não alterado aqui)

- A pendência sobre a Bússola evoluir para Mnemosyne foi decidida por João neste pedido.
- O registro de aplicações pode apontar para esta branch e para os identificadores técnicos que continuam `bussola`.
- Nenhum contrato foi usado ou proposto. O conteúdo íntimo não circula.
