// Ajustes: módulos, senha, backup, exclusão, atualização e estado do armazenamento.
import * as dados from "../dados.js";
import * as backup from "../backup.js";
import { MODULOS, ocultos, definirOculto } from "../modulos.js";
import { VERSAO } from "../versao.js";
import { aviso, cabecalhoVoltar, diaLocal, dataCurta, esc, notaHtml, perguntar, topo } from "../ui.js";

const recarregar = () => window.dispatchEvent(new HashChangeEvent("hashchange"));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function baixar(obj, nome) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const campoSenha = (id, rotulo, auto) => `<div class="ren-field"><label class="ren-label" for="${id}">${rotulo}</label><input class="ren-input" type="password" id="${id}" autocomplete="${auto}"><p class="ren-error" id="${id}-erro" hidden></p></div>`;

async function exportar() {
  const r = await perguntar({
    titulo: "Exportar backup",
    corpo: `<p>O arquivo leva todos os registros, inclusive a lixeira e os módulos ocultos.</p>
      <label class="ren-choice"><input type="checkbox" id="com-senha" checked> Proteger o arquivo com uma senha (recomendado)</label>
      <div id="senhas">${campoSenha("bk1", "Senha do arquivo", "new-password")}${campoSenha("bk2", "Repita a senha", "new-password")}<p class="ren-hint">Pode ser diferente da senha do aplicativo. Sem ela, o arquivo não abre, e o código de recuperação não serve para arquivos.</p></div>
      <p id="sem-senha" class="ren-small" hidden>Sem senha, qualquer pessoa ou aplicativo com acesso ao arquivo consegue ler o seu diário.</p>`,
    acoes: [{ valor: null, texto: "Cancelar" }, { valor: true, texto: "Exportar", tom: "primary" }],
    montar: (d) => d.querySelector("#com-senha").addEventListener("change", (ev) => { d.querySelector("#senhas").hidden = !ev.target.checked; d.querySelector("#sem-senha").hidden = ev.target.checked; }),
    colher(d) {
      if (!d.querySelector("#com-senha").checked) return { senha: null };
      const [a, b] = [d.querySelector("#bk1").value, d.querySelector("#bk2").value];
      const e1 = [...a].length < 10 ? "Use pelo menos 10 caracteres." : "", e2 = !e1 && a !== b ? "As duas senhas não são iguais." : "";
      for (const [id, t] of [["bk1", e1], ["bk2", e2]]) { const e = d.querySelector(`#${id}-erro`); e.textContent = t; e.hidden = !t; }
      return e1 || e2 ? null : { senha: a };
    }
  });
  if (!r?.valor) return;
  const { arquivo, ilegiveis } = await backup.montar({ senha: r.dados.senha });
  baixar(arquivo, `mnemosyne-backup-${diaLocal()}.json`);
  await dados.guardarAjuste("ultimoBackup", { em: arquivo.exportadoEm });
  aviso(ilegiveis ? `Backup exportado, mas ${plural(ilegiveis, "registro danificado ficou", "registros danificados ficaram")} de fora.` : "Backup exportado. Confira se o arquivo foi salvo.", ilegiveis ? "warning" : "success");
  recarregar();
}

// Lê o arquivo e, se for protegido, pede a senha até abrir ou a pessoa desistir.
async function lerArquivo(arquivo) {
  if (arquivo.size > backup.LIMITE_BYTES) throw new Error("O arquivo é grande demais para ser um backup deste aplicativo.");
  let obj;
  try { obj = JSON.parse(await arquivo.text()); } catch (e) { throw new Error("O arquivo não é um backup válido ou está incompleto."); }
  if (!backup.precisaSenha(obj)) return backup.abrirArquivo(obj);
  for (let errou = false; ; errou = true) {
    const r = await perguntar({ titulo: "Arquivo protegido", corpo: `${errou ? `<p class="ren-error">Senha incorreta ou arquivo alterado.</p>` : ""}${campoSenha("bks", "Senha do arquivo", "off")}`,
      acoes: [{ valor: null, texto: "Cancelar" }, { valor: true, texto: "Abrir", tom: "primary" }], colher: (d) => ({ senha: d.querySelector("#bks").value }) });
    if (!r?.valor) return null;
    try { return await backup.abrirArquivo(obj, r.dados.senha); } catch (e) { if (e.name !== "ErroSenha") throw e; }
  }
}

