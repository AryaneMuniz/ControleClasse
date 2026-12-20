// correcao.js — as respostas do aluno voltam para a professora e o app corrige.
// Puro (sem tela). Testado em testes/correcao.test.js.
//
// Como funciona:
// 1. Ao enviar o link, o app da professora guarda um "envio" NO APARELHO DELA, com o gabarito
//    da prova montada (o gabarito nunca vai no link do aluno).
// 2. O link leva só o número do envio. No fim, o aluno manda de volta um link #r=... com as
//    escolhas (índices, sem texto da prova) e esse número.
// 3. A professora abre esse link no app dela: o app acha o envio, compara e mostra a correção.

const LETRAS = "abcdefghij";

// "1,0" -> 1 · "1.5" -> 1.5 · "" -> null
export function numeroValor(v) {
  const t = String(v ?? "").trim().replace(",", ".").replace(/[^\d.]/g, "");
  const n = parseFloat(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const texto = (linhas) => (linhas || []).map((l) => l.map((p) => p.t).join("")).join(" ");

// Gabarito de uma prova JÁ MONTADA (com as alternativas na ordem que o aluno vê).
export function gabaritoDe(m) {
  return m.paginas.flat().map((q) => ({
    n: q.numero,
    tipo: q.tipo,
    enun: texto(q.linhas).slice(0, 300),
    valor: numeroValor(q.valor),
    certa: q.alternativas.length ? (() => { const k = q.alternativas.findIndex((a) => a.correta); return k < 0 ? null : k; })() : null,
    alts: q.alternativas.map((a) => ({ letra: a.letra, cor: a.cor?.nome || "", texto: texto(a.linhas).slice(0, 200) })),
    vf: q.itensVF.map((v) => (v.certa === "V" || v.certa === "F" ? v.certa : null)),
    frases: q.itensVF.map((v) => texto(v.linhas).slice(0, 200)),
    itens: q.itens.map((it) => it.letra),
  }));
}

// A resposta chega de fora (link): reconstrói só com campos conhecidos e valores conferidos.
const str = (v, max) => String(v ?? "").slice(0, max);
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const hora = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };
export function limparResposta(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.q)) throw new Error("resposta inválida");
  const e = /^[A-Za-z0-9]{1,40}$/.test(d.e) ? d.e : "";
  return {
    e,
    ap: str(d.ap, 40),
    em: hora(d.em),
    fim: !!d.fim,
    q: lista(d.q, 100).map((r) => {
      const a = Number.isInteger(r?.a) && r.a >= 0 && r.a < 10 ? r.a : null;
      const vf = lista(r?.vf, 20).map((x) => (x === "V" || x === "F" ? x : null));
      const t = {};
      if (r?.t && typeof r.t === "object") for (const k of Object.keys(r.t).slice(0, 10)) if (/^[_a-j]$/.test(k)) t[k] = str(r.t[k], 2000);
      return { a, vf, t, au: lista(r?.au, 10).filter((k) => /^[_a-j]$/.test(k)) };
    }),
    s: lista(d.s, 50).map((x) => ({ q: hora(x?.q), c: str(x?.c, 80) })),
    p: lista(d.p, 50).map((x) => ({ q: hora(x?.q), d: Math.min(hora(x?.d), 6 * 3600000) })),
  };
}

// Compara. status: certa | errada | parcial | branco | semGabarito | manual
// manual: notas que a professora deu nas questões de escrever { [índice]: 1 | 0.5 | 0 }.
export function corrigir(gab, r, manual = {}) {
  const itens = gab.map((g, i) => {
    const x = r.q[i] || { a: null, vf: [], t: {}, au: [] };
    const base = { n: g.n, tipo: g.tipo, valor: g.valor, pontos: 0, acerto: 0 };
    if (g.tipo === "multipla") {
      if (g.certa == null) return { ...base, status: "semGabarito", escolhida: x.a };
      if (x.a == null) return { ...base, status: "branco", escolhida: null, certa: g.certa };
      const ok = x.a === g.certa;
      return { ...base, status: ok ? "certa" : "errada", escolhida: x.a, certa: g.certa, acerto: ok ? 1 : 0, pontos: ok ? g.valor || 0 : 0 };
    }
    if (g.tipo === "vf") {
      const comGab = g.vf.map((c, k) => ({ c, k })).filter((v) => v.c);
      if (!comGab.length) return { ...base, status: "semGabarito", vf: x.vf };
      const acertos = comGab.filter((v) => x.vf[v.k] === v.c).length;
      const branco = comGab.every((v) => !x.vf[v.k]);
      const frac = acertos / comGab.length;
      const status = branco ? "branco" : frac === 1 ? "certa" : frac === 0 ? "errada" : "parcial";
      return { ...base, status, vf: x.vf, acerto: frac, pontos: (g.valor || 0) * frac, frasesCertas: acertos, frasesTotal: comGab.length };
    }
    const m = manual[i];
    if (m === 1 || m === 0.5 || m === 0) {                  // a professora já corrigiu
      return { ...base, status: m === 1 ? "certa" : m === 0 ? "errada" : "parcial", t: x.t, au: x.au, corrigida: m, acerto: m, pontos: (g.valor || 0) * m };
    }
    const escreveu = Object.values(x.t || {}).some((t) => t.trim()) || (x.au || []).length;
    if (!escreveu) return { ...base, status: "branco", t: x.t, au: x.au, aberta: true };   // nada escrito nem gravado
    return { ...base, status: "manual", t: x.t, au: x.au };
  });
  const objetivas = itens.filter((i) => i.corrigida == null && !i.aberta && ["certa", "errada", "parcial", "branco"].includes(i.status));
  const contam = itens.filter((i) => ["certa", "errada", "parcial", "branco"].includes(i.status));   // marcar + as que ela corrigiu
  const acertos = objetivas.reduce((s, i) => s + i.acerto, 0);
  // Com valor em todas: soma dos pontos de 0 até a soma dos valores da PROVA INTEIRA (a questão ainda
  // sem correção conta 0 até ser corrigida). Sem valor: proporção das que contam, de 0 a 10.
  const todasComValor = itens.length > 0 && itens.every((i) => i.valor);
  const nota = !contam.length ? null : todasComValor ? contam.reduce((s, i) => s + i.pontos, 0) : (contam.reduce((s, i) => s + i.acerto, 0) / contam.length) * 10;
  const max = todasComValor ? itens.reduce((s, i) => s + i.valor, 0) : 10;
  return {
    itens, acertos, objetivas: objetivas.length, nota, max,
    pendentes: itens.filter((i) => i.status === "manual" || i.status === "semGabarito").length,
  };
}

export const numBR = (n) => (n == null ? "" : (Math.round(n * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 }));
export const letraDe = (k) => (k == null ? "" : LETRAS[k] || "");

// Tira de um texto colado o código da resposta (aceita o link inteiro ou só o código).
export function codigoDaResposta(t) {
  const s = String(t || "").trim();
  const m = s.match(/#r=([A-Za-z0-9_-]+)/) || s.match(/^([A-Za-z0-9_-]{20,})$/);
  return m ? m[1] : "";
}
