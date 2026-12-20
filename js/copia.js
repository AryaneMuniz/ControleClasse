// copia.js — protege os dados do aparelho e salva a cópia de segurança.
// 1) pedirPermanencia(): pede ao navegador para NÃO apagar os dados do app quando faltar
//    espaço (sem isso, o celular pode limpar o armazenamento sozinho).
// 2) salvarCopia(): no celular abre o menu "Compartilhar" com o arquivo (Drive, WhatsApp,
//    e-mail...); no computador, ou se o celular não deixar, baixa o arquivo.

export async function pedirPermanencia() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* navegador sem suporte: segue normal */ }
}

export async function dadosPermanentes() {
  try { return navigator.storage?.persisted ? await navigator.storage.persisted() : false; } catch { return false; }
}

const celular = () => matchMedia("(pointer: coarse)").matches;

// Devolve "compartilhado", "baixado" ou "cancelado" (fechou o menu sem escolher).
export async function salvarCopia(nome, texto) {
  if (celular() && navigator.canShare) {
    // Alguns Androids não compartilham .json: aí vai como .txt (a restauração aceita os dois).
    const opcoes = [
      new File([texto], nome, { type: "application/json" }),
      new File([texto], nome.replace(/\.json$/, ".txt"), { type: "text/plain" }),
    ];
    const arq = opcoes.find((f) => { try { return navigator.canShare({ files: [f] }); } catch { return false; } });
    if (arq) {
      try {
        await navigator.share({ files: [arq], title: nome });
        return "compartilhado";
      } catch (e) {
        if (e?.name === "AbortError") return "cancelado";
        // outro erro: cai para o download
      }
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "application/json;charset=utf-8" }));
  a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "baixado";
}
