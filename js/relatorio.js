// relatorio.js — monta o relatório para baixar (um arquivo .html que abre no navegador e
// pode ser impresso ou salvo em PDF). Alcances: "turma", "aluno", "fichas" (uma folha por aluno,
// para o conselho de classe) e "geral" (todas as turmas). O período é o mesmo das estatísticas (mês, bimestre, semestre, ano ou datas).
// Puro (sem tela): recebe os dados e devolve o texto do arquivo. Testado em testes/relatorio.test.js.

import { resumoPeriodo, fichaAluno } from "./resumo.js";
import { dataBR, diaSemana, situacao, OBS_FIXAS } from "./textos.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (v) => Math.round(v * 100) + "%";
const porNome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR");
const ativos = (t) => t.alunos.filter((a) => a.ativo !== false).sort(porNome);
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const nomeMes = (m) => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;

const placar = (itens) => `<div class="placar">${itens.map(([v, r, d]) => `<div${d ? ' class="d"' : ""}><b>${v}</b><span>${r}</span></div>`).join("")}</div>`;
const tabela = (cab, linhas, cls = "") => `<div class="tab"><table class="${cls}"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`;

function secaoTurma(t, chamadas, p, ajusta, nivel = "h2") {
  const r = resumoPeriodo(chamadas, ativos(t), p.de, p.ate, ajusta);
  if (!r.aulas) return `<section><${nivel}>${esc(t.nome)}</${nivel}><p class="vazio">Nenhuma chamada neste período.</p></section>`;
  return `<section>
  <${nivel}>${esc(t.nome)}</${nivel}>
  ${placar([[r.aulas, "aulas com chamada"], [pct(r.presenca), "de presença"], [pct(r.dever), "fizeram o dever"], [r.observacoes, "observações", true]])}
  ${r.porMes.length > 1 ? `<h3>Mês a mês</h3>${tabela(["Mês", "Aulas", "Presença", "Fizeram o dever", "Observações"],
    r.porMes.map((m) => `<tr><td>${nomeMes(m.mes)}</td><td>${m.aulas}</td><td>${pct(m.presenca)}</td><td>${pct(m.dever)}</td><td>${m.obs}</td></tr>`))}` : ""}
  ${r.porObs.length ? `<h3>Observações mais comuns</h3>${tabela(["Observação", "Vezes"], r.porObs.map(([n, v]) => `<tr><td>${esc(n)}</td><td>${v}</td></tr>`))}` : ""}
  <h3>Alunos</h3>
  ${tabela(["Aluno", "Presença", "Faltas", "Fez o dever", "Não fez", "Incompleto", "Outras"],
    r.alunos.map((x) => `<tr><td>${esc(x.aluno.nome)}</td><td>${pct(x.presenca)}</td><td>${x.faltas}</td><td>${pct(x.dever)}</td><td>${x.naoFez}</td><td>${x.incompleto}</td><td>${x.outras}</td></tr>`), "alunos")}
  ${r.atencao.length ? `<h3>Precisam de atenção</h3><ol>${r.atencao.slice(0, 5).map((x) => `<li><b>${esc(x.aluno.nome)}</b>: ${[
    x.naoFez && `${x.naoFez}× não fez a lição`, x.incompleto && `${x.incompleto}× caderno incompleto`,
    x.outras && `${x.outras}× outra observação`, x.faltas && `${x.faltas} falta${x.faltas === 1 ? "" : "s"}`].filter(Boolean).join(", ")}</li>`).join("")}</ol>` : ""}
</section>`;
}

