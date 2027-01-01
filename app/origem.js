// O navegador separa os sites por origem (protocolo + domínio + porta), não por pasta.
// Num endereço dividido com outros apps, o código deles consegue abrir o nosso IndexedDB.
// Aqui se decide se este endereço é exclusivo. A regra é conservadora: na dúvida, é compartilhado.

export function ehOrigemCompartilhada(local = globalThis.location) {
  if (!local) return false;
  const pasta = local.pathname.replace(/[^/]*$/, "");
  // Página fora da raiz: outras pastas da mesma origem podem ter outros apps.
  // *.github.io: um repositório publicado na raiz continua dividindo a origem com os demais.
  return pasta !== "/" || /\.github\.io$/i.test(local.hostname);
}
