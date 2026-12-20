// dados.js — onde os dados moram: no localStorage DESTE aparelho.
// Nada vai para internet nem para o GitHub (o repositório guarda só o código).
// Para não perder nada ao trocar de aparelho: cópia de segurança (arquivo .json).

import { OBS_INICIAIS, MODELO_PADRAO, MODELOS_INICIAIS } from "./textos.js";

// Ajustes (aba Ajustes). Tudo tem padrão; backup antigo ganha o que faltar.
export function padroesAjustes() {
  return {
    inicio: "branco",        // como a chamada do dia começa: "branco" | "presentes" (presentes já entram como "fez")
    colunaFez: true,         // mostrar a caixinha "Fez o dever"
    colunaNota: true,        // mostrar o campo de complemento
    faltasPadrao: false,     // "Avisar também quem faltou" já vem marcado
    familia: structuredClone(MODELO_PADRAO.familia),
    direcao: structuredClone(MODELO_PADRAO.direcao),
    tema: "auto",            // "auto" | "claro" | "escuro"
    letra: "normal",         // "normal" | "grande" | "maior"
    avisoSeguidas: 3,        // avisar no Início depois de N aulas seguidas sem dever / faltando (0 = não avisa)
    inicioLetivo: 2,         // mês em que o ano letivo começa (bimestres e semestres contam daqui)
    periodo: "mes",          // período escolhido nas estatísticas
    lembrarBackup: 7,        // avisar se ficar N dias sem cópia (0 = nunca)
    ultimoBackup: "",
  };
}

const CHAVE = "controleClasse.v1";

// Formato dos dados:
// {
//   versao: 1,
//   professora: "Prof. Ana",                 // assinatura das mensagens
//   obs: ["Não fez a lição de casa", ...],   // observações padrão do menu
//   turmas: [{ id, nome, alunos: [{ id, nome, ativo }] }],
//   turmaAtual: id,
//   modelos: [{ id, titulo, texto }],         // mensagens prontas (Ajustes)
//   chamadas: { [turmaId]: { ["AAAA-MM-DD"]: {
//       r: { [alunoId]: { p, f, o, n } },     // presente, fez, observação, texto
//       m: { [alunoId]: { t, env } },         // texto editado da mensagem, já mandou
//       g: null | "texto editado da mensagem geral",
//       faltas: false                         // incluir quem faltou nas mensagens
//   } } }
// }

const modelosIniciais = () => MODELOS_INICIAIS.map((m) => ({ id: novoId(), ...m }));

export function vazio() {
  return { versao: 1, professora: "", obs: [...OBS_INICIAIS], aj: padroesAjustes(), turmas: [], turmaAtual: null, chamadas: {}, modelos: modelosIniciais() };
}

// Completa o que faltar (backup antigo, arquivo mexido à mão), sem perder o resto.
export function normalizar(e) {
  if (!e || typeof e !== "object" || !Array.isArray(e.turmas)) throw new Error("Esse arquivo não é um backup do Controle de Classe.");
  const n = { ...vazio(), ...e };
  if (!Array.isArray(n.obs) || !n.obs.length) n.obs = [...OBS_INICIAIS];
  for (const o of OBS_INICIAIS.slice(0, 2)) if (!n.obs.includes(o)) n.obs.unshift(o);
  n.turmas = n.turmas.map((t) => ({ id: t.id || novoId(), nome: t.nome || "Turma", alunos: (t.alunos || []).map((a) => ({ id: a.id || novoId(), nome: a.nome || "", ativo: a.ativo !== false })) }));
  if (!n.chamadas || typeof n.chamadas !== "object") n.chamadas = {};
  n.modelos = Array.isArray(e.modelos)
    ? e.modelos.filter((m) => m && typeof m === "object").map((m) => ({ id: String(m.id || novoId()), titulo: String(m.titulo ?? ""), texto: String(m.texto ?? "") }))
    : modelosIniciais();
  const p = padroesAjustes(), a = e.aj || {};
  n.aj = { ...p, ...a, familia: { ...p.familia, ...(a.familia || {}) }, direcao: { ...p.direcao, ...(a.direcao || {}) } };
  if (n.aj.inicio === "presentesFeito") n.aj.inicio = "presentes"; // opção antiga, hoje é igual
  if (!n.turmas.some((t) => t.id === n.turmaAtual)) n.turmaAtual = n.turmas[0]?.id ?? null;
  return n;
}