function secaoAluno(t, al, chamadas, p, ajusta) {
  const f = fichaAluno(chamadas, al, p.de, p.ate, ajusta);
  if (!f.dias) return `<section><p class="vazio">Nenhuma chamada neste período.</p></section>`;
  const sit = (x) => x.s.tipo === "falta" ? "Faltou" : x.s.tipo === "ok" ? "Fez o dever" : esc(x.s.obs);
  return `<section>
  ${placar([[pct(f.presenca), "de presença"], [pct(f.dever), "fez o dever"], [f.faltas, f.faltas === 1 ? "falta" : "faltas"], [f.obs, f.obs === 1 ? "observação" : "observações", true]])}
  <h3>Quantas vezes</h3>
  ${tabela(["", "Vezes"], [["Aulas com chamada", f.dias], ["Não fez a lição de casa", f.naoFez], ["Caderno incompleto", f.incompleto], ["Outras observações", f.outras], ["Faltas", f.faltas]]
    .map(([n, v]) => `<tr><td>${n}</td><td>${v}</td></tr>`))}
  <h3>Dia a dia</h3>
  ${tabela(["Data", "Dia", "Situação", "Complemento"], f.registros.map((x) => `<tr class="${x.s.tipo}"><td>${dataBR(x.data)}</td><td>${diaSemana(x.data)}</td><td>${sit(x)}</td><td>${esc(x.nota)}</td></tr>`), "dias")}
</section>`;
}

// Ficha de conselho de classe: uma folha por aluno, com números, observações do período e
// linhas em branco para as anotações do conselho.
function fichaConselho(t, al, chamadas, p, ajusta) {
  const f = fichaAluno(chamadas, al, p.de, p.ate, ajusta);
  const obs = f.registros.filter((x) => x.s.tipo === "obs");
  const faltas = f.registros.filter((x) => x.s.tipo === "falta");
  return `<section class="ficha">
  <h2>${esc(al.nome)}</h2>
  ${!f.dias ? `<p class="vazio">Nenhuma chamada neste período.</p>` : `
  ${placar([[pct(f.presenca), "de presença"], [pct(f.dever), "fez o dever"], [f.faltas, f.faltas === 1 ? "falta" : "faltas"], [f.obs, f.obs === 1 ? "observação" : "observações", true]])}
  <p class="linha-dados">${f.dias} aula${f.dias === 1 ? "" : "s"} com chamada · Não fez a lição de casa: ${f.naoFez} · Caderno incompleto: ${f.incompleto} · Outras: ${f.outras}</p>
  ${faltas.length ? `<p class="linha-dados"><b>Faltas:</b> ${faltas.map((x) => dataBR(x.data).slice(0, 5)).join(", ")}</p>` : ""}
  ${obs.length ? `<h3>Observações</h3><ul class="obs-lista">${obs.map((x) => `<li><b>${dataBR(x.data).slice(0, 5)}</b> ${esc(x.s.obs)}${x.nota ? ` (${esc(x.nota)})` : ""}</li>`).join("")}</ul>` : `<p class="linha-dados">Nenhuma observação no período.</p>`}`}
  <h3>Anotações do conselho</h3>
  <div class="pauta"></div>
</section>`;
}

