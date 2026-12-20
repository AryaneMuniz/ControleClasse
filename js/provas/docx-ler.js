// docx-ler.js — transforma o .docx em uma lista de "blocos" (parágrafos), cada um com
// pedaços de texto (com negrito/itálico/sublinhado), a numeração automática do Word já
// escrita ("1.", "a)") e as imagens. Tudo no aparelho: nada é enviado para fora.
// Lê o XML com um leitor simples próprio (funciona no navegador e nos testes em Node).

import { lerZip } from "./zip.js";

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const desescapar = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e] ?? m);

// Leitor de XML mínimo: devolve uma árvore { nome, attrs, filhos, texto }.
export function lerXml(xml) {
  const raiz = { nome: "#raiz", attrs: {}, filhos: [] };
  const pilha = [raiz];
  const re = /<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][\s\S]*?>|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    const topo = pilha[pilha.length - 1];
    if (m[6] !== undefined) { topo.filhos.push({ nome: "#texto", texto: desescapar(m[6]) }); continue; }
    if (m[5] !== undefined) { topo.filhos.push({ nome: "#texto", texto: m[5] }); continue; }
    if (!m[2]) continue;
    if (m[1]) { if (pilha.length > 1) pilha.pop(); continue; }
    const attrs = {};
    for (const a of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = desescapar(a[2] ?? a[3]);
    const no = { nome: m[2], attrs, filhos: [] };
    topo.filhos.push(no);
    if (!m[4]) pilha.push(no);
  }
  return raiz;
}
const filho = (no, nome) => no?.filhos?.find((f) => f.nome === nome);
const filhos = (no, nome) => (no?.filhos || []).filter((f) => f.nome === nome);
function* descendentes(no, nome) {
  for (const f of no.filhos || []) {
    if (f.nome === nome) yield f;
    yield* descendentes(f, nome);
  }
}
const ligado = (no) => !!no && !["0", "false", "none"].includes(no.attrs["w:val"]);

// numbering.xml: numId -> nível -> { fmt, texto, inicio }
function lerNumeracao(xml) {
  if (!xml) return { nums: {}, abstratos: {} };
  const r = lerXml(xml);
  const doc = filho(r, "w:numbering");
  const abstratos = {};
  for (const a of filhos(doc, "w:abstractNum")) {
    const niveis = {};
    for (const l of filhos(a, "w:lvl")) {
      niveis[l.attrs["w:ilvl"]] = {
        fmt: filho(l, "w:numFmt")?.attrs["w:val"] || "decimal",
        texto: filho(l, "w:lvlText")?.attrs["w:val"] ?? "%1.",
        inicio: Number(filho(l, "w:start")?.attrs["w:val"] ?? 1),
      };
    }
    abstratos[a.attrs["w:abstractNumId"]] = niveis;
  }
  const nums = {};
  for (const n of filhos(doc, "w:num")) nums[n.attrs["w:numId"]] = filho(n, "w:abstractNumId")?.attrs["w:val"];
  return { nums, abstratos };
}

