// dados.js — guarda tudo NO APARELHO (IndexedDB, que aguenta as imagens das provas).
// Nada vai para a internet. Formato:
// {
//   versao: 1, escola: "", professora: "",
//   provas: [{ id, nome, criada, titulo, instrucoes: [texto], questoes: [questão] }],
//   alunos: [{ id, apelido, aj }]   // perfil de adaptação por aluno (apelido, SEM diagnóstico)
// }
// questão: { id, tipo, enunciado ("**negrito**"), imagens: [{tipo, src (dataURL)}],
//            alternativas: [{texto, correta}], itensVF: [{texto}], linhas }

const BANCO = "adaptadorProvas", LOJA = "estado", CHAVE = "E";

// envios: [{ id, provaId, nome, alunoId, apelido, quando, gab }]  (gabarito de cada link enviado)
// resultados: [{ id, envioId, recebido, r }]                       (respostas que voltaram)
// aprovacoes: [{ id, pid, ver, prof, prova, recebido, status, comentario }]  (pedidos que a DIREÇÃO recebeu)
// prova.aprovacao: { status, pedidoId, versao, assinatura, comentario, historico }  (lado da professora)
export const vazio = () => ({ versao: 1, escola: "", professora: "", provas: [], alunos: [], envios: [], resultados: [], aprovacoes: [] });

function abrir() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

export async function carregar() {
  try {
    const db = await abrir();
    return await new Promise((ok) => {
      const r = db.transaction(LOJA).objectStore(LOJA).get(CHAVE);
      r.onsuccess = () => ok(r.result ? normalizar(r.result) : vazio());
      r.onerror = () => ok(vazio());
    });
  } catch { return vazio(); }
}

export async function salvar(E) {
  try {
    const db = await abrir();
    await new Promise((ok, erro) => {
      const t = db.transaction(LOJA, "readwrite");
      t.objectStore(LOJA).put(E, CHAVE);
      t.oncomplete = ok; t.onerror = () => erro(t.error);
    });
    return true;
  } catch { return false; }
}

export function normalizar(e) {
  if (!e || typeof e !== "object" || !Array.isArray(e.provas)) throw new Error("Esse arquivo não é uma cópia do Adaptador de Provas.");
  return { ...vazio(), ...e, alunos: Array.isArray(e.alunos) ? e.alunos : [], envios: Array.isArray(e.envios) ? e.envios : [], resultados: Array.isArray(e.resultados) ? e.resultados : [], aprovacoes: Array.isArray(e.aprovacoes) ? e.aprovacoes : [] };
}

export const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Imagem do Word -> dataURL menor (até 1000 px), para não pesar.
export async function encolherImagem({ tipo, dados }) {
  const blob = new Blob([dados], { type: tipo });
  try {
    const bmp = await createImageBitmap(blob);
    const escala = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala);
    const g = c.getContext("2d");
    const png = tipo === "image/png" || tipo === "image/gif";
    if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return { tipo: png ? "image/png" : "image/jpeg", src: c.toDataURL(png ? "image/png" : "image/jpeg", 0.85) };
  } catch {
    const b64 = btoa(Array.from(dados, (x) => String.fromCharCode(x)).join(""));
    return { tipo, src: `data:${tipo};base64,${b64}` };
  }
}

// dataURL -> { tipo, dados } (para gerar o Word)
export function bytesDaImagem(img) {
  if (img.dados) return img;
  const [cab, b64] = img.src.split(",");
  const tipo = cab.match(/data:([^;]+)/)?.[1] || "image/png";
  const bin = atob(b64);
  const dados = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) dados[i] = bin.charCodeAt(i);
  return { tipo, dados };
}

// Imagem menor ainda, para caber no link da prova (tam = lado maior em px).
export async function reduzirImagem(img, tam) {
  if (!tam) return img;
  try {
    const bmp = await createImageBitmap(await (await fetch(img.src)).blob());
    const escala = Math.min(1, tam / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return { tipo: "image/jpeg", src: c.toDataURL("image/jpeg", 0.6) };
  } catch { return img; }
}