// alcance: "turma" | "aluno" | "fichas" | "geral". Devolve { nome, html }.
export function relatorio({ E, alcance, turmaId, alunoId, p, ajusta = (r) => r, hoje }) {
  const t = E.turmas.find((x) => x.id === turmaId) || E.turmas[0];
  const ch = (tt) => E.chamadas[tt.id] || {};
  let titulo, sub = "", corpo;
  if (alcance === "aluno") {
    const al = t.alunos.find((a) => a.id === alunoId);
    if (!al) throw new Error("Escolha o aluno.");
    titulo = al.nome; sub = t.nome;
    corpo = secaoAluno(t, al, ch(t), p, ajusta);
  } else if (alcance === "fichas") {
    titulo = `Conselho de classe · ${t.nome}`; sub = `${ativos(t).length} alunos`;
    corpo = ativos(t).map((al) => fichaConselho(t, al, ch(t), p, ajusta)).join("");
  } else if (alcance === "geral") {
    titulo = "Relatório geral"; sub = `${E.turmas.length} turma${E.turmas.length === 1 ? "" : "s"}`;
    const linhas = E.turmas.map((tt) => {
      const r = resumoPeriodo(ch(tt), ativos(tt), p.de, p.ate, ajusta);
      return `<tr><td>${esc(tt.nome)}</td><td>${ativos(tt).length}</td><td>${r.aulas}</td><td>${r.aulas ? pct(r.presenca) : "–"}</td><td>${r.aulas ? pct(r.dever) : "–"}</td><td>${r.observacoes}</td></tr>`;
    });
    corpo = `<section><h2>Todas as turmas</h2>${tabela(["Turma", "Alunos", "Aulas", "Presença", "Fizeram o dever", "Observações"], linhas)}</section>`
      + E.turmas.map((tt) => secaoTurma(tt, ch(tt), p, ajusta)).join("");
  } else {
    titulo = t.nome; sub = "Relatório da turma";
    corpo = secaoTurma(t, ch(t), p, ajusta, "h2").replace(/<h2>[^<]*<\/h2>/, "");
  }
  const limpo = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  const nome = `relatorio-${alcance === "geral" ? "geral" : limpo(titulo)}-${limpo(p.rotulo)}.html`;
  const html = pagina(`${esc(titulo)} · ${esc(p.rotulo)}`, `
  <h1>${esc(titulo)}</h1>
  <p>${esc(sub)}${E.professora ? ` · ${esc(E.professora)}` : ""}</p>
  <p class="per">${esc(p.rotulo)}</p>
  <p>${dataBR(p.de)} a ${dataBR(p.ate)}</p>`, corpo, hoje);
  return { nome, html };
}

