// Proteção por senha: criar, destrancar, trocar, desligar. Também o aviso usado pelas outras telas.
import * as dados from "../dados.js";
import { SENHA_MINIMA } from "../cofre.js";
import { esc, topo, notaHtml, cabecalhoVoltar, aviso, confirmar, perguntar, simbolo } from "../ui.js";

const recarregar = () => window.dispatchEvent(new HashChangeEvent("hashchange"));

export async function avisoProtecao() {
  const e = await dados.estadoCofre();
  return e.precisaCriar ? notaHtml("warning", "Crie uma senha antes de escrever",
    "<p>Este endereço é dividido com outros aplicativos, que conseguiriam ler o que estivesse guardado sem proteção.</p>",
    `<a class="ren-button" href="#/cofre">Criar senha</a>`) : "";
}

const campoSenha = (id, rotulo, auto, dica = "") => `<div class="ren-field"><label class="ren-label" for="${id}">${rotulo}</label>
  <input class="ren-input" type="password" id="${id}" autocomplete="${auto}" aria-describedby="${id}-dica ${id}-erro">
  ${dica ? `<p class="ren-hint" id="${id}-dica">${dica}</p>` : ""}<p class="ren-error" id="${id}-erro" hidden></p></div>`;
const DUAS = campoSenha("senha1", "Senha nova", "new-password", `Pelo menos ${SENHA_MINIMA} caracteres. Uma frase curta funciona bem.`) + campoSenha("senha2", "Repita a senha", "new-password");

function erro(el, id, texto) {
  const e = el.querySelector(`#${id}-erro`), c = el.querySelector("#" + id);
  e.textContent = texto; e.hidden = !texto;
  if (texto) { c.setAttribute("aria-invalid", "true"); c.focus(); } else c.removeAttribute("aria-invalid");
}
function lerDuas(el) {
  const [a, b] = [el.querySelector("#senha1").value, el.querySelector("#senha2").value];
  erro(el, "senha1", ""); erro(el, "senha2", "");
  if ([...a].length < SENHA_MINIMA) { erro(el, "senha1", `Use pelo menos ${SENHA_MINIMA} caracteres.`); return null; }
  if (a !== b) { erro(el, "senha2", "As duas senhas não são iguais."); return null; }
  return a;
}

// Liga um formulário a uma ação demorada, com espera visível e sem envio duplo.
function aoEnviar(form, fn) {
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const b = form.querySelector("[type=submit]");
    if (b.getAttribute("aria-busy") === "true") return;
    b.setAttribute("aria-busy", "true");
    try { await fn(); } catch (e) { aviso(e.message || "Não deu certo.", "danger"); } finally { b.removeAttribute("aria-busy"); }
  });
}

// O código aparece uma vez. Só segue quando a pessoa confirma que guardou.
async function mostrarCodigo(codigo) {
  for (;;) {
    const ok = await perguntar({
      titulo: "Guarde o código de recuperação",
      corpo: `<p>Se você esquecer a senha, só este código abre os registros. Ele não fica guardado no aplicativo e não aparece de novo.</p>
        <p class="codigo ren-mono" data-codigo>${codigo}</p><p>Anote fora deste aparelho. Quem tiver o código e o aparelho consegue ler tudo.</p>
        <label class="ren-choice"><input type="checkbox" id="guardei"> Guardei o código em outro lugar</label><p class="ren-error" id="guardei-erro" hidden>Confirme que guardou o código.</p>`,
      acoes: [{ valor: true, texto: "Continuar", tom: "primary" }],
      montar: (d) => d.addEventListener("cancel", (ev) => ev.preventDefault()),
      colher: (d) => { const v = d.querySelector("#guardei").checked; d.querySelector("#guardei-erro").hidden = v; return v ? { v } : null; }
    });
    if (ok) return;
  }
}

