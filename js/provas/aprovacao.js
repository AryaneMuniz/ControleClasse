// aprovacao.js — a professora pede aprovação da prova à direção, por link (sem servidor).
// Puro (sem tela). Testado em testes/aprovacao.test.js.
//
// 1. Professora: "Pedir aprovação" -> link #a=... com a prova COMPLETA (com gabarito, a
//    direção precisa conferir) e o nome da professora. Cada envio é uma versão nova.
// 2. Diretora: abre o link (no navegador, sem instalar nada), lê, aprova ou pede
//    alterações com um comentário -> link #d=... de volta para a professora.
//    O navegador dela guarda os pedidos e monta o painel "Aprovações" por professora.
// 3. Professora: abre o #d=... -> a prova mostra "Aprovada" ou "Alterações pedidas".
// Sem servidor não dá para provar quem aprovou: o painel da direção é o registro oficial.

import { PADRAO, ORIENTACOES } from "./adaptacoes.js";

const str = (v, max) => String(v ?? "").slice(0, max);
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const inteiro = (v, min, max, padrao) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao; };
const ID = /^[A-Za-z0-9]{1,40}$/;
const imagem = (i) => (typeof i?.src === "string" && i.src.length < 400000 && /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(i.src)
  ? { tipo: i.src.slice(5, i.src.indexOf(";")), src: i.src, desc: str(i.desc, 300) } : null);

// Adaptações que vão para a direção ver (só os campos conhecidos, do tipo certo).
// Aprovação pela direção: GUARDADA (desligada) por pedido da professora. O código, os dados e os
// links que já existem continuam funcionando; só sai da tela. Para voltar, troque para true.
export const COM_DIRECAO = false;
// Link da prova com som para o tablet do aluno: GUARDADO (desligado) também. Mesma ideia: some da
// tela (opção "Prova com som", botões de link, aba Respostas, senha); para voltar, troque para true.
export const COM_LINK = false;

export function limparAj(aj) {
  const r = {};
  for (const [k, v] of Object.entries(PADRAO)) {
    if (k === "som") continue;          // como a prova chega ao aluno, não o conteúdo: não mexe na aprovação
    if (k === "questoes") r[k] = null;
    else if (k === "orientacoes") r[k] = lista(aj?.orientacoes, 20).filter((x) => x in ORIENTACOES);
    else r[k] = typeof aj?.[k] === typeof v ? aj[k] : v;
  }
  return r;
}

// Uma adaptação vista como "prova para aprovar": as questões que entram, as adaptações
// e a aprovação PRÓPRIA dela (ad.aprovacao). Assim cada adaptada pede a sua.
export function alvoAprov(p, ad) {
  if (!ad) return p;
  const aj = { ...structuredClone(PADRAO), ...(ad.aj || {}) };
  const questoes = aj.questoes ? p.questoes.filter((q) => aj.questoes.includes(q.id)) : p.questoes;
  const o = { ...p, id: ad.id, provaId: p.id, questoes, adaptacao: { aj: limparAj(aj) } };
  Object.defineProperty(o, "aprovacao", { get: () => ad.aprovacao, set: (v) => { ad.aprovacao = v; }, enumerable: true, configurable: true });
  return o;
}

// Só o que importa para conferir a prova (nada de perfis nem alunos; na adaptada, as adaptações).
export function provaParaPedido(p) {
  return {
    ...(p.adaptacao ? { adaptacao: { aj: limparAj(p.adaptacao.aj) } } : {}),
    nome: p.nome || "", titulo: p.titulo || "", instrucoes: p.instrucoes || [], meta: { disciplina: p.meta?.disciplina || "", serie: p.meta?.serie || "", periodo: p.meta?.periodo || "" },
    questoes: p.questoes.map((q) => ({
      tipo: q.tipo, enunciado: q.enunciado || "", valor: q.valor || "", linhas: q.linhas ?? 3,
      imagens: (q.imagens || []).map((i) => ({ src: i.src, desc: i.desc || "" })),
      alternativas: q.tipo === "multipla" ? (q.alternativas || []).map((a) => ({ texto: a.texto || "", correta: !!a.correta })) : [],
      itensVF: q.tipo === "vf" ? (q.itensVF || []).map((v) => ({ texto: v.texto || "", certa: v.certa || "" })) : [],
      itens: q.tipo === "itens" ? (q.itens || []).map((it) => ({ texto: it.texto || "", linhas: it.linhas ?? 2 })) : [],
    })),
  };
}