// Página do arquivo baixado (relatórios e diário): abre no navegador, imprime ou vira PDF.
function pagina(tituloAba, cabecalho, corpo, hoje) {
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${tituloAba}</title>
<style>
  * { box-sizing: border-box; }
  body { font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f1a3d; margin: 0; background: #eef2fb; }
  main { max-width: 860px; margin: 0 auto; padding: 24px 16px 40px; }
  header { background: #0d1b4c; color: #fff; border-radius: 14px; padding: 20px 22px; border-left: 8px solid #d62839; }
  header h1 { margin: 0 0 4px; font-size: 26px; }
  header p { margin: 0; opacity: .85; }
  header .per { font-size: 18px; font-weight: 700; opacity: 1; margin-top: 8px; }
  section { background: #fff; border-radius: 14px; padding: 18px 20px; margin-top: 16px; box-shadow: 0 1px 0 #d5ddf0; }
  h2 { margin: 0 0 12px; color: #0d1b4c; font-size: 20px; }
  h3 { margin: 18px 0 8px; color: #13296b; font-size: 16px; }
  .placar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .placar div { border-top: 3px solid #13296b; padding-top: 6px; }
  .placar .d { border-color: #d62839; }
  .placar b { display: block; font-size: 24px; color: #13296b; }
  .placar .d b { color: #d62839; }
  .placar span { font-size: 13px; color: #55607e; }
  .tab { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td:first-child { min-width: 7em; }
  th { text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: .03em; color: #55607e; border-bottom: 2px solid #c9d6f2; padding: 6px; }
  td { padding: 6px; border-bottom: 1px solid #e3e9f6; }
  td:not(:first-child), th:not(:first-child) { text-align: right; }
  table.dias td:nth-child(n+3), table.dias th:nth-child(n+3) { text-align: left; }
  tr.falta td { color: #55607e; }
  tr.obs td:nth-child(3) { color: #d62839; font-weight: 600; }
  ol { margin: 0; padding-left: 20px; }
  .vazio { color: #55607e; }
  .rodape { color: #55607e; font-size: 13px; text-align: center; margin-top: 18px; }
  .imprimir { display: block; margin: 16px auto 0; font: 700 16px system-ui, sans-serif; color: #fff; background: #13296b; border: 0; border-radius: 999px; padding: 12px 22px; cursor: pointer; }
  @media (max-width: 560px) { .placar { grid-template-columns: repeat(2, minmax(0, 1fr)); } table.alunos { font-size: 12px; } td, th { padding: 5px 3px; } }
  @media print {
    body { background: #fff; } main { padding: 0; } .imprimir { display: none; }
    header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    section { box-shadow: none; border: 1px solid #d5ddf0; break-inside: avoid-page; }
    tr { break-inside: avoid; }
    section.ficha { border: 0; padding: 0; } section.ficha + section.ficha { break-before: page; }
  }
  /* fichas do conselho */
  .linha-dados { margin: 10px 0 0; font-size: 14px; }
  .obs-lista { margin: 0; padding-left: 18px; font-size: 14px; columns: 2; column-gap: 24px; }
  .obs-lista li { break-inside: avoid; margin: 2px 0; }
  .pauta { height: 7.5em; background: repeating-linear-gradient(transparent 0 1.45em, #c9d6f2 1.45em calc(1.45em + 1px)); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @media (max-width: 560px) { .obs-lista { columns: 1; } }
  /* diário */
  table.diario td, table.diario th { text-align: left; }
  table.diario td.c:first-child { min-width: 0; width: 3em; }
  table.diario td.c, table.diario th.c { text-align: center; }
  table.diario tr.falta td { color: #8a93ad; }
  table.diario td.obs { color: #d62839; font-weight: 600; }
  table.grade { font-size: 12px; }
  table.grade th, table.grade td { text-align: center; padding: 4px 2px; border: 1px solid #e3e9f6; }
  table.grade td:first-child, table.grade th:first-child { text-align: left; min-width: 10em; padding-left: 6px; }
  table.grade td.F { color: #d62839; font-weight: 700; }
  table.grade td.o { background: #fdecee; }
  .assina { margin-top: 36px; display: flex; gap: 30px; flex-wrap: wrap; }
  .assina div { flex: 1 1 220px; border-top: 1px solid #0f1a3d; padding-top: 4px; font-size: 13px; color: #55607e; }
  .legenda { font-size: 13px; color: #55607e; }
  @media print { @page { margin: 12mm; } table.grade { font-size: 10px; } }
</style></head><body><main>
<header>${cabecalho}
</header>
${corpo}
<button class="imprimir" onclick="print()">Imprimir ou salvar em PDF</button>
<p class="rodape">Feito no Controle de Classe em ${dataBR(hoje)}.</p>
</main></body></html>`;
}

const limpoArq = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
const maiusc = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Quem estava na turma no dia: os ativos e quem tem registro (mesmo que tenha saído depois).
const daTurmaNoDia = (t, c) => t.alunos.filter((a) => a.ativo !== false || c?.r?.[a.id]).sort(porNome);

// Diário de UM dia: lista de chamada com presença, dever e observação de cada aluno.
export function diarioDia({ E, turmaId, dia, escola = "", ajusta = (r) => r, hoje }) {
  const t = E.turmas.find((x) => x.id === turmaId) || E.turmas[0];
  const c = E.chamadas[t.id]?.[dia] || { r: {} };
  const regs = ajusta(c.r || {});
  const alunos = daTurmaNoDia(t, c);
  let pres = 0, fez = 0, obs = 0;
  const linhas = alunos.map((a, i) => {
    const s = situacao(regs[a.id]);
    const r = regs[a.id] || {};
    if (s.tipo !== "falta") pres++;
    if (s.tipo !== "falta" && r.f && !OBS_FIXAS.includes(r.o)) fez++;
    if (s.tipo === "obs") obs++;
    const dever = s.tipo === "falta" ? "–" : r.f && !OBS_FIXAS.includes(r.o) ? "Fez" : "Não fez";
    const texto = s.tipo === "obs" ? `${esc(s.obs)}${s.nota ? ` (${esc(s.nota)})` : ""}` : "";
    return `<tr class="${s.tipo === "falta" ? "falta" : ""}"><td class="c">${i + 1}</td><td>${esc(a.nome)}</td><td class="c">${s.tipo === "falta" ? "F" : "P"}</td><td class="c">${dever}</td><td class="obs">${texto}</td></tr>`;
  });
  const corpo = `<section>
  ${placar([[`${pres}/${alunos.length}`, "presentes"], [alunos.length - pres, "faltas"], [fez, "fizeram o dever"], [obs, "observações", true]])}
  <h3>Chamada</h3>
  ${tabela(["Nº", "Aluno", "Presença", "Dever", "Observação"], linhas, "diario")}
  <p class="legenda">P = presente · F = faltou</p>
  <div class="assina"><div>Assinatura da professora</div><div>Visto da coordenação</div></div>
</section>`;
  const cab = `
  <h1>Diário de classe</h1>
  <p>${[escola, t.nome, E.professora].filter(Boolean).map(esc).join(" · ")}</p>
  <p class="per">${maiusc(diaSemana(dia))}, ${dataBR(dia)}</p>`;
  return { nome: `diario-${limpoArq(t.nome)}-${dia}.html`, html: pagina(`Diário ${esc(t.nome)} · ${dataBR(dia)}`, cab, corpo, hoje) };
}

// Diário do MÊS: a grade do diário de papel (aluno × dia), P/F, com as observações embaixo.
export function diarioMes({ E, turmaId, mes, escola = "", ajusta = (r) => r, hoje }) {
  const t = E.turmas.find((x) => x.id === turmaId) || E.turmas[0];
  const ch = E.chamadas[t.id] || {};
  const dias = Object.keys(ch).filter((d) => d.startsWith(mes) && Object.values(ch[d].r || {}).some((r) => r.p)).sort();
  const alunos = t.alunos.filter((a) => a.ativo !== false || dias.some((d) => ch[d].r?.[a.id])).sort(porNome);
  const obsLista = [];
  const linhas = alunos.map((a, i) => {
    let faltas = 0;
    const cels = dias.map((d) => {
      const s = situacao(ajusta(ch[d].r || {})[a.id]);
      if (s.tipo === "falta") { faltas++; return `<td class="F">F</td>`; }
      if (s.tipo === "obs") { obsLista.push({ d, a, s }); return `<td class="o">P*</td>`; }
      return `<td>P</td>`;
    }).join("");
    return `<tr><td>${i + 1}. ${esc(a.nome)}</td>${cels}<td><b>${faltas}</b></td></tr>`;
  });
  const [ano, m] = mes.split("-");
  const NOMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const corpo = dias.length ? `<section>
  <h3>Frequência</h3>
  ${tabela(["Aluno", ...dias.map((d) => d.slice(8)), "Faltas"], linhas, "grade")}
  <p class="legenda">P = presente · F = faltou · P* = presente com observação (lista abaixo)</p>
  ${obsLista.length ? `<h3>Observações</h3>${tabela(["Dia", "Aluno", "Observação"], obsLista.map(({ d, a, s }) => `<tr><td>${dataBR(d).slice(0, 5)}</td><td>${esc(a.nome)}</td><td class="obs">${esc(s.obs)}${s.nota ? ` (${esc(s.nota)})` : ""}</td></tr>`), "diario")}` : ""}
  <div class="assina"><div>Assinatura da professora</div><div>Visto da coordenação</div></div>
</section>` : `<section><p class="vazio">Nenhuma chamada neste mês.</p></section>`;
  const cab = `
  <h1>Diário de classe</h1>
  <p>${[escola, t.nome, E.professora].filter(Boolean).map(esc).join(" · ")}</p>
  <p class="per">${NOMES[Number(m) - 1]} de ${ano}</p>
  <p>${dias.length} aula${dias.length === 1 ? "" : "s"} com chamada</p>`;
  return { nome: `diario-${limpoArq(t.nome)}-${mes}.html`, html: pagina(`Diário ${esc(t.nome)} · ${NOMES[Number(m) - 1]}/${ano}`, cab, corpo, hoje) };
}