export async function telaCriarCofre() {
  const e = await dados.estadoCofre();
  return {
    titulo: "Proteção por senha",
    html: `${cabecalhoVoltar("#/mais", "Mais")}${topo({ titulo: "Criar senha" })}
      <p>${e.compartilhada ? "Este endereço é dividido com outros aplicativos. Por isso, antes de escrever aqui, é preciso criar uma senha." : "A senha é opcional neste endereço. Com ela, quem abrir o aplicativo neste aparelho precisa da senha para ler."}</p>
      <ul><li>Seus registros são cifrados neste aparelho, inclusive os que já existem.</li>
      <li>Ninguém consegue recuperar a senha por você. Você recebe um código de recuperação para guardar.</li>
      <li>As lições e a tela de ajuda continuam abertas sem senha.</li></ul>
      <form class="ren-form estreito">${DUAS}<div class="ren-actions"><button class="ren-button ren-button--primary" type="submit">Criar senha</button></div></form>`,
    depois(el) {
      aoEnviar(el.querySelector("form"), async () => {
        const s = lerDuas(el);
        if (!s) return;
        await mostrarCodigo(await dados.ligarCofre(s));
        aviso("Registros protegidos.");
        if (/^#\/cofre/.test(location.hash)) location.hash = "#/"; else recarregar();
      });
    }
  };
}

export function telaTrancada() {
  return {
    titulo: "Trancado",
    html: `<section class="trancado">${simbolo("", 64)}<h1>Seus registros estão trancados</h1>
      <form class="ren-form estreito">${campoSenha("senha", "Senha", "current-password")}
      <div class="ren-actions"><button class="ren-button ren-button--primary" type="submit">Destrancar</button><a class="ren-button ren-button--quiet" href="#/recuperar">Esqueci a senha</a></div></form>
      <p class="ren-muted">Sem a senha, você ainda pode abrir a <a href="#/biblioteca">Biblioteca</a> e a página <a href="#/ajuda">Quando buscar ajuda</a>.</p></section>`,
    depois(el) {
      aoEnviar(el.querySelector("form"), async () => {
        try { await dados.destrancar(el.querySelector("#senha").value); recarregar(); }
        catch (e) { if (e.name !== "ErroSenha") throw e; erro(el, "senha", "Senha incorreta."); }
      });
      el.querySelector("#senha").focus({ preventScroll: true });
    }
  };
}

export async function telaRecuperar() {
  return {
    titulo: "Recuperar acesso",
    html: `${cabecalhoVoltar("#/", "Início")}${topo({ titulo: "Recuperar acesso", intro: "Use o código de recuperação para criar uma senha nova. Nenhum registro é alterado." })}
      <form class="ren-form estreito"><div class="ren-field"><label class="ren-label" for="codigo">Código de recuperação</label><input class="ren-input ren-mono" id="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="codigo-erro"><p class="ren-error" id="codigo-erro" hidden></p></div>
      ${DUAS}<div class="ren-actions"><button class="ren-button ren-button--primary" type="submit">Criar senha nova</button></div></form>
      <section class="bloco"><h2>Sem a senha e sem o código</h2><p>Não há como abrir os registros deste aparelho. Se você tem um arquivo de backup, apague os dados em <a href="#/ajustes">Ajustes</a> e importe o arquivo.</p></section>`,
    depois(el) {
      aoEnviar(el.querySelector("form"), async () => {
        erro(el, "codigo", "");
        const s = lerDuas(el);
        if (!s) return;
        try { await mostrarCodigo(await dados.mudarSenha({ codigo: el.querySelector("#codigo").value }, s)); }
        catch (e) { if (e.name !== "ErroSenha") throw e; erro(el, "codigo", "Código incorreto."); return; }
        aviso("Senha nova criada. O código antigo não vale mais.");
        location.hash = "#/";
      });
    }
  };
}

export async function telaCofre() {
  const e = await dados.estadoCofre();
  if (!e.ligado) return telaCriarCofre();
  return {
    titulo: "Proteção por senha",
    html: `${cabecalhoVoltar("#/ajustes", "Ajustes")}${topo({ titulo: "Proteção por senha", intro: "Os registros estão cifrados neste aparelho." })}
      <section class="bloco"><h2>Trocar a senha</h2><form id="trocar" class="ren-form estreito">${campoSenha("atual", "Senha atual", "current-password")}${DUAS}
        <div class="ren-actions"><button class="ren-button ren-button--primary" type="submit">Trocar senha</button></div></form>
        <p class="ren-small ren-muted">Você recebe um código de recuperação novo, e o antigo deixa de valer.</p></section>
      ${e.compartilhada ? `<section class="bloco"><h2>Desligar</h2><p>Neste endereço, dividido com outros aplicativos, a proteção não pode ser desligada.</p></section>`
        : `<section class="bloco"><h2>Desligar</h2><p>Os registros voltam a ficar legíveis para quem abrir este navegador.</p><form id="desligar" class="ren-form estreito">${campoSenha("fim", "Senha atual", "current-password")}<div class="ren-actions"><button class="ren-button ren-button--danger" type="submit">Desligar proteção</button></div></form></section>`}`,
    depois(el) {
      aoEnviar(el.querySelector("#trocar"), async () => {
        erro(el, "atual", "");
        const s = lerDuas(el);
        if (!s) return;
        try { await mostrarCodigo(await dados.mudarSenha({ senhaAtual: el.querySelector("#atual").value }, s)); }
        catch (x) { if (x.name !== "ErroSenha") throw x; erro(el, "atual", "Senha incorreta."); return; }
        aviso("Senha trocada.");
        recarregar();
      });
      const d = el.querySelector("#desligar");
      if (d) aoEnviar(d, async () => {
        if (!(await confirmar("Desligar a proteção?", "<p>Os registros deixam de ser cifrados neste aparelho.</p>", "Desligar"))) return;
        try { await dados.desligarCofre(el.querySelector("#fim").value); }
        catch (x) { if (x.name !== "ErroSenha") throw x; erro(el, "fim", "Senha incorreta."); return; }
        aviso("Proteção desligada.");
        recarregar();
      });
    }
  };
}