// "Impressão digital" da prova: muda se qualquer texto, gabarito ou imagem mudar.
export function assinatura(p) {
  const t = JSON.stringify(provaParaPedido(p));
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36) + t.length.toString(36);
}

export function limparProva(p) {
  const q = (x) => {
    const tipo = ["multipla", "vf", "aberta", "itens"].includes(x?.tipo) ? x.tipo : "aberta";
    return {
      tipo, enunciado: str(x?.enunciado, 3000), valor: str(x?.valor, 20), linhas: inteiro(x?.linhas, 0, 30, 3),
      imagens: lista(x?.imagens, 10).map(imagem).filter(Boolean),
      alternativas: lista(x?.alternativas, 10).map((a) => ({ texto: str(a?.texto, 1000), correta: a?.correta === true })),
      itensVF: lista(x?.itensVF, 20).map((v) => ({ texto: str(v?.texto, 1000), certa: v?.certa === "V" || v?.certa === "F" ? v.certa : "" })),
      itens: lista(x?.itens, 10).map((it) => ({ texto: str(it?.texto, 1000), linhas: inteiro(it?.linhas, 0, 20, 2) })),
    };
  };
  return {
    ...(p?.adaptacao ? { adaptacao: { aj: limparAj(p.adaptacao.aj) } } : {}),
    nome: str(p?.nome, 200), titulo: str(p?.titulo, 300), instrucoes: lista(p?.instrucoes, 30).map((x) => str(x, 1000)),
    meta: { disciplina: str(p?.meta?.disciplina, 100), serie: str(p?.meta?.serie, 100), periodo: str(p?.meta?.periodo, 100) },
    questoes: lista(p?.questoes, 100).map(q),
  };
}

export const emailValido = (v) => { const e = str(v, 120).trim(); return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e) ? e : ""; };

// Pedido que chega no navegador da diretora.
export function limparPedido(d) {
  if (!d || d.t !== "aprov" || !ID.test(d.id) || !ID.test(d.pid)) throw new Error("pedido inválido");
  return { id: d.id, pid: d.pid, ver: inteiro(d.ver, 1, 999, 1), rot: str(d.rot, 60), prof: str(d.prof, 60) || "Professora", email: emailValido(d.email), quando: inteiro(d.quando, 0, 9e15, 0), prova: limparProva(d.prova) };
}

// Devolutiva que chega no app da professora.
export function limparDevolutiva(d) {
  if (!d || d.t !== "dev" || !ID.test(d.id) || !ID.test(d.pid)) throw new Error("devolutiva inválida");
  return { id: d.id, pid: d.pid, ver: inteiro(d.ver, 1, 999, 1), st: d.st === "aprovada" ? "aprovada" : "alterar", c: str(d.c, 3000), quando: inteiro(d.quando, 0, 9e15, 0) };
}

// Acha o código de um link colado (aceita o e-mail inteiro e links "protegidos" do Outlook).
export function codigoDoLink(t, tipo) {
  let s = String(t || "");
  try { s = decodeURIComponent(s); } catch { /* fica como veio */ }
  const m = s.match(new RegExp(`#${tipo}=([A-Za-z0-9_-]+)`));
  return m ? m[1] : "";
}

// A professora aplica a devolutiva na prova. Devolve o que aconteceu.
export function aplicarDevolutiva(p, dev) {
  const a = p.aprovacao;
  if (!a) return "desconhecida";
  const h = (a.historico ||= []).find((x) => x.id === dev.id);
  if (!h) return "desconhecida";
  h.status = dev.st; h.comentario = dev.c; h.respondido = dev.quando || Date.now();
  if (dev.id !== a.pedidoId) return "antiga";              // resposta de uma versão velha: só registra
  a.status = dev.st; a.comentario = dev.c; a.respondido = h.respondido;
  return dev.st;
}

// Situação para mostrar na professora.
export function situacao(p) {
  const a = p.aprovacao;
  if (!a) return null;
  const mudou = a.status === "aprovada" && a.assinatura && a.assinatura !== assinatura(p);
  return { ...a, mudou };
}