async function importar(arquivo) {
  const b = await lerArquivo(arquivo);
  if (!b) return;
  const total = dados.DE_BACKUP.reduce((n, nome) => n + b.dados[nome].length, 0);
  const r = await perguntar({
    titulo: "Importar backup",
    corpo: `<p>${plural(total, "registro", "registros")}, exportados em ${esc(dataCurta(b.exportadoEm || new Date()))}${b.formato === 1 ? ", pela Bússola" : ""}.</p>
      <label class="ren-choice"><input type="radio" name="modo" value="juntar" checked><span><strong>Juntar</strong><br>Mantém tudo o que está aqui. Se um registro for diferente nos dois lados, ficam as duas versões.</span></label>
      <label class="ren-choice"><input type="radio" name="modo" value="substituir"><span><strong>Substituir</strong><br>Este aparelho fica como o arquivo. O que só existe aqui vai para a lixeira.</span></label>
      <label class="ren-choice"><input type="checkbox" id="trazer"> Trazer de volta o que eu apaguei de vez</label>`,
    acoes: [{ valor: null, texto: "Cancelar" }, { valor: true, texto: "Importar", tom: "primary" }],
    colher: (d) => ({ modo: d.querySelector("[name=modo]:checked").value, trazerApagados: d.querySelector("#trazer").checked })
  });
  if (!r?.valor) return;
  const c = await backup.importar(b, r.dados);
  const partes = [c.novos && plural(c.novos, "novo", "novos"), c.iguais && plural(c.iguais, "já estava igual", "já estavam iguais"),
    c.versoes && (r.dados.modo === "juntar" ? plural(c.versoes, "com duas versões", "com duas versões") : plural(c.versoes, "atualizado", "atualizados")),
    c.lixeira && plural(c.lixeira, "foi para a lixeira", "foram para a lixeira"), c.apagados && plural(c.apagados, "ignorado por ter sido apagado de vez", "ignorados por terem sido apagados de vez"),
    c.mantidos && plural(c.mantidos, "mantido como estava", "mantidos como estavam")].filter(Boolean);
  await perguntar({ titulo: "Backup importado", corpo: `<p data-resultado>Registros: ${partes.join(", ") || "nada mudou"}.</p>`, acoes: [{ valor: true, texto: "Fechar", tom: "primary" }] });
  recarregar();
}

async function conferir(arquivo) {
  const b = await lerArquivo(arquivo);
  if (!b) return;
  const c = await backup.comparar(b);
  const ok = !c.diferentes && !c.faltam && !c.ilegiveis && !c.ajustesDiferentes && !c.marcasFaltam;
  await perguntar({
    titulo: ok ? "Tudo o que está no arquivo está aqui" : "Há diferenças",
    corpo: `<p>Nada foi alterado.</p><ul data-comparacao><li>Iguais: ${c.iguais}</li><li>Diferentes: ${c.diferentes}</li><li>No arquivo, mas não aqui: ${c.faltam}</li><li>Só neste aparelho: ${c.soAqui}</li>${c.ajustesDiferentes ? `<li>Preferências diferentes: ${c.ajustesDiferentes}</li>` : ""}${c.marcasFaltam ? `<li>Marcas de exclusão ausentes: ${c.marcasFaltam}</li>` : ""}${c.ilegiveis ? `<li>Danificados neste aparelho: ${c.ilegiveis}</li>` : ""}</ul>`,
    acoes: [{ valor: true, texto: "Fechar", tom: "primary" }]
  });
}

