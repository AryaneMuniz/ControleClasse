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
// resultados: [{ id, envioId, recebido, r, manual? }]                     (respostas que voltaram)
// aprovacoes: [{ id, pid, ver, prof, prova, recebido, status, comentario }]  (pedidos que a DIREÇÃO recebeu)
// prova.adaptadas: [{ id, nome, alunoId, aj }]  (cada adaptação é um item ligado à prova: as questões
//   vêm sempre da prova, então corrigir a prova corrige todas; a aprovação da prova vale para todas)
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

// Antes cada prova guardava UMA adaptação (p.aj, p.alunoId): vira a primeira da lista.
export function comAdaptadas(p) {
  if (Array.isArray(p.adaptadas)) return p;
  const { aj, alunoId, ...resto } = p;
  const tem = alunoId || (aj && Object.keys(aj).length);
  return { ...resto, adaptadas: tem ? [{ id: "a" + String(p.id || "1").replace(/[^A-Za-z0-9]/g, "").slice(0, 30), nome: "", alunoId: alunoId || "", aj: aj || {} }] : [] };
}

// Antes de existir "Prova com som", qualquer adaptada ia por link. Fica marcada como com som
// a que já foi por link, tinha a voz ajustada ou pedia ledor; as outras ficam só Word/PDF.
function marcarSom(aj, jaFoiPorLink = false) {
  if (!aj || typeof aj !== "object" || "som" in aj) return aj;
  const som = jaFoiPorLink || (aj.vozVel != null && aj.vozVel !== 0.9) || (aj.orientacoes || []).includes("ledor");
  return { ...aj, som };
}

export function normalizar(e) {
  if (!e || typeof e !== "object" || !Array.isArray(e.provas)) throw new Error("Esse arquivo não é uma cópia do Adaptador de Provas.");
  const envios = Array.isArray(e.envios) ? e.envios : [];
  const provas = e.provas.map(comAdaptadas).map((p) => ({ ...p, adaptadas: p.adaptadas.map((ad) => ({ ...ad, aj: marcarSom(ad.aj, envios.some((x) => x.adId === ad.id)) })) }));
  const alunos = (Array.isArray(e.alunos) ? e.alunos : []).map((a) => ({ ...a, aj: marcarSom(a.aj) }));
  return { ...vazio(), ...e, provas, alunos, envios, resultados: Array.isArray(e.resultados) ? e.resultados : [], aprovacoes: Array.isArray(e.aprovacoes) ? e.aprovacoes : [] };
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