export function carregar() {
  try {
    const t = localStorage.getItem(CHAVE);
    return t ? normalizar(JSON.parse(t)) : null;
  } catch {
    return null;
  }
}

export function salvar(e) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(e));
    return true;
  } catch {
    return false;
  }
}

// Hoje no fuso do aparelho (toISOString daria a data de Londres depois das 21h).
export function hojeISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function novoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// A chamada de uma turma num dia (cria vazia se ainda não existe).
export function chamadaDe(e, turmaId, dia) {
  e.chamadas[turmaId] ??= {};
  return (e.chamadas[turmaId][dia] ??= { r: {}, m: {}, g: null, faltas: !!e.aj?.faltasPadrao });
}

// Sábado e domingo não têm chamada (a não ser que a professora faça mesmo assim).
export function fimDeSemana(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  const w = new Date(a, m - 1, d).getDay();
  return w === 0 || w === 6;
}
export const teveChamada = (c) => Object.values(c?.r || {}).some((r) => r.p);

// Dias anteriores com mensagens que ficaram sem mandar (a professora pode apagar as de um dia).
// Devolve [{ dia, pendentes: n }], do mais novo ao mais velho (até "janela" dias atrás).
export function diasComPendentes(e, t, menos, hoje, contar, janela = 60) {
  const dias = e.chamadas[t.id] || {};
  const limite = new Date(Date.parse(hoje + "T12:00:00") - janela * 864e5).toISOString().slice(0, 10);
  return Object.keys(dias).filter((d) => d !== menos && d <= hoje && d >= limite && !dias[d].mApagadas && teveChamada(dias[d]))
    .sort().reverse().map((d) => ({ dia: d, pendentes: contar(d) })).filter((x) => x.pendentes > 0);
}

// Dias em que a turma já teve chamada (alguém marcado presente), do mais novo ao mais velho.
export function diasComChamada(e, turmaId) {
  const dias = e.chamadas[turmaId] || {};
  return Object.keys(dias).filter((d) => Object.values(dias[d].r || {}).some((r) => r.p)).sort().reverse();
}

// Lista de alunos digitada ou colada: um por linha, ou separados por vírgula/ponto e vírgula
// (do jeito que a pessoa escrever). Tira a numeração ("1.", "2-", "3)") e o que for só número.
export function nomesDaLista(txt) {
  return String(txt || "").split(/[\r\n,;\t]+/)
    .map((s) => s.replace(/^\s*\d+\s*[.)º°-]?\s*/, "").replace(/\s+/g, " ").trim())
    .filter((s) => s && !/^\d+$/.test(s));
}

// Dias úteis sem chamada registrada (nem marcados "sem chamada"), do mais novo ao mais antigo:
// de "janela" dias atrás (ou da primeira chamada da turma, o que vier depois) até ontem.
export function diasSemChamada(e, turmaId, hoje, janela = 21) {
  const ch = e.chamadas[turmaId] || {};
  const feitos = Object.keys(ch).filter((d) => teveChamada(ch[d])).sort();
  if (!feitos.length) return [];
  const [a, m, d] = hoje.split("-").map(Number);
  const dias = [];
  for (let i = 1; i <= janela; i++) {
    const iso = hojeISO(new Date(a, m - 1, d - i));
    if (iso < feitos[0]) break;
    if (fimDeSemana(iso) || ch[iso]?.semAula || teveChamada(ch[iso])) continue;
    dias.push(iso);
  }
  return dias;
}