export async function telaAjustes() {
  const [estado, cofre, escondidos, ultimo] = await Promise.all([dados.estadoArmazenamento(), dados.estadoCofre(), ocultos(), dados.ajuste("ultimoBackup")]);
  const persistencia = estado.persistente === true ? "O navegador aceitou manter seus dados mesmo com pouco espaço."
    : estado.persistente === false ? "O navegador pode apagar os dados se faltar espaço. Instalar o aplicativo e manter um backup ajuda."
    : "Não foi possível verificar a proteção contra limpeza automática.";
  const arquivo = (nome, texto) => `<label class="ren-button escolher-arquivo">${texto}<input class="ren-visually-hidden" type="file" accept="application/json,.json" data-${nome}></label>`;

  return {
    titulo: "Ajustes",
    html: `${cabecalhoVoltar("#/mais", "Mais")}${topo({ titulo: "Ajustes" })}
      <section class="bloco" id="modulos"><h2>Módulos</h2><p class="ren-muted">Desligar um módulo só o esconde das telas e da busca. Os registros continuam guardados e no backup.</p>
        ${MODULOS.map((m) => `<label class="ren-choice"><input type="checkbox" role="switch" data-modulo="${m.id}" ${escondidos.has(m.id) ? "" : "checked"}><span>${esc(m.nome)}</span></label>`).join("")}</section>

      <section class="bloco"><h2>Senha</h2><p>${cofre.ligado ? "Seus registros estão cifrados neste aparelho. O aplicativo tranca sozinho depois de 5 minutos em segundo plano."
        : cofre.compartilhada ? "Ainda sem senha. Neste endereço, dividido com outros aplicativos, ela é necessária para escrever." : "Seus registros não têm senha."}</p>
        <div class="ren-actions"><a class="ren-button" href="#/cofre">${cofre.ligado ? "Gerenciar senha" : "Criar senha"}</a></div></section>

      <section class="bloco"><h2>Backup</h2><p>Os dados só existem neste aparelho. Instalar o aplicativo em outro não leva nada junto: o arquivo de backup é o caminho.</p>
        <p class="ren-small ren-muted" data-ultimo>${ultimo ? `Último backup exportado aqui: ${esc(dataCurta(ultimo.em))}.` : "Nenhum backup exportado deste aparelho."}</p>
        ${cofre.aberto ? `<div class="ren-actions"><button class="ren-button ren-button--primary" type="button" data-exportar>Exportar backup</button>${arquivo("importar", "Importar backup")}${arquivo("conferir", "Conferir com um backup")}</div>${cofre.precisaCriar ? `<p class="ren-small ren-muted">Para importar registros neste endereço, crie a senha antes.</p>` : ""}`
          : notaHtml("", "Registros trancados", "<p>Destranque para exportar ou importar.</p>", `<a class="ren-button" href="#/">Destrancar</a>`)}</section>

      <section class="bloco"><h2>Armazenamento</h2><p>Não há conta, nuvem, estatísticas de uso nem rastreamento. ${persistencia}</p>
        <p class="ren-small ren-muted">${estado.usadoMB != null ? `${estado.usadoMB < 1 ? "Menos de 1" : estado.usadoMB.toFixed(1).replace(".", ",")} MB usados neste endereço. ` : ""}No iPhone, instale pela opção Adicionar à Tela de Início: no Safari, os dados podem ser apagados após sete dias sem uso.</p></section>

      <section class="bloco"><h2>Versão</h2><p>Mnemosyne ${VERSAO}</p><p class="ren-small ren-muted">Uma versão nova só entra quando você escolher, sem interromper o que está escrevendo.</p></section>

      <section class="bloco"><h2>Apagar tudo</h2><p>Remove deste aparelho todos os registros, a lixeira, o progresso, os rascunhos e a senha. Não dá para desfazer.</p>
        <div class="ren-actions"><button class="ren-button ren-button--danger" type="button" data-apagar>Apagar todos os dados</button></div></section>`,
    depois(el) {
      const tentar = (fn) => async (...a) => { try { await fn(...a); } catch (e) { aviso(e.message || "Não deu certo.", "danger"); } };
      el.querySelectorAll("[data-modulo]").forEach((c) => c.addEventListener("change", tentar(async () => {
        await definirOculto(c.dataset.modulo, !c.checked);
        window.dispatchEvent(new Event("modulos"));
      })));
      el.querySelector("[data-exportar]")?.addEventListener("click", tentar(exportar));
      for (const [nome, fn] of [["importar", importar], ["conferir", conferir]]) {
        el.querySelector(`[data-${nome}]`)?.addEventListener("change", tentar(async (ev) => {
          const f = ev.target.files[0];
          ev.target.value = "";
          if (f) await fn(f);
        }));
      }
      el.querySelector("[data-apagar]").addEventListener("click", tentar(async () => {
        const r = await perguntar({
          titulo: "Apagar todos os dados?",
          corpo: `<p>Se quiser guardar uma cópia, cancele e exporte um backup antes.</p><div class="ren-field"><label class="ren-label" for="palavra">Escreva APAGAR para confirmar</label><input class="ren-input" id="palavra" autocomplete="off" autocapitalize="characters"></div><p class="ren-error" id="palavra-erro" hidden>Escreva APAGAR para continuar.</p>`,
          acoes: [{ valor: null, texto: "Cancelar" }, { valor: true, texto: "Apagar tudo", tom: "danger" }],
          colher: (d) => { const v = d.querySelector("#palavra").value.trim().toUpperCase() === "APAGAR"; d.querySelector("#palavra-erro").hidden = v; return v ? { v } : null; }
        });
        if (!r?.valor) return;
        await dados.apagarTudo();
        aviso("Todos os dados foram apagados deste aparelho.");
        window.dispatchEvent(new Event("modulos"));
        location.hash = "#/";
      }));
    }
  };
}