const LETRAS = "abcdefghijklmnopqrstuvwxyz";
const ROMANOS = [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
function formatar(n, fmt) {
  if (fmt === "lowerLetter") return LETRAS[(n - 1) % 26];
  if (fmt === "upperLetter") return LETRAS[(n - 1) % 26].toUpperCase();
  if (fmt === "lowerRoman" || fmt === "upperRoman") {
    let s = "", x = n;
    for (const [v, r] of ROMANOS) while (x >= v) { s += r; x -= v; }
    return fmt === "upperRoman" ? s.toUpperCase() : s;
  }
  if (fmt === "bullet" || fmt === "none") return "";
  return String(n);
}

function textoDoRun(r) {
  let t = "";
  for (const f of r.filhos) {
    if (f.nome === "w:t") t += f.filhos.map((x) => x.texto || "").join("");
    else if (f.nome === "w:tab") t += "\t";
    else if (f.nome === "w:br" || f.nome === "w:cr") t += "\n";
    else if (f.nome === "w:noBreakHyphen") t += "-";
  }
  return t;
}

// Parágrafo -> { pedacos: [{t,b,i,u}], imagens: [rId], num: {id, nivel} | null }
function lerParagrafo(p) {
  const bloco = { pedacos: [], imagens: [], num: null };
  const pPr = filho(p, "w:pPr");
  const numPr = filho(pPr, "w:numPr");
  if (numPr) {
    const id = filho(numPr, "w:numId")?.attrs["w:val"];
    if (id && id !== "0") bloco.num = { id, nivel: filho(numPr, "w:ilvl")?.attrs["w:val"] || "0" };
  }
  bloco.estilo = filho(pPr, "w:pStyle")?.attrs["w:val"] || "";
  const visitar = (no) => {
    for (const f of no.filhos || []) {
      if (f.nome === "w:r") {
        const rPr = filho(f, "w:rPr");
        const t = textoDoRun(f);
        if (t) bloco.pedacos.push({ t, b: ligado(filho(rPr, "w:b")), i: ligado(filho(rPr, "w:i")), u: ligado(filho(rPr, "w:u")) });
        for (const blip of descendentes(f, "a:blip")) if (blip.attrs["r:embed"]) bloco.imagens.push(blip.attrs["r:embed"]);
        for (const im of descendentes(f, "v:imagedata")) if (im.attrs["r:id"]) bloco.imagens.push(im.attrs["r:id"]);
      } else if (["w:hyperlink", "w:smartTag", "w:ins", "w:fldSimple", "w:sdt", "w:sdtContent", "w:customXml"].includes(f.nome)) visitar(f);
      // w:del (texto apagado com controle de alterações) fica de fora
    }
  };
  visitar(p);
  return bloco;
}

const TIPOS_IMG = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp", svg: "image/svg+xml" };

// Lê o .docx. Devolve { blocos: [{texto, pedacos, rotulo, nivel, imagens: [{tipo, dados}]}] }
export async function lerDocx(bytes) {
  const zip = await lerZip(bytes);
  const dec = new TextDecoder();
  const doc = zip.get("word/document.xml");
  if (!doc) throw new Error("Esse arquivo não parece um Word (.docx).");
  const num = lerNumeracao(zip.get("word/numbering.xml") && dec.decode(zip.get("word/numbering.xml")));
  const rels = {};
  const relXml = zip.get("word/_rels/document.xml.rels");
  if (relXml) for (const r of descendentes(lerXml(dec.decode(relXml)), "Relationship")) rels[r.attrs.Id] = r.attrs.Target;

  const corpo = filho(filho(lerXml(dec.decode(doc)), "w:document"), "w:body");
  const contadores = {};             // abstractId -> [contagem por nível]
  const blocos = [];
  const juntar = (no) => {
    for (const f of no.filhos || []) {
      if (f.nome === "w:p") blocos.push(lerParagrafo(f));
      else if (f.nome === "w:tbl") for (const c of descendentes(f, "w:tc")) for (const p of filhos(c, "w:p")) blocos.push({ ...lerParagrafo(p), naTabela: true });
      else if (f.nome === "w:sdt" || f.nome === "w:sdtContent") juntar(f);
    }
  };
  juntar(corpo);

  return {
    blocos: blocos.map((b) => {
      let rotulo = "", nivel = 0;
      if (b.num) {
        const abs = num.nums[b.num.id];
        const niveis = num.abstratos[abs] || {};
        nivel = Number(b.num.nivel);
        const c = (contadores[abs] ||= []);
        for (let k = 0; k <= nivel; k++) if (c[k] === undefined) c[k] = (niveis[k]?.inicio ?? 1) - 1;
        c[nivel]++;
        c.length = nivel + 1;          // zera os níveis de baixo
        const lv = niveis[nivel] || { fmt: "decimal", texto: "%1." };
        rotulo = lv.fmt === "bullet" ? "•" : lv.texto.replace(/%(\d)/g, (_, k) => formatar(c[k - 1] ?? 1, niveis[k - 1]?.fmt || "decimal"));
      }
      const imagens = b.imagens.map((id) => {
        const alvo = rels[id];
        if (!alvo) return null;
        const caminho = alvo.startsWith("/") ? alvo.slice(1) : "word/" + alvo.replace(/^\.\//, "");
        const dados = zip.get(caminho);
        const ext = caminho.split(".").pop().toLowerCase();
        return dados && TIPOS_IMG[ext] ? { tipo: TIPOS_IMG[ext], dados } : null;
      }).filter(Boolean);
      return { texto: b.pedacos.map((x) => x.t).join(""), pedacos: b.pedacos, rotulo, nivel, imagens, numerado: !!b.num, naTabela: !!b.naTabela };
    }),
  };
}
