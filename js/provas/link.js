import { CORES, PADRAO } from "./adaptacoes.js";

// link.js — "Enviar link": a prova adaptada vai DENTRO do link (comprimida), depois do #.
// O que vem depois do # nunca sai do aparelho para o servidor: o GitHub não vê a prova.
// Vai só o que o aluno precisa: a prova já montada (sem o gabarito), se lê em voz alta,
// o apelido (se tiver perfil) e a senha da professora EMBARALHADA (hash), para destravar.

const b64url = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const deB64url = (t) => {
  const bin = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
async function passar(bytes, stream) {
  const r = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(r).arrayBuffer());
}

export async function codificar(obj) {
  return b64url(await passar(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream("deflate-raw")));
}
export async function decodificar(texto) {
  return JSON.parse(new TextDecoder().decode(await passar(deB64url(texto), new DecompressionStream("deflate-raw"))));
}

export async function hashSenha(senha, sal) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${sal}:${senha}:prova-adaptada`));
  return b64url(new Uint8Array(d));
}

// A prova montada, sem o gabarito e sem nada que o aluno não precise.
export function semGabarito(m) {
  return {
    ...m,
    avisos: [],
    orientacoes: [],
    paginas: m.paginas.map((pg) => pg.map((q) => ({ ...q, valor: "", alternativas: q.alternativas.map(({ correta, texto, ...a }) => a), itensVF: q.itensVF.map(({ certa, texto, ...v }) => v) }))),
  };
}

export const LIMITE_LINK = 60000;   // o WhatsApp corta mensagens muito longas

// O link pode ter sido montado por qualquer pessoa: antes de mostrar, a prova é
// RECONSTRUÍDA só com campos conhecidos e valores conferidos (nada de HTML, cores
// ou ids estranhos). Isso impede link falso com código escondido.
const texto = (v, max = 3000) => String(v ?? "").slice(0, max);
const inteiro = (v, min, max, padrao) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao; };
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const linha = (l) => lista(l, 80).map((p) => ({ t: texto(p?.t, 2000), b: !!p?.b }));
const linhas = (ls) => lista(ls, 80).map(linha);
const LETRAS = "abcdefghij";
const imagem = (i) => (typeof i?.src === "string" && i.src.length < 400000 && /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(i.src) ? { tipo: i.src.slice(5, i.src.indexOf(";")), src: i.src, desc: texto(i.desc, 300) } : null);

export function limparDoLink(d) {
  if (!d || typeof d !== "object" || !d.m) throw new Error("link inválido");
  const m = d.m, aj = m.aj || {};
  let n = 0;
  const paginas = lista(m.paginas, 100).map((pg) => lista(pg, 100).map((q) => {
    n++;
    const tipo = ["multipla", "vf", "aberta", "itens"].includes(q?.tipo) ? q.tipo : "aberta";
    return {
      id: "q" + n,                                  // ids próprios (nada de "__proto__")
      numero: n,
      tipo,
      linhas: linhas(q?.linhas),
      imagens: lista(q?.imagens, 10).map(imagem).filter(Boolean),
      alternativas: lista(q?.alternativas, 10).map((a, k) => ({ letra: LETRAS[k], cor: CORES.find((c) => c.nome === a?.cor?.nome) || null, linhas: linhas(a?.linhas) })),
      itensVF: lista(q?.itensVF, 20).map((v) => ({ linhas: linhas(v?.linhas) })),
      itens: lista(q?.itens, 10).map((it, k) => ({ letra: LETRAS[k], linhas: linhas(it?.linhas), linhasResposta: inteiro(it?.linhasResposta, 0, 20, 2) })),
      valor: "",
      linhasResposta: inteiro(q?.linhasResposta, 0, 30, 0),
    };
  }));
  const ajLimpo = { ...PADRAO, letra: inteiro(aj.letra, 10, 32, 14), caixaAlta: !!aj.caixaAlta, coresOpcoes: !!aj.coresOpcoes, orientacoes: [],
    vozVel: Math.min(1.3, Math.max(0.5, Number(aj.vozVel) || 0.9)) };
  return {
    sal: texto(d.sal, 100), h: texto(d.h, 100), ler: d.ler !== false, apelido: texto(d.apelido, 40),
    e: /^[A-Za-z0-9]{1,40}$/.test(d.e) ? d.e : "",          // nº do envio (para a correção voltar)
    treino: !!d.treino,
    ate: Number.isFinite(Number(d.ate)) && Number(d.ate) > 0 ? Number(d.ate) : 0,   // validade do link (0 = sem prazo)
    m: { titulo: texto(m.titulo, 300), mensagem: texto(m.mensagem, 500), instrucoes: linhas(m.instrucoes), avisos: [], orientacoes: [], paginas, total: n, aj: ajLimpo },
  };
}

// Até quando o link abre: "hoje" (até meia-noite), N dias ou "0" (sem prazo).
// O relógio é o do aparelho do aluno: serve para evitar abrir antes/depois, não é cofre.
export function fimDaValidade(v, agora = Date.now()) {
  if (v === "hoje") { const d = new Date(agora); d.setHours(23, 59, 59, 999); return d.getTime(); }
  const dias = Number(v);
  return dias > 0 ? agora + dias * 86400000 : 0;
}
