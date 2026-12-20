// resumo.js — estatísticas da turma e de cada aluno, por período (mês, bimestre, semestre,
// ano letivo ou datas escolhidas). Puro (sem tela): recebe as chamadas e devolve as contas.
// Testado em testes/resumo.test.js.

import { situacao, NAO_FEZ, INCOMPLETO, dataBR } from "./textos.js";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const iso = (a, m, d) => `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const ultimoDia = (a, m) => new Date(a, m, 0).getDate();
const maiusc = (s) => s[0].toUpperCase() + s.slice(1);

export const TIPOS_PERIODO = { mes: "Mês", bimestre: "Bimestre", semestre: "Semestre", ano: "Ano", outro: "Datas" };
const TAMANHO = { mes: 1, bimestre: 2, semestre: 6, ano: 12 };

// Período que contém o dia "ref". Bimestres e semestres contam a partir do mês em que o
// ano letivo começa (inicioLetivo: 1 = janeiro, 2 = fevereiro...).
export function periodo(tipo, ref, inicioLetivo = 2, outro = {}) {
  if (tipo === "outro") {
    const de = outro.de || ref, ate = outro.ate && outro.ate >= de ? outro.ate : de;
    return { tipo, de, ate, rotulo: `${dataBR(de)} a ${dataBR(ate)}` };
  }
  const [a, m] = ref.split("-").map(Number);
  if (tipo === "mes") return { tipo, de: iso(a, m, 1), ate: iso(a, m, ultimoDia(a, m)), rotulo: `${maiusc(MESES[m - 1])} de ${a}` };
  const n = TAMANHO[tipo];
  const desloc = (m - inicioLetivo + 12) % 12;          // meses desde o começo do ano letivo
  const anoLetivo = m >= inicioLetivo ? a : a - 1;
  const bloco = Math.floor(desloc / n);
  const m0 = inicioLetivo + bloco * n;                   // pode passar de 12 (vira o ano)
  const ini = new Date(anoLetivo, m0 - 1, 1), fim = new Date(anoLetivo, m0 - 1 + n, 0);
  const de = iso(ini.getFullYear(), ini.getMonth() + 1, 1);
  const ate = iso(fim.getFullYear(), fim.getMonth() + 1, fim.getDate());
  const faixa = `${CURTO[ini.getMonth()]}–${CURTO[fim.getMonth()]}`;
  const rotulo = tipo === "ano"
    ? `Ano letivo ${anoLetivo}${inicioLetivo !== 1 ? "/" + String(anoLetivo + 1).slice(2) : ""}`
    : `${bloco + 1}º ${tipo} de ${anoLetivo} (${faixa})`;
  return { tipo, de, ate, rotulo };
}

// Anda N períodos para frente/trás a partir de "ref" (devolve um novo ref).
export function moverPeriodo(tipo, ref, n) {
  const [a, m] = ref.split("-").map(Number);
  const d = new Date(a, m - 1 + (TAMANHO[tipo] || 1) * n, 1);
  return iso(d.getFullYear(), d.getMonth() + 1, 1);
}

const diasDeAula = (chamadas, de, ate) => Object.keys(chamadas || {})
  .filter((d) => d >= de && d <= ate && Object.values(chamadas[d].r || {}).some((r) => r.p))
  .sort();

function contar(x, r, s) {
  if (s.tipo === "falta") { x.faltas++; return; }
  x.presencas++;
  if (r.f && (s.tipo === "ok" || s.outra)) x.fez++;
  if (s.tipo === "obs") {
    x.obs++;
    if (s.obs === NAO_FEZ) x.naoFez++;
    else if (s.obs === INCOMPLETO) x.incompleto++;
    else x.outras++;
  }
}
const zero = () => ({ dias: 0, presencas: 0, fez: 0, faltas: 0, obs: 0, naoFez: 0, incompleto: 0, outras: 0 });
const taxas = (x) => ({ ...x, presenca: x.dias ? x.presencas / x.dias : 0, dever: x.presencas ? x.fez / x.presencas : 0 });

// Estatísticas da turma no período (+ cada aluno, + mês a mês).
// ajusta(regs) = efetivos() da tela (quando a coluna "Fez o dever" está desligada).
export function resumoPeriodo(chamadas, alunos, de, ate, ajusta = (r) => r) {
  const dias = diasDeAula(chamadas, de, ate);
  const porAluno = new Map(alunos.map((a) => [a.id, { aluno: a, ...zero() }]));
  const porObs = new Map();
  const porMes = new Map();
  const turma = zero();
  for (const d of dias) {
    const regs = ajusta(chamadas[d].r || {});
    const mes = d.slice(0, 7);
    if (!porMes.has(mes)) porMes.set(mes, { mes, ...zero(), aulas: 0 });
    const pm = porMes.get(mes);
    pm.aulas++;
    for (const a of alunos) {
      const r = regs[a.id], s = situacao(r);
      for (const x of [porAluno.get(a.id), turma, pm]) { x.dias++; contar(x, r, s); }
      if (s.tipo === "obs") {
        const nome = s.outra ? "Outras" : s.obs;
        porObs.set(nome, (porObs.get(nome) || 0) + 1);
      }
    }
  }
  const lista = [...porAluno.values()].map(taxas);
  const peso = (x) => x.naoFez * 2 + x.incompleto * 2 + x.outras + x.faltas;
  return {
    aulas: dias.length,
    ...taxas(turma),
    observacoes: turma.obs,
    porObs: [...porObs.entries()].sort((a, b) => b[1] - a[1]),
    porMes: [...porMes.values()].map(taxas),
    atencao: lista.filter((x) => peso(x) > 0).sort((a, b) => peso(b) - peso(a) || a.aluno.nome.localeCompare(b.aluno.nome, "pt-BR")),
    alunos: lista,
  };
}

// Mantido para quem ainda chama por mês.
export function resumoMes(chamadas, alunos, mes, ajusta) {
  const [a, m] = mes.split("-").map(Number);
  const r = resumoPeriodo(chamadas, alunos, iso(a, m, 1), iso(a, m, ultimoDia(a, m)), ajusta);
  return { ...r, dias: r.aulas };
}

// Ficha de um aluno: números do período + cada dia de aula, do mais antigo ao mais novo.
export function fichaAluno(chamadas, aluno, de, ate, ajusta = (r) => r) {
  const dias = diasDeAula(chamadas, de, ate);
  const x = zero();
  const registros = dias.map((d) => {
    const r = ajusta(chamadas[d].r || {})[aluno.id];
    const s = situacao(r);
    x.dias++; contar(x, r, s);
    return { data: d, s, nota: s.tipo === "obs" && !s.outra ? s.nota : "" };
  });
  return { ...taxas(x), registros };
}

const pct = (v) => Math.round(v * 100) + "%";

// Texto para copiar (reunião, conselho de classe, coordenação).
export function textoFicha({ aluno, turma, periodo: p, ficha: f }) {
  const linhas = [
    `${aluno.nome} · ${turma}`,
    `${p.rotulo}`,
    "",
    `Aulas com chamada: ${f.dias}`,
    `Presença: ${pct(f.presenca)} (${f.faltas} falta${f.faltas === 1 ? "" : "s"})`,
    `Fez o dever: ${pct(f.dever)} das aulas em que veio`,
  ];
  if (f.naoFez) linhas.push(`Não fez a lição de casa: ${f.naoFez}×`);
  if (f.incompleto) linhas.push(`Caderno incompleto: ${f.incompleto}×`);
  if (f.outras) linhas.push(`Outras observações: ${f.outras}×`);
  const obs = f.registros.filter((r) => r.s.tipo === "obs");
  if (obs.length) {
    linhas.push("", "Registros:");
    for (const r of obs) linhas.push(`- ${dataBR(r.data).slice(0, 5)}: ${r.s.obs}${r.nota ? " (" + r.nota + ")" : ""}`);
  }
  return linhas.join("\n");
}

// Avisos do Início: quem está há N aulas seguidas sem fazer o dever (não fez ou caderno
// incompleto) e quem faltou N aulas seguidas. Conta das aulas mais recentes até "ate".
// Nas sequências de dever, as faltas no meio não quebram nem somam.
export function sequencias(chamadas, alunos, ate, minimo = 3, ajusta = (r) => r) {
  if (!minimo) return [];
  const dias = diasDeAula(chamadas, "0000-00-00", ate).reverse();
  const avisos = [];
  for (const a of alunos) {
    let dever = 0, faltas = 0, parouDever = false, parouFalta = false;
    for (const d of dias) {
      const s = situacao(ajusta(chamadas[d].r || {})[a.id]);
      if (!parouFalta) { if (s.tipo === "falta") faltas++; else parouFalta = true; }
      if (!parouDever && s.tipo !== "falta") {
        if (s.tipo === "obs" && (s.obs === NAO_FEZ || s.obs === INCOMPLETO)) dever++;
        else parouDever = true;
      }
      if (parouDever && parouFalta) break;
    }
    if (dever >= minimo) avisos.push({ aluno: a, tipo: "dever", n: dever });
    if (faltas >= minimo) avisos.push({ aluno: a, tipo: "falta", n: faltas });
  }
  return avisos.sort((x, y) => y.n - x.n || x.aluno.nome.localeCompare(y.aluno.nome, "pt-BR"));
}
