// telas.js — devolve o HTML de cada tela (só desenha; quem reage aos toques é o app.js).
// Todo texto digitado (nomes, observações) passa pelo esc() antes de virar HTML,
// assim um nome com "<" não quebra a página.

import { chamadaDe, diasComChamada, fimDeSemana, teveChamada, diasComPendentes, diasSemChamada } from "./dados.js";
import { situacao, MODELO_PADRAO, OUTRA, OBS_FIXAS, dataBR, diaSemana, resumo, paraMandar, mensagemAluno, mensagemGeral, mensagemPronta, SEM_NOME } from "./textos.js";
import { icone } from "./icones.js";
import { resumoPeriodo, fichaAluno, sequencias, TIPOS_PERIODO } from "./resumo.js";

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Sempre em ordem alfabética (ignora acento e maiúscula: "Ágata" fica junto de "Ana").
const porNome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
// Sem a coluna "Fez o dever" (Ajustes), quem está presente conta como "fez",
// a não ser que tenha "Não fez" ou "Caderno incompleto".
export function efetivos(E, regs) {
  if (E.aj.colunaFez) return regs;
  const r = {};
  for (const [id, x] of Object.entries(regs)) r[id] = { ...x, f: !OBS_FIXAS.includes(x.o) };
  return r;
}
const diasDesde = (de, ate) => { const [a, b] = [de, ate].map((x) => { const [y, m, d] = x.split("-").map(Number); return Date.UTC(y, m - 1, d); }); return Math.round((b - a) / 864e5); };

function avisoCopia(E, hoje) {
  // só depois da primeira chamada (no primeiro minuto não tem o que perder)
  const temAlgo = E.turmas.some((t) => Object.values(E.chamadas[t.id] || {}).some((c) => teveChamada(c)));
  const n = Number(E.aj.lembrarBackup);
  if (!temAlgo || !n || (E.aj.ultimoBackup && diasDesde(E.aj.ultimoBackup, hoje) < n)) return "";
  return `<section class="folha aviso-copia"><p><b>Cópia de segurança.</b> ${E.aj.ultimoBackup ? `Última: ${dataBR(E.aj.ultimoBackup)}.` : "Nenhuma cópia feita."} Os dados ficam salvos apenas neste aparelho.</p>
    <button class="botao" data-acao="baixar">${icone("baixar")} Salvar cópia agora</button></section>`;
}

const ativos = (t) => t.alunos.filter((a) => a.ativo !== false).sort(porNome);

// ---------- Primeiro acesso ----------
export function telaConfig(E) {
  return `
  <section class="folha intro">
    <h1>Nova turma</h1>
    <p>Tudo pode ser alterado depois, na aba Turma.</p>
    <label for="cfgProfessora">Como você assina as mensagens</label>
    <input id="cfgProfessora" autocomplete="off" placeholder="Ex.: Professora Ana" value="${esc(E.professora)}">
    <label for="cfgTurma">Nome da turma</label>
    <input id="cfgTurma" autocomplete="off" placeholder="Ex.: 4º ano A">
    <label for="cfgAlunos">Nomes dos alunos</label>
    <textarea id="cfgAlunos" rows="8" placeholder="Ana Clara Souza&#10;Bernardo Lima&#10;Davi Oliveira"></textarea>
    <p class="dica" id="cfgContagem" aria-live="polite">Um nome por linha ou separados por vírgula. Também é possível colar a lista da planilha ou do diário.</p>
    <button class="botao grande" data-acao="comecar">Pronto, começar</button>
    <p class="dica centro">Já usou em outro aparelho?
      <label class="link" for="arquivoBackup">Restaurar cópia de segurança</label></p>
  </section>`;
}

// ---------- Chamada ----------
function opcoesObs(E, o) {
  const lista = [...E.obs];
  if (o && o !== OUTRA && !lista.includes(o)) lista.push(o); // observação antiga que saiu do menu
  return `<option value="">Sem observação</option>` +
    lista.map((x) => `<option value="${esc(x)}"${x === o ? " selected" : ""}>${esc(x)}</option>`).join("") +
    `<option value="${OUTRA}"${o === OUTRA ? " selected" : ""}>Outra (escrever)</option>`;
}

// Calendário do mês: dias com chamada marcados; toque para abrir o dia.
// op: acao/acaoMes (botões), marca(iso) => classe extra (ex.: situação do aluno filtrado), dica, classe.
const MESES_NOME = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
function calendario(E, t, dia, hoje, mes, op = {}) {
  const { acao = "irDia", acaoMes = "calMes", marca = () => "", dica = null, classe = "" } = op;
  const [a, m] = mes.split("-").map(Number);
  const feitos = new Set(diasComChamada(E, t.id));
  const primeiro = new Date(a, m - 1, 1).getDay();
  const total = new Date(a, m, 0).getDate();
  const casas = [];
  for (let i = 0; i < primeiro; i++) casas.push(`<span></span>`);
  for (let d = 1; d <= total; d++) {
    const iso = `${mes}-${String(d).padStart(2, "0")}`;
    const sem = E.chamadas[t.id]?.[iso]?.semAula;
    const cls = [feitos.has(iso) && "feito", !feitos.has(iso) && (sem || fimDeSemana(iso)) && "sem-aula", iso === dia && "atual", iso === hoje && "hoje", feitos.has(iso) && marca(iso)].filter(Boolean).join(" ");
    casas.push(iso > hoje ? `<span class="futuro">${d}</span>`
      : `<button class="${cls}" data-acao="${acao}" data-dia="${iso}" aria-label="${dataBR(iso)}${feitos.has(iso) ? `, ${marca(iso) === "al-falta" ? "faltou" : marca(iso) === "al-obs" ? "com observação" : "com chamada"}` : ""}"${iso === dia ? ' aria-current="date"' : ""}>${d}</button>`);
  }
  const noMes = [...feitos].filter((d) => d.startsWith(mes)).length;
  return `
    <div class="calendario${classe ? ` ${classe}` : ""}">
      <div class="cal-topo">
        <button class="icone-cal" data-acao="${acaoMes}" data-n="-1" aria-label="Mês anterior">${icone("esq")}</button>
        <strong>${MESES_NOME[m - 1]} de ${a}</strong>
        <button class="icone-cal" data-acao="${acaoMes}" data-n="1" aria-label="Próximo mês"${mes >= hoje.slice(0, 7) ? " disabled" : ""}>${icone("dir")}</button>
      </div>
      <div class="cal-grade">${["D", "S", "T", "Q", "Q", "S", "S"].map((x) => `<span class="cal-sem">${x}</span>`).join("")}${casas.join("")}</div>
      <p class="dica">${dica ?? `${noMes} chamada${noMes === 1 ? "" : "s"} neste mês. Azul: dia com chamada. Apagado: fim de semana ou dia sem chamada. Toque em um dia para abrir.`}</p>
    </div>`;
}

export const semAcento = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Chamada ainda não feita: copiar as presenças (e, se quiser, as observações) de outro dia.
function blocoCopiar(E, t, dia) {
  const outros = diasComChamada(E, t.id).filter((d) => d !== dia).slice(0, 40);
  if (!outros.length) return "";
  const antes = outros.find((d) => d < dia) || outros[0];
  const total = ativos(t).length;
  const pres = (d) => t.alunos.filter((a) => a.ativo !== false && E.chamadas[t.id][d].r[a.id]?.p).length;
  return `<details class="copiar-ch"><summary>${icone("copiar")} Copiar a chamada de outro dia</summary>
    <label for="copiaDe">Copiar de</label>
    <select id="copiaDe">${outros.map((d) => `<option value="${d}"${d === antes ? " selected" : ""}>${maiuscula(diaSemana(d)).slice(0, 3)}, ${dataBR(d).slice(0, 5)} · ${pres(d)} de ${total} presentes</option>`).join("")}</select>
    <label class="ck linha-ck" for="copiaObs"><input type="checkbox" id="copiaObs"><span>Incluir observações</span></label>
    <button class="botao claro" data-acao="copiarChamada">${icone("copiar")} Copiar para ${dataBR(dia).slice(0, 5)}</button>
    <p class="dica">Copia quem estava presente. Depois, ajuste o que for diferente.</p>
  </details>`;
}

export function telaChamada(E, t, dia, hoje, cal = null, busca = "", fdsOk = false) {
  const c = chamadaDe(E, t.id, dia);
  const lista = ativos(t);
  const anteriores = diasComChamada(E, t.id).filter((d) => d !== dia).slice(0, 5);
  const topo = `
    <div class="dia">
      <label for="data" class="oculto">Dia da chamada</label>
      <input type="date" id="data" value="${dia}" max="${hoje}">
      <span class="semana">${diaSemana(dia)}</span>
    </div>
    ${anteriores.length ? `<div class="anteriores"><span>Chamadas anteriores:</span>${anteriores.map((d) => `<button class="chip" data-acao="irDia" data-dia="${d}">${dataBR(d).slice(0, 5)}</button>`).join("")}</div>` : ""}
    <div class="linha-chips">${dia !== hoje ? `<button class="chip" data-acao="irDia" data-dia="${hoje}">Voltar para hoje</button>` : ""}<button class="chip bt-cal" data-acao="calAbrir" aria-expanded="${cal ? "true" : "false"}">${icone("calendario")} ${cal ? "Fechar calendário" : "Calendário"}</button>
    <a class="chip" href="#historico">${icone("historico")} Histórico</a></div>
    ${cal ? calendario(E, t, dia, hoje, cal) : ""}`;

  if (!lista.length) return `<section class="folha">${topo}<div class="vazio"><h2>A turma ${esc(t.nome)} ainda não tem alunos</h2><a class="botao" href="#turma">Adicionar alunos</a></div></section>`;
  // Dia sem chamada: marcado pela professora, ou fim de semana (dá para fazer mesmo assim).
  const ehHoje = dia === hoje;
  if (!teveChamada(c) && c.semAula) return `<section class="folha">${topo}<div class="sem-chamada">
    <h2>${ehHoje ? "Hoje não teve chamada" : "Neste dia não teve chamada"}</h2>
    <p class="dica">Este dia não entra nas estatísticas nem nas mensagens.</p>
    <button class="botao claro" data-acao="desfazerSemChamada">${icone("refazer")} Desfazer (teve chamada)</button></div></section>`;
  if (!teveChamada(c) && fimDeSemana(dia) && !fdsOk) return `<section class="folha">${topo}<div class="sem-chamada">
    <h2>${maiuscula(diaSemana(dia))}: sem chamada</h2>
    <p class="dica">Fins de semana não têm chamada.</p>
    <button class="botao claro" data-acao="fdsMesmoAssim">Fazer chamada mesmo assim</button></div></section>`;

  const regs = efetivos(E, c.r);
  const rs = resumo(lista, regs);
  const linhas = lista.map((a, i) => {
    const r = c.r[a.id] || {};
    const re = regs[a.id] || {};
    const fora = !r.p;
    return `
    <div class="linha${fora ? " ausente" : ""}${busca && !semAcento(a.nome).includes(semAcento(busca)) ? " escondida" : ""}${r.o || (re.p && !re.f) ? " marcada" : ""}" data-id="${a.id}">
      <span class="num">${i + 1}</span>
      <span class="nome">${esc(a.nome)}</span>
      <label class="ck" for="p-${a.id}"><input type="checkbox" id="p-${a.id}" data-campo="p"${r.p ? " checked" : ""}><span>Presente</span></label>
      ${E.aj.colunaFez ? `<label class="ck" for="f-${a.id}"><input type="checkbox" id="f-${a.id}" data-campo="nf"${r.p && !r.f ? " checked" : ""}${fora ? " disabled" : ""}><span>Não fez o dever</span></label>` : ""}
      <select id="o-${a.id}" data-campo="o" aria-label="Observação de ${esc(a.nome)}"${fora ? " disabled" : ""}>${opcoesObs(E, r.o || "")}</select>
      ${E.aj.colunaNota || r.o === OUTRA ? `<input id="n-${a.id}" data-campo="n" autocomplete="off" aria-label="Texto da observação de ${esc(a.nome)}"
        placeholder="${r.o === OUTRA ? "Escreva a observação" : "Complemento (opcional)"}" value="${esc(r.n || "")}"${fora ? " disabled" : ""}>` : ""}
    </div>`;
  }).join("");

  return `
  
  <section class="folha">
    ${topo}
    <div class="placar">
      <div><b>${rs.presentes}</b><span>de ${rs.total} presentes</span></div>
      <div><b>${rs.fizeram}</b><span>fizeram o dever</span></div>
      <div class="destaque"><b>${rs.comObs}</b><span>com observação</span></div>
    </div>
    <div class="atalhos">
      <button class="chip" data-acao="todosPresentes">${icone("check")} Todos presentes</button>
      ${teveChamada(c) && !soAutomatica(c) ? "" : `<button class="chip" data-acao="semChamada">Não teve chamada</button>`}
    </div>
    ${teveChamada(c) && !soAutomatica(c) ? "" : blocoCopiar(E, t, dia)}
    ${rs.presentes ? "" : `<p class="dica">Marque <b>Presente</b> nos alunos que vieram. O campo de observação aparece abaixo do nome.</p>`}
    ${lista.length >= 6 ? `<div class="busca">
      <label for="busca" class="oculto">Procurar aluno</label>
      <input id="busca" type="search" placeholder="Procurar aluno pelo nome" autocomplete="off" value="${esc(busca)}">
      <p class="dica sem-resultado"${lista.some((a) => !busca || semAcento(a.nome).includes(semAcento(busca))) ? " hidden" : ""}>Nenhum aluno com esse nome.</p>
    </div>` : ""}
    <div id="lista" class="lista">${linhas}</div>
  </section>
  <div class="rodape"><button class="botao grande" data-acao="fechar">Fechar chamada e montar mensagens</button></div>`;
}

// ---------- Histórico de chamadas ----------
// Todos os dias com chamada (e os marcados "sem chamada"), do mais novo ao mais antigo, por mês.
// Filtros (f): dia (abre só aquele dia), aluno (só os dias dele), obs (uma observação, ou "__falta"),
// obsPer ("mes" do calendário ou "tudo"), mes (do calendário), tipo (faltas/observações do aluno).
export function telaHistorico(E, t, abertosHist = new Set(), mesesMostrar = 2, f = {}) {
  const hoje = f.hoje;
  const dias = E.chamadas[t.id] || {};
  const lista = Object.keys(dias).filter((d) => teveChamada(dias[d]) || dias[d].semAula).sort().reverse();
  const meses = [...new Set(lista.map((d) => d.slice(0, 7)))];
  const visiveis = meses.slice(0, mesesMostrar);
  const MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const nomeMes = (m) => { const [a, n] = m.split("-").map(Number); return `${MES[n - 1]} de ${a}`; };
  const alunoF = f.aluno ? t.alunos.find((a) => a.id === f.aluno) : null;
  // situação do aluno filtrado num dia (null se ele não estava na turma nesse dia)
  const sitDe = (d) => (alunoF && teveChamada(dias[d]) && dias[d].r?.[alunoF.id] ? situacao(efetivos(E, dias[d].r)[alunoF.id]) : null);
  const obsF = f.obs || "";
  const rotObs = obsF === "__falta" ? "Faltas" : obsF;
  const casa = (s) => !obsF || (obsF === "__falta" ? s.tipo === "falta" : s.tipo === "obs" && s.obs === obsF);
  // quem "casa" com a observação filtrada num dia (só alunos que estavam na turma nesse dia)
  const quemCasa = (d) => {
    if (!teveChamada(dias[d])) return [];
    const regs = efetivos(E, dias[d].r);
    return t.alunos.filter((a) => dias[d].r[a.id] && casa(situacao(regs[a.id]))).map((a) => ({ a, s: situacao(regs[a.id]) }));
  };
  const umDia = (d) => {
    const c = dias[d];
    if (!teveChamada(c)) return `<li class="hist-dia sem"><span><b>${maiuscula(diaSemana(d))}, ${dataBR(d).slice(0, 5)}</b> <span class="dica">Sem chamada</span></span>
      <button class="chip" data-acao="excluirChamada" data-dia="${d}" aria-label="Remover este dia do histórico">${icone("lixo")}</button></li>`;
    const regs = efetivos(E, c.r);
    // quem estava na turma naquele dia: os ativos e quem tem registro (mesmo que tenha saído depois)
    const alunos = t.alunos.filter((a) => a.ativo !== false || c.r[a.id]).sort(porNome);
    const rs = resumo(alunos, regs);
    const faltas = alunos.filter((a) => situacao(regs[a.id]).tipo === "falta");
    const obs = alunos.map((a) => ({ a, s: situacao(regs[a.id]) })).filter((x) => x.s.tipo === "obs");
    const envios = c.mApagadas ? [] : paraMandar(alunos, regs, c.faltas);
    const mandadas = envios.filter((x) => c.m?.[x.aluno.id]?.env).length;
    return `<li><details class="hist-dia" data-hist="${d}"${abertosHist.has(d) || d === f.dia ? " open" : ""}>
      <summary><span><b>${maiuscula(diaSemana(d))}, ${dataBR(d).slice(0, 5)}</b>
        <span class="dica">${rs.presentes} de ${rs.total} presentes${obs.length ? ` · ${obs.length} observaç${obs.length === 1 ? "ão" : "ões"}` : ""}</span></span></summary>
      <div class="hist-corpo">
        <p class="dica">${faltas.length ? `${faltas.length} falta${faltas.length === 1 ? "" : "s"}` : "Nenhuma falta"} · ${obs.length ? `${obs.length} com observação` : "nenhuma observação"}</p>
        <ol class="hist-alunos">${alunos.map((a) => { const s = situacao(regs[a.id]); return `<li class="${s.tipo}${alunoF && a.id === alunoF.id ? " al-destaque" : ""}">
          <a href="#aluno-${a.id}">${esc(a.nome)}</a>
          <span class="hist-sit">${s.tipo === "falta" ? "Faltou" : s.tipo === "obs" ? `${esc(s.obs)}${s.nota ? ` (${esc(s.nota)})` : ""}` : "Presente"}</span></li>`; }).join("")}</ol>
        <p class="dica">${c.mApagadas ? "Mensagens deste dia apagadas." : envios.length ? `Mensagens: ${mandadas} de ${envios.length} enviadas.` : "Sem mensagens para enviar."}</p>
        <div class="acoes"><button class="botao" data-acao="baixarDiarioDia" data-dia="${d}">${icone("baixar")} Baixar o diário do dia</button>
          <button class="botao claro" data-acao="abrirChamada" data-dia="${d}">${icone("editar")} Abrir esta chamada</button>
          ${envios.length > mandadas ? `<button class="botao claro" data-acao="abrirMensagens" data-dia="${d}">${icone("copiar")} Ver as mensagens</button>` : ""}
          <button class="botao claro perigo-texto" data-acao="excluirChamada" data-dia="${d}">${icone("lixo")} Excluir esta chamada</button></div>
      </div></details></li>`;
  };

  // ----- filtros: aluno + calendário -----
  const alunosSel = t.alunos.filter((a) => a.ativo !== false || lista.some((d) => dias[d].r?.[a.id])).sort(porNome);
  const marca = (iso) => {
    if (!alunoF) return obsF && quemCasa(iso).length ? (obsF === "__falta" ? "al-falta" : "al-obs") : "";
    const s = sitDe(iso);
    return !s || !casa(s) ? "" : s.tipo === "falta" ? "al-falta" : s.tipo === "obs" ? "al-obs" : "";
  };
  const obsOpc = [["__falta", "Faltas"], ...E.obs.map((o) => [o, o])];
  const mesCal = f.mes || (f.dia || hoje).slice(0, 7);
  const filtros = lista.length ? `<div class="hist-filtros">
      <label for="histAluno">Aluno</label>
      <select id="histAluno"><option value="">Todos os alunos</option>${alunosSel.map((a) => `<option value="${a.id}"${a.id === f.aluno ? " selected" : ""}>${esc(a.nome)}${a.ativo === false ? " (saiu da turma)" : ""}</option>`).join("")}</select>
      <label for="histObs">Observação</label>
      <select id="histObs"><option value="">Todas</option>${obsOpc.map(([v, r]) => `<option value="${esc(v)}"${v === obsF ? " selected" : ""}>${esc(r)}</option>`).join("")}</select>
      ${calendario(E, t, f.dia || "", hoje, mesCal, { acao: "histDia", acaoMes: "histCalMes", marca, classe: "hist-cal",
        dica: alunoF ? `Vermelho: faltou. Ponto: ${obsF && obsF !== "__falta" ? esc(obsF.toLowerCase()) : "observação"}. Toque em um dia para ver a chamada.`
          : obsF ? `Marcados: dias com ${esc(rotObs.toLowerCase())}. Toque em um dia para ver a chamada.` : "Azul: dia com chamada. Toque em um dia para ver a chamada." })}
    </div>` : "";

  // ----- resultado -----
  let corpo;
  if (!lista.length) corpo = `<p class="vazio">Nenhuma chamada registrada.</p>`;
  else if (f.dia) {
    const c = dias[f.dia];
    const tem = c && (teveChamada(c) || c.semAula);
    corpo = `<div class="hist-mes"><h2>${maiuscula(diaSemana(f.dia))}, ${dataBR(f.dia)}</h2><button class="chip" data-acao="histLimparDia">${alunoF ? `Todos os dias de ${esc(alunoF.nome.split(" ")[0])}` : "Todos os dias"}</button></div>
      ${tem ? `<ul class="hist-lista">${umDia(f.dia)}</ul>` : `<div class="hist-nada"><p class="dica">Nenhuma chamada registrada neste dia.</p>
        ${f.dia <= hoje && !fimDeSemana(f.dia) ? `<button class="botao claro" data-acao="abrirChamada" data-dia="${f.dia}">${icone("editar")} Fazer a chamada deste dia</button>` : ""}</div>`}`;
  } else if (alunoF) {
    const regs = lista.map((d) => ({ d, s: sitDe(d) })).filter((x) => x.s);
    const nF = regs.filter((x) => x.s.tipo === "falta").length;
    const nO = regs.filter((x) => x.s.tipo === "obs").length;
    const tipo = f.tipo || "marcas";
    const vis = regs.filter((x) => (obsF ? casa(x.s) : tipo === "todos" || (tipo === "marcas" ? x.s.tipo !== "ok" : x.s.tipo === tipo)));
    const OPC = [["marcas", "Faltas e observações"], ["falta", `Faltas (${nF})`], ["obs", `Observações (${nO})`], ["todos", "Todos os dias"]];
    const porMes = [...new Set(vis.map((x) => x.d.slice(0, 7)))];
    corpo = `<div class="hist-mes"><h2>${esc(alunoF.nome)}</h2><a class="chip" href="#aluno-${alunoF.id}">Ficha completa</a></div>
      <p class="dica">${regs.length} chamada${regs.length === 1 ? "" : "s"} · ${nF} falta${nF === 1 ? "" : "s"} · ${nO} observaç${nO === 1 ? "ão" : "ões"}</p>
      ${obsF ? `<p class="dica">Mostrando: <b>${esc(rotObs)}</b> (${vis.length}). <button class="link" data-acao="histObsLimpar">Mostrar tudo</button></p>`
        : `<div class="linha-chips hist-tipos" role="group" aria-label="Mostrar">${OPC.map(([k, r]) => `<button class="chip" data-acao="histTipo" data-tipo="${k}" aria-pressed="${k === tipo}">${r}</button>`).join("")}</div>`}
      ${vis.length ? porMes.map((m) => `<h3 class="hist-al-mes">${nomeMes(m)}</h3><ul class="hist-al">${vis.filter((x) => x.d.startsWith(m)).map(({ d, s }) => `<li class="${s.tipo}"><button data-acao="histDia" data-dia="${d}">
          <b>${maiuscula(diaSemana(d)).slice(0, 3)}, ${dataBR(d).slice(0, 5)}</b>
          <span>${s.tipo === "falta" ? "Faltou" : s.tipo === "obs" ? `${esc(s.obs)}${s.nota ? ` (${esc(s.nota)})` : ""}` : "Presente"}</span></button></li>`).join("")}</ul>`).join("")
        : `<p class="vazio">${obsF ? `Nenhum registro de "${esc(rotObs)}".` : tipo === "falta" ? "Nenhuma falta." : tipo === "obs" ? "Nenhuma observação." : tipo === "marcas" ? "Nenhuma falta ou observação." : "Nenhuma chamada."}</p>`}`;
  } else if (obsF) {
    const tudo = f.obsPer === "tudo";
    const noPer = lista.filter((d) => tudo || d.startsWith(mesCal));
    const porAluno = new Map();
    for (const d of noPer) for (const { a, s } of quemCasa(d)) {
      if (!porAluno.has(a.id)) porAluno.set(a.id, { a, dias: [] });
      porAluno.get(a.id).dias.push({ d, s });
    }
    const ranking = [...porAluno.values()].sort((x, y) => y.dias.length - x.dias.length || porNome(x.a, y.a));
    const total = ranking.reduce((n, x) => n + x.dias.length, 0);
    corpo = `<div class="hist-mes"><h2>${esc(rotObs)}</h2></div>
      <div class="linha-chips hist-tipos" role="group" aria-label="Período">
        <button class="chip" data-acao="histObsPer" data-per="mes" aria-pressed="${!tudo}">${nomeMes(mesCal)}</button>
        <button class="chip" data-acao="histObsPer" data-per="tudo" aria-pressed="${tudo}">Todo o histórico</button></div>
      <p class="dica">${total ? `${total} registro${total === 1 ? "" : "s"} · ${ranking.length} aluno${ranking.length === 1 ? "" : "s"}. Toque no nome para ver os dias.` : ""}</p>
      ${ranking.length ? `<ul class="hist-al">${ranking.map(({ a, dias: ds }) => `<li class="${obsF === "__falta" ? "falta" : "obs"}"><button data-acao="histVerAluno" data-id="${a.id}">
          <b>${esc(a.nome)}</b><span>${ds.length}× · ${ds.slice(0, 6).map((x) => dataBR(x.d).slice(0, 5)).join(", ")}${ds.length > 6 ? "…" : ""}</span></button></li>`).join("")}</ul>`
        : `<p class="vazio">Nenhum registro de "${esc(rotObs)}" ${tudo ? "no histórico" : `em ${nomeMes(mesCal).toLowerCase()}`}.</p>`}`;
  } else {
    corpo = visiveis.map((m) => {
      const doMes = lista.filter((d) => d.startsWith(m));
      const comCh = doMes.filter((d) => teveChamada(dias[d])).length;
      return `<div class="hist-mes"><h2>${nomeMes(m)} <small class="dica">${comCh} chamada${comCh === 1 ? "" : "s"}</small></h2>
        ${comCh ? `<button class="chip" data-acao="baixarDiarioMes" data-mes="${m}">${icone("baixar")} Diário do mês</button>` : ""}</div>
        <ul class="hist-lista">${doMes.map(umDia).join("")}</ul>`;
    }).join("") + (meses.length > visiveis.length ? `<div class="acoes"><button class="botao claro" data-acao="histMais">Ver meses anteriores (${meses.length - visiveis.length})</button></div>` : "");
  }
  return `
  <section class="folha historico">
    <div class="topo-hist"><a class="chip" href="#chamada">${icone("esq")} Chamada</a></div>
    <h1>Histórico de chamadas</h1>
    <p class="dica">Turma ${esc(t.nome)}. Filtre por aluno ou observação, ou toque em um dia do calendário.</p>
    ${filtros}
    <div class="hist-resultado">${corpo}</div>
  </section>`;
}

// ---------- Mensagens ----------
// Mensagens de um dia: o que falta mandar (para o aviso de dias anteriores).
export function pendentesDoDia(E, t, d) {
  const c = E.chamadas[t.id]?.[d];
  if (!c) return 0;
  return paraMandar(ativos(t), efetivos(E, c.r), c.faltas).filter((x) => !c.m?.[x.aluno.id]?.env).length;
}

// Chamada que o app preencheu sozinho (todos presentes) e ninguém mexeu ainda.
export const soAutomatica = (c) => !!c?.iniciada && Object.values(c.r || {}).every((r) => r.p && r.f && !r.o && !r.n);

// Cartão de uma mensagem para a família. "outro" = de um dia anterior (ids com a data).
function cartaoMsg(E, d, hoje, c, { aluno, s }, outro = false) {
  const m = c.m[aluno.id] || {};
  const texto = m.t ?? mensagemAluno({ nome: aluno.nome, data: d, hoje, s, assinatura: E.professora, modelo: E.aj.familia });
  const rotulo = s.tipo === "falta" ? "Faltou" : s.obs;
  const k = outro ? `${d}-${aluno.id}` : aluno.id;
  return `
    <article class="msg${m.env ? " enviada" : ""}" data-id="${aluno.id}"${outro ? ` data-dia="${d}"` : ""}>
      <header><h3>${esc(aluno.nome)}</h3><span class="etiqueta${s.tipo === "falta" ? " falta" : ""}">${esc(rotulo)}</span></header>
      <label for="msg-${k}" class="oculto">Mensagem para a família de ${esc(aluno.nome)}</label>
      <textarea id="msg-${k}" data-msg="${aluno.id}" rows="7">${esc(texto)}</textarea>
      <div class="acoes">
        <button class="botao" data-acao="copiar" data-alvo="msg-${k}">${icone("copiar")} Copiar</button>
        <button class="botao claro so-compartilhar" data-acao="compartilhar" data-alvo="msg-${k}">${icone("compartilhar")} Enviar</button>
        ${m.t != null ? `<button class="botao claro" data-acao="refazer" data-id="${aluno.id}">${icone("refazer")} Refazer texto</button>` : ""}
        <label class="ck fim" for="env-${k}"><input type="checkbox" id="env-${k}" data-env="${aluno.id}"${m.env ? " checked" : ""}><span>Enviada</span></label>
      </div>
    </article>`;
}

// Dias anteriores com mensagens sem mandar: cada dia abre e fecha, com a opção de apagar.
function blocoPendentes(E, t, dia, hoje, abertosDias) {
  const dias = diasComPendentes(E, t, dia, hoje, (d) => pendentesDoDia(E, t, d));
  if (!dias.length) return "";
  const lista = ativos(t);
  return `
  <section class="folha pendentes">
    <h2>Não enviadas</h2>
    <p class="dica">Mensagens de dias anteriores ainda não marcadas como enviadas. Abra o dia para enviar ou apague as que não serão mais enviadas.</p>
    ${dias.length > 1 ? `<button class="chip perigo" data-acao="apagarMsgsTodas" data-dias="${dias.map((x) => x.dia).join(",")}">${icone("lixo")} Apagar todas (${dias.reduce((n, x) => n + x.pendentes, 0)})</button>` : ""}
    ${dias.map(({ dia: d, pendentes }) => {
      const c = E.chamadas[t.id][d];
      const envios = paraMandar(lista, efetivos(E, c.r), c.faltas).filter((x) => !c.m?.[x.aluno.id]?.env);
      return `<details class="dia-pend" data-dpend="${d}"${abertosDias.has(d) ? " open" : ""}>
        <summary><span><b>${maiuscula(diaSemana(d))}, ${dataBR(d).slice(0, 5)}</b> <span class="dica">${pendentes} não enviada${pendentes === 1 ? "" : "s"}</span></span></summary>
        <div class="msgs">${envios.map((x) => cartaoMsg(E, d, hoje, c, x, true)).join("")}</div>
        <div class="acoes"><button class="botao claro perigo-texto" data-acao="apagarMsgsDia" data-dia="${d}">${icone("lixo")} Apagar as mensagens deste dia</button></div>
      </details>`;
    }).join("")}
  </section>`;
}

export function telaMensagens(E, t, dia, hoje, mp = { modelo: "", para: "turma" }, abertosDias = new Set()) {
  const c = chamadaDe(E, t.id, dia);
  const lista = ativos(t);
  const regs = efetivos(E, c.r);
  const envios = c.mApagadas ? [] : paraMandar(lista, regs, c.faltas);
  const feitas = envios.filter((x) => c.m[x.aluno.id]?.env).length;
  const assinatura = E.professora;

  const cards = envios.map((x) => cartaoMsg(E, dia, hoje, c, x)).join("");

  const geral = c.g ?? mensagemGeral({ turma: t.nome, data: dia, alunos: lista, regs, assinatura, modelo: E.aj.direcao });

  return `
  <section class="folha">
    <div class="titulo-msg">
      <h1>Mensagens de ${dataBR(dia).slice(0, 5)}</h1>
      <p>${c.mApagadas ? "As mensagens deste dia foram apagadas." : !teveChamada(c) ? (c.semAula ? "Dia sem chamada." : fimDeSemana(dia) ? `${maiuscula(diaSemana(dia))}: sem chamada.` : "A chamada deste dia ainda não foi feita.") : envios.length ? `${feitas} de ${envios.length} enviadas. Use Enviar ou Copiar e cole na conversa com a família.` : "Nenhum aluno com observação neste dia."}</p>
      ${teveChamada(c) && !c.mApagadas ? `<label class="ck" for="incluirFaltas"><input type="checkbox" id="incluirFaltas"${c.faltas ? " checked" : ""}><span>Avisar também quem faltou</span></label>` : ""}
    </div>
    <div class="msgs">${cards}</div>
  </section>
  ${blocoPendentes(E, t, dia, hoje, abertosDias)}
  ${blocoPronta(E, t, mp)}
  <section class="folha geral">
    <header><h2>Mensagem geral</h2><span class="etiqueta">Para a direção</span></header>
    <label for="geral" class="oculto">Mensagem geral para a direção</label>
    <textarea id="geral" rows="12">${esc(geral)}</textarea>
    <div class="acoes">
      <button class="botao" data-acao="copiar" data-alvo="geral">${icone("copiar")} Copiar</button>
      <button class="botao claro so-compartilhar" data-acao="compartilhar" data-alvo="geral">${icone("compartilhar")} Enviar</button>
      ${c.g != null ? `<button class="botao claro" data-acao="refazerGeral">${icone("refazer")} Refazer texto</button>` : ""}
    </div>
  </section>`;
}

// Mensagem pronta (cadastrada em Ajustes): para a turma toda, cada família ou um aluno.
function blocoPronta(E, t, mp) {
  const modelos = (E.modelos || []).filter((m) => m.texto.trim());
  if (!modelos.length) return `<section class="folha pronta"><header><h2>Mensagem pronta</h2></header>
    <p class="dica">Cadastre mensagens frequentes (prova marcada, material, passeio) em <a href="#ajustes">Ajustes</a> para usá-las aqui.</p></section>`;
  const m = modelos.find((x) => x.id === mp.modelo) || modelos[0];
  const lista = ativos(t);
  const um = lista.find((a) => a.id === mp.para);
  const para = um ? um.id : mp.para === "cada" ? "cada" : "turma";
  const caixa = (id, rot, texto) => `<label for="${id}" class="oculto">${esc(rot)}</label>
      <textarea id="${id}" rows="5">${esc(texto)}</textarea>
      <div class="acoes">
        <button class="botao" data-acao="copiar" data-alvo="${id}">${icone("copiar")} Copiar</button>
        <button class="botao claro so-compartilhar" data-acao="compartilhar" data-alvo="${id}">${icone("compartilhar")} Enviar</button>
      </div>`;
  const corpo = para === "cada"
    ? `<div class="msgs">${lista.map((a) => `<article class="msg"><header><h3>${esc(a.nome)}</h3></header>
        ${caixa(`mp-${a.id}`, `Mensagem pronta para a família de ${a.nome}`, mensagemPronta({ texto: m.texto, nome: a.nome, assinatura: E.professora }))}</article>`).join("")}</div>`
    : caixa("mp-texto", "Mensagem pronta", mensagemPronta({ texto: m.texto, nome: um?.nome || "", assinatura: E.professora }));
  return `
  <section class="folha pronta">
    <header><h2>Mensagem pronta</h2></header>
    <div class="pronta-escolha">
      <div><label for="mpModelo">Qual mensagem</label>
      <select id="mpModelo">${modelos.map((x) => `<option value="${x.id}"${x.id === m.id ? " selected" : ""}>${esc(x.titulo.trim() || x.texto.trim().slice(0, 40))}</option>`).join("")}</select></div>
      <div><label for="mpPara">Para quem</label>
      <select id="mpPara">
        <option value="turma"${para === "turma" ? " selected" : ""}>A turma toda (um texto só)</option>
        <option value="cada"${para === "cada" ? " selected" : ""}>Cada família (com o nome do aluno)</option>
        ${lista.length ? `<optgroup label="Um aluno">${lista.map((a) => `<option value="${a.id}"${para === a.id ? " selected" : ""}>${esc(a.nome)}</option>`).join("")}</optgroup>` : ""}
      </select></div>
    </div>
    ${para === "turma" && /\{(aluno|primeiro)\}/.test(m.texto) ? `<p class="dica">Na mensagem para a turma, o nome do aluno é trocado por "${SEM_NOME}".</p>` : ""}
    ${corpo}
  </section>`;
}

// ---------- Turma ----------
export function telaTurma(E, t) {
  const lista = ativos(t);
  const sairam = t.alunos.filter((a) => a.ativo === false);
  return `
  <section class="folha">
    <h1>Turma</h1>
    <label for="turmaNome">Nome da turma</label>
    <input id="turmaNome" autocomplete="off" value="${esc(t.nome)}">

    <h2>Alunos <small>${lista.length}, em ordem alfabética</small></h2>
    <div class="alunos">
      ${lista.map((a, i) => `
      <div class="aluno">
        <span class="num">${i + 1}</span>
        <label for="an-${a.id}" class="oculto">Nome do aluno ${i + 1}</label>
        <input id="an-${a.id}" data-aluno="${a.id}" autocomplete="off" value="${esc(a.nome)}">
        <button class="icone-bt" data-acao="tirar" data-id="${a.id}" aria-label="Tirar ${esc(a.nome)} da turma">${icone("lixo")}</button>
      </div>`).join("") || `<p class="dica">Nenhum aluno ainda.</p>`}
    </div>
    <label for="novosAlunos">Adicionar alunos, um por linha</label>
    <textarea id="novosAlunos" rows="3" placeholder="Nome do aluno"></textarea>
    <button class="botao" data-acao="adicionar">${icone("mais")} Adicionar</button>
    ${sairam.length ? `
    <details class="sairam"><summary>Saíram da turma (${sairam.length})</summary>
      ${sairam.map((a) => `<div class="aluno"><span class="nome">${esc(a.nome)}</span><button class="chip" data-acao="voltar" data-id="${a.id}">Voltar para a turma</button></div>`).join("")}
    </details>` : ""}
  </section>

  <section class="folha">
    <h2>Turmas</h2>
    <div class="atalhos">
      <button class="chip" data-acao="novaTurma">${icone("mais")} Nova turma</button>
      ${E.turmas.length > 1 ? `<button class="chip perigo" data-acao="excluirTurma">${icone("lixo")} Excluir a turma ${esc(t.nome)}</button>` : ""}
    </div>
    <p class="dica">Observações, assinatura, textos das mensagens e cópia de segurança ficam em Ajustes (engrenagem no topo).</p>
  </section>`;
}


// ---------- Ajustes ----------
const caixa = (id, rot, ligado) => `<label class="ck" for="${id}"><input type="checkbox" id="${id}" data-aj="${id.replace("aj-", "").replace("-", ".")}"${ligado ? " checked" : ""}><span>${rot}</span></label>`;
const opcoes = (lista, atual) => lista.map(([v, t]) => `<option value="${v}"${String(v) === String(atual) ? " selected" : ""}>${t}</option>`).join("");

// Prévia da mensagem com um aluno de exemplo (atualiza enquanto digita)
export function previaFamilia(E) {
  return mensagemAluno({ nome: "Ana Clara Souza", data: "2026-03-10", hoje: "2026-03-10", s: { tipo: "obs", obs: "Não fez a lição de casa", nota: "" }, assinatura: E.professora, modelo: E.aj.familia });
}

// Cada parte dos Ajustes (menos a assinatura) vira um título que abre e fecha.
// abertos = partes que a professora abriu (continuam abertas quando a tela redesenha).
const emPartes = (html, abertos) => html.replace(/<section class="folha">\s*<h2>([^<]+)<\/h2>([\s\S]*?)<\/section>/g,
  (_, t, corpo) => `<details class="folha secao" data-secao="${t}"${abertos.has(t) ? " open" : ""}><summary><h2>${t}</h2></summary>${corpo}</details>`);

export function telaAjustes(E, abertos = new Set()) {
  const a = E.aj;
  return emPartes(`
  <section class="folha">
    <h1>Ajustes</h1>
    <label for="professora">Como você assina as mensagens</label>
    <input id="professora" autocomplete="off" placeholder="Ex.: Professora Ana" value="${esc(E.professora)}">
  </section>

  <section class="folha">
    <h2>Chamada</h2>
    <label for="aj-inicio">A chamada do dia começa</label>
    <select id="aj-inicio" data-aj="inicio">${opcoes([["branco", "Em branco (marco um por um)"], ["presentes", "Com todos presentes (marco só quem faltou ou não fez)"]], a.inicio)}</select>
    ${caixa("aj-colunaFez", 'Mostrar a caixinha "Não fez o dever"', a.colunaFez)}
    ${caixa("aj-colunaNota", "Mostrar o campo de complemento", a.colunaNota)}
    ${caixa("aj-faltasPadrao", 'Já deixar marcado "Avisar também quem faltou"', a.faltasPadrao)}
    <label for="aj-avisoSeguidas">Avisar no Início quando um aluno ficar</label>
    <select id="aj-avisoSeguidas" data-aj="avisoSeguidas">${opcoes([[0, "Não avisar"], [2, "2 aulas seguidas sem dever ou faltando"], [3, "3 aulas seguidas sem dever ou faltando"], [4, "4 aulas seguidas sem dever ou faltando"], [5, "5 aulas seguidas sem dever ou faltando"]], a.avisoSeguidas)}</select>
    <label for="aj-inicioLetivo">O ano letivo começa em (para bimestre, semestre e ano)</label>
    <select id="aj-inicioLetivo" data-aj="inicioLetivo">${opcoes(["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"].map((n, i) => [i + 1, n[0].toUpperCase() + n.slice(1)]), a.inicioLetivo)}</select>
    <p class="dica">Com a opção "Não fez o dever" desligada, todo aluno presente conta como "fez o dever", exceto com as observações "Não fez a lição de casa" ou "Caderno incompleto".</p>
  </section>

  <section class="folha">
    <h2>Observações do menu</h2>
    <p class="dica">Opções exibidas na chamada. As duas primeiras desmarcam "fez o dever" automaticamente e não podem ser excluídas.</p>
    <div class="obs">
      ${E.obs.map((o, i) => OBS_FIXAS.includes(o)
        ? `<div class="aluno"><span class="nome fixa">${esc(o)}</span></div>`
        : `<div class="aluno"><label for="ob-${i}" class="oculto">Observação ${i + 1}</label><input id="ob-${i}" data-obs="${i}" autocomplete="off" value="${esc(o)}">
           <button class="icone-bt" data-acao="tirarObs" data-i="${i}" aria-label="Apagar ${esc(o)}">${icone("lixo")}</button></div>`).join("")}
    </div>
    <button class="chip" data-acao="novaObs">${icone("mais")} Nova observação</button>
  </section>

  <section class="folha">
    <h2>Mensagem para a família</h2>
    <p class="dica">Use <b>{aluno}</b> para o nome completo e <b>{primeiro}</b> para o primeiro nome. Deixe em branco para omitir o trecho.</p>
    <label for="mf-saudacao">Saudação</label>
    <textarea id="mf-saudacao" data-modelo="familia.saudacao" rows="2">${esc(a.familia.saudacao)}</textarea>
    <label for="mf-fecho">Encerramento (aluno com observação)</label>
    <textarea id="mf-fecho" data-modelo="familia.fecho" rows="3">${esc(a.familia.fecho)}</textarea>
    <details class="por-obs"${Object.values(a.familia.porObs || {}).some((v) => String(v).trim()) ? " open" : ""}><summary>Encerramento por observação</summary>
      <p class="dica">Em branco: usa o encerramento padrão.</p>
      ${E.obs.map((o, i) => `<label for="mfo-${i}">${esc(o)}</label>
      <textarea id="mfo-${i}" data-fechoobs="${esc(o)}" rows="2" placeholder="Encerramento padrão">${esc(a.familia.porObs?.[o] || "")}</textarea>`).join("")}
    </details>
    <label for="mf-fechoFalta">Encerramento (aluno faltou)</label>
    <textarea id="mf-fechoFalta" data-modelo="familia.fechoFalta" rows="3">${esc(a.familia.fechoFalta)}</textarea>
    <label for="aj-nome">No meio da frase, usar</label>
    <select id="aj-nome" data-modelo="familia.nomeNaFrase">${opcoes([["primeiro", "Só o primeiro nome (Ana)"], ["completo", "O nome completo (Ana Clara Souza)"]], a.familia.nomeNaFrase)}</select>
    <p class="rotulo">Como fica</p>
    <pre class="previa" id="previaFamilia">${esc(previaFamilia(E))}</pre>
    <button class="chip" data-acao="textosOriginais" data-qual="familia">${icone("refazer")} Voltar aos textos originais</button>
  </section>

  <section class="folha">
    <h2>Mensagem para a direção</h2>
    <label for="md-saudacao">Saudação</label>
    <input id="md-saudacao" data-modelo="direcao.saudacao" autocomplete="off" value="${esc(a.direcao.saudacao)}">
    <label for="md-despedida">Despedida</label>
    <input id="md-despedida" data-modelo="direcao.despedida" autocomplete="off" value="${esc(a.direcao.despedida)}">
    ${caixa("aj-direcao-placar", "Incluir o placar (alunos, presentes, fizeram)", a.direcao.placar).replace('data-aj="direcao.placar"', 'data-modelo="direcao.placar"')}
    ${caixa("aj-direcao-faltas", "Incluir quem faltou", a.direcao.faltas).replace('data-aj="direcao.faltas"', 'data-modelo="direcao.faltas"')}
    <button class="chip" data-acao="textosOriginais" data-qual="direcao">${icone("refazer")} Voltar aos textos originais</button>
  </section>

  <section class="folha">
    <h2>Mensagens prontas</h2>
    <p class="dica">Mensagens frequentes. Ficam disponíveis em Mensagens, para um aluno, para cada família ou para a turma toda.
      Use <b>{aluno}</b> para o nome completo e <b>{primeiro}</b> para o primeiro nome (para a turma toda viram "${SEM_NOME}"). A assinatura é incluída automaticamente no final.</p>
    ${(E.modelos || []).map((m, i) => `
    <div class="modelo">
      <div class="aluno"><label for="mt-${i}" class="oculto">Nome da mensagem ${i + 1}</label>
        <input id="mt-${i}" data-mtitulo="${i}" autocomplete="off" placeholder="Nome (ex.: Prova marcada)" value="${esc(m.titulo)}">
        <button class="icone-bt" data-acao="tirarModelo" data-i="${i}" aria-label="Apagar a mensagem ${esc(m.titulo)}">${icone("lixo")}</button></div>
      <label for="mx-${i}" class="oculto">Texto da mensagem ${i + 1}</label>
      <textarea id="mx-${i}" data-mtexto="${i}" rows="4" placeholder="Olá, família! ...">${esc(m.texto)}</textarea>
    </div>`).join("") || `<p class="dica">Nenhuma ainda.</p>`}
    <button class="chip" data-acao="novoModelo">${icone("mais")} Nova mensagem pronta</button>
  </section>

  <section class="folha">
    <h2>Provas (escola, logo e senha)</h2>
    <p class="dica">Nome e logo do colégio e privacidade.</p>
    <a class="botao claro" href="#provas-ajustes">${icone("ajustes")} Abrir os ajustes das provas</a>
  </section>

  <section class="folha">
    <h2>Aparência</h2>
    <p class="rotulo">Tema</p>
    <div class="segmento tema">
      ${[["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(([v, t]) => `<label><input type="radio" name="ajTema" value="${v}"${a.tema === v ? " checked" : ""}><span>${t}</span></label>`).join("")}
    </div>
    <p class="rotulo">Tamanho da letra</p>
    <div class="segmento">
      ${[["normal", "Normal"], ["grande", "Grande"], ["maior", "Maior"]].map(([v, t]) => `<label><input type="radio" name="ajLetra" value="${v}"${a.letra === v ? " checked" : ""}><span>${t}</span></label>`).join("")}
    </div>
  </section>

  <section class="folha">
    <h2>Cópia de segurança</h2>
    <p class="dica">Os dados ficam salvos apenas neste aparelho. Baixe uma cópia com frequência e guarde no Drive, no e-mail ou no WhatsApp. Para trocar de aparelho, restaure a cópia no aparelho novo.</p>
    <p>Última cópia: <b>${a.ultimoBackup ? dataBR(a.ultimoBackup) : "nenhuma"}</b></p>
    <label for="aj-lembrarBackup">Me lembrar de fazer cópia</label>
    <select id="aj-lembrarBackup" data-aj="lembrarBackup">${opcoes([[0, "Nunca"], [3, "A cada 3 dias"], [7, "Toda semana"], [15, "A cada 15 dias"], [30, "Todo mês"]], a.lembrarBackup)}</select>
    <div class="atalhos">
      <button class="botao" data-acao="baixar">${icone("baixar")} Salvar cópia</button>
      <label class="botao claro" for="arquivoBackup">${icone("refazer")} Restaurar de um arquivo</label>
    </div>
    <div class="atalhos"><button class="chip perigo" data-acao="apagarTudo">${icone("lixo")} Apagar tudo deste aparelho</button></div>
  </section>`, abertos);
}

// ---------- Início (resumo + estatísticas) ----------
const CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const pct = (x) => Math.round(x * 100) + "%";
const mesCurto = (m) => { const [a, n] = m.split("-").map(Number); return `${CURTO[n - 1]}/${String(a).slice(2)}`; };

// Seletor de período (mesmo nas estatísticas da turma e na ficha do aluno)
function seletorPeriodo(p) {
  return `
  <div class="segmento cinco periodos" role="radiogroup" aria-label="Período">
    ${Object.entries(TIPOS_PERIODO).map(([k, t]) => `<label><input type="radio" name="perTipo" value="${k}"${p.tipo === k ? " checked" : ""}><span>${t}</span></label>`).join("")}
  </div>
  ${p.tipo === "outro" ? `
  <div class="duas-datas">
    <div><label for="perDe">De</label><input type="date" id="perDe" value="${p.de}"></div>
    <div><label for="perAte">Até</label><input type="date" id="perAte" value="${p.ate}"></div>
  </div>` : `
  <div class="mes">
    <button class="icone-bt" data-acao="perMover" data-n="-1" aria-label="Período anterior">${icone("esq")}</button>
    <h2>${esc(p.rotulo)}</h2>
    <button class="icone-bt" data-acao="perMover" data-n="1" aria-label="Próximo período">${icone("dir")}</button>
  </div>`}`;
}

const partesAluno = (x) => [
  x.naoFez && `${x.naoFez}× não fez`, x.incompleto && `${x.incompleto}× incompleto`,
  x.outras && `${x.outras}× outra obs.`, x.faltas && `${x.faltas} falta${x.faltas > 1 ? "s" : ""}`,
].filter(Boolean).join(" · ");

export function telaInicio(E, t, hoje, p, rel = { alcance: "turma", aluno: "" }) {
  const lista = ativos(t);
  const c = E.chamadas[t.id]?.[hoje];
  const regsHoje = efetivos(E, c?.r || {});
  const feita = Object.values(c?.r || {}).some((r) => r.p);
  const rsHoje = resumo(lista, regsHoje);
  const envios = feita ? paraMandar(lista, regsHoje, c.faltas) : [];
  const faltamMandar = envios.filter((x) => !c.m[x.aluno.id]?.env).length;
  const outrosDias = lista.length ? diasComPendentes(E, t, hoje, hoje, (d) => pendentesDoDia(E, t, d), 7) : [];
  const nOutros = outrosDias.reduce((n, x) => n + x.pendentes, 0);
  const r = resumoPeriodo(E.chamadas[t.id], lista, p.de, p.ate, (regs) => efetivos(E, regs));
  const maxObs = r.porObs[0]?.[1] || 1;
  const tot = (x) => x.naoFez + x.incompleto + x.outras + x.faltas;
  const maxAt = r.atencao[0] ? tot(r.atencao[0]) : 1;

  return `
  ${avisoCopia(E, hoje)}
  <section class="folha hoje">
    <p class="data-hoje">${diaSemana(hoje)}, ${dataBR(hoje)}</p>
    <div class="ola"><h1>${E.professora ? `Olá, ${esc(E.professora)}` : "Olá!"}</h1></div>
    ${!lista.length ? `<p>A turma ${esc(t.nome)} ainda não tem alunos.</p><a class="botao" href="#turma">Adicionar alunos</a>` : feita ? `
      <div class="placar">
        <div><b>${rsHoje.presentes}</b><span>de ${rsHoje.total} presentes</span></div>
        <div><b>${rsHoje.fizeram}</b><span>fizeram o dever</span></div>
        <div class="destaque"><b>${faltamMandar}</b><span>mensage${faltamMandar === 1 ? "m" : "ns"} a mandar</span></div>
      </div>
      <div class="atalhos">
        <a class="botao" href="#mensagens">${icone("copiar")} ${faltamMandar ? "Mandar mensagens" : "Ver mensagens"}</a>
        <a class="botao claro" href="#chamada">Ver a chamada</a>
        <a class="botao claro" href="#historico">${icone("historico")} Histórico</a>
      </div>` : c?.semAula ? `
      <p class="chamada-livre">Hoje não teve chamada.</p>
      <button class="chip" data-acao="desfazerSemChamada" data-dia="${hoje}">${icone("refazer")} Desfazer</button>` : fimDeSemana(hoje) ? `
      <p class="chamada-livre">${maiuscula(diaSemana(hoje))}: sem chamada.</p>` : `
      <p class="chamada-pendente">A chamada de hoje ainda não foi feita.</p>
      <a class="botao grande" href="#chamada">${icone("check")} Fazer a chamada de ${esc(t.nome)}</a>
      <button class="chip" data-acao="semChamada" data-dia="${hoje}">Hoje não teve chamada</button>`}
    ${nOutros ? `<a class="lembrete-msgs" href="#mensagens" data-acao="verPendentes">${icone("copiar")} <span>${nOutros} mensage${nOutros === 1 ? "m" : "ns"} de ${outrosDias.length === 1 ? "um dia anterior" : `${outrosDias.length} dias anteriores`} não enviada${nOutros === 1 ? "" : "s"}. <b>Ver</b></span></a>` : ""}
  </section>
  ${lista.length ? blocoSemChamada(E, t, hoje) : ""}
  ${blocoAvisos(E, t, lista, hoje)}

  <section class="folha estat">
    <h2 class="titulo-estat">Estatísticas da turma</h2>
    ${seletorPeriodo(p)}
    ${r.aulas ? `
    <div class="placar quatro">
      <div><b>${r.aulas}</b><span>aula${r.aulas > 1 ? "s" : ""} com chamada</span></div>
      <div><b>${pct(r.presenca)}</b><span>de presença</span></div>
      <div><b>${pct(r.dever)}</b><span>fizeram o dever</span></div>
      <div class="destaque"><b>${r.observacoes}</b><span>observações</span></div>
    </div>
    ${r.porMes.length > 1 ? `<h3>Mês a mês</h3>
      <div class="evolucao">
        ${r.porMes.map((m) => `<div class="ev">
          <span>${mesCurto(m.mes)}</span>
          <div class="ev-barras"><i class="pres" style="width:${m.presenca * 100}%"></i><i class="dev" style="width:${m.dever * 100}%"></i></div>
          <small>${pct(m.presenca)} presença · ${pct(m.dever)} dever</small>
        </div>`).join("")}
      </div>` : ""}
    ${r.porObs.length ? `<h3>Observações</h3>
      ${r.porObs.map(([n, v]) => `<div class="medida"><span>${esc(n)}</span><b>${v}</b><i style="width:${(v / maxObs) * 100}%"></i></div>`).join("")}` : ""}
    <h3>Precisam de atenção</h3>
    ${r.atencao.length ? r.atencao.slice(0, 8).map((x) => `
      <a class="medida aluno-at" href="#aluno-${x.aluno.id}"><span>${esc(x.aluno.nome)}<small>${partesAluno(x)}</small></span><b>${tot(x)}</b><i style="width:${(tot(x) / maxAt) * 100}%"></i></a>`).join("")
      : `<p class="dica">Ninguém com observação ou falta neste período.</p>`}
    <details class="todos" open><summary>Todos os alunos</summary>
      <div class="scroll"><table>
        <thead><tr><th>Aluno</th><th>Presença</th><th>Dever</th><th>Faltas</th><th>Obs.</th></tr></thead>
        <tbody>${r.alunos.map((x) => `<tr><td><a href="#aluno-${x.aluno.id}">${esc(x.aluno.nome)}</a></td><td>${pct(x.presenca)}</td><td>${pct(x.dever)}</td><td>${x.faltas}</td><td>${x.obs}</td></tr>`).join("")}</tbody>
      </table></div>
      <p class="dica">Toque no nome para ver a ficha do aluno.</p>
    </details>` : `<p class="dica">Nenhuma chamada neste período ainda.</p>`}
  </section>
  ${blocoRelatorio(E, t, p, rel)}`;
}

// ---------- Lembrete: dias úteis recentes sem chamada ----------
function blocoSemChamada(E, t, hoje) {
  const dias = diasSemChamada(E, t.id, hoje);
  if (!dias.length) return "";
  const mostra = dias.slice(0, 6);
  return `
  <section class="folha avisos sem-ch">
    <h2>Chamadas não feitas</h2>
    <p class="dica">${dias.length === 1 ? "Um dia útil recente sem chamada" : `${dias.length} dias úteis recentes sem chamada`}. Faça a chamada ou marque como dia sem chamada (feriado, passeio, falta da professora).</p>
    <ul class="sem-ch-lista">${mostra.map((d) => `<li><b>${maiuscula(diaSemana(d)).slice(0, 3)}, ${dataBR(d).slice(0, 5)}</b>
      <span><button class="chip" data-acao="abrirChamada" data-dia="${d}">${icone("editar")} Fazer</button>
      <button class="chip" data-acao="semChamada" data-dia="${d}">Sem chamada</button></span></li>`).join("")}</ul>
    ${dias.length > mostra.length ? `<p class="dica">E mais ${dias.length - mostra.length} dia${dias.length - mostra.length === 1 ? "" : "s"}.</p>` : ""}
    ${dias.length > 1 ? `<button class="chip" data-acao="semChamadaVarios" data-dias="${dias.join(",")}">Marcar os ${dias.length} como sem chamada</button>` : ""}
  </section>`;
}

// ---------- Avisos: sequências sem dever / faltando ----------
function blocoAvisos(E, t, lista, hoje) {
  const v = sequencias(E.chamadas[t.id], lista, hoje, Number(E.aj.avisoSeguidas) || 0, (regs) => efetivos(E, regs));
  if (!v.length) return "";
  return `
  <section class="folha avisos">
    <h2>Atenção</h2>
    ${v.map((x) => `<a class="aviso-aluno ${x.tipo}" href="#aluno-${x.aluno.id}"><b>${esc(x.aluno.nome)}</b><span>${x.tipo === "dever" ? `${x.n} aulas seguidas sem fazer o dever` : `faltou as últimas ${x.n} aulas`}</span></a>`).join("")}
    <p class="dica">Toque no nome para ver a ficha. Este aviso pode ser alterado ou desligado em Ajustes.</p>
  </section>`;
}

// ---------- Relatório para baixar (turma, aluno ou todas as turmas) ----------
function blocoRelatorio(E, t, p, rel) {
  const op = (v, rot) => `<label><input type="radio" name="relAlcance" value="${v}"${rel.alcance === v ? " checked" : ""}><span>${rot}</span></label>`;
  const alunos = [...t.alunos].sort(porNome);
  return `
  <section class="folha relatorio">
    <h2>Baixar relatório</h2>
    <p class="dica">Período: <b>${esc(p.rotulo)}</b> (o mesmo das estatísticas acima).</p>
    <div class="segmento quatro" role="radiogroup" aria-label="Relatório de">
      ${op("turma", "Turma")}${op("aluno", "Aluno")}${op("fichas", "Fichas")}${op("geral", "Geral")}
    </div>
    ${rel.alcance === "aluno" ? `
    <label for="relAluno">Aluno</label>
    <select id="relAluno"><option value="">Escolha o aluno</option>${alunos.map((a) => `<option value="${a.id}"${rel.aluno === a.id ? " selected" : ""}>${esc(a.nome)}${a.ativo === false ? " (saiu)" : ""}</option>`).join("")}</select>` : ""}
    <p class="dica">${rel.alcance === "geral" ? `Todas as turmas (${E.turmas.length}), com quadro comparativo.` : rel.alcance === "fichas" ? `Para o conselho de classe: uma folha por aluno de ${esc(t.nome)}, com presença, dever, faltas, observações e espaço para anotações.` : rel.alcance === "aluno" ? "Resumo do aluno e registro de cada dia, com observações." : `Resumo de ${esc(t.nome)} por mês, observações e tabela com todos os alunos.`}</p>
    <div class="atalhos"><button class="botao" data-acao="baixarRelatorio">${icone("baixar")} Baixar relatório</button></div>
    <p class="dica">O relatório abre no navegador, com opção de imprimir ou salvar em PDF.</p>
  </section>`;
}

// ---------- Ficha do aluno ----------
export function telaAluno(E, t, aluno, p) {
  const f = fichaAluno(E.chamadas[t.id], aluno, p.de, p.ate, (regs) => efetivos(E, regs));
  const marcas = f.registros.map((x) => {
    const cls = x.s.tipo === "falta" ? "falta" : x.s.tipo === "obs" ? "obs" : "ok";
    const txt = x.s.tipo === "falta" ? "faltou" : x.s.tipo === "obs" ? x.s.obs : "fez o dever";
    return `<i class="${cls}" title="${dataBR(x.data).slice(0, 5)}: ${esc(txt)}"></i>`;
  }).join("");
  const regs = f.registros.filter((x) => x.s.tipo !== "ok").reverse();
  const barra = (rot, v, cls = "") => `<div class="medida ${cls}"><span>${rot}</span><b>${v}</b><i style="width:${f.dias ? (v / f.dias) * 100 : 0}%"></i></div>`;
  return `
  <section class="folha">
    <a class="voltar" href="#inicio">${icone("esq")} Início</a>
    <h1>${esc(aluno.nome)}</h1>
    <p class="data-hoje">${esc(t.nome)}${aluno.ativo === false ? " · saiu da turma" : ""}</p>
    ${seletorPeriodo(p)}
    ${f.dias ? `
    <div class="placar quatro">
      <div><b>${pct(f.presenca)}</b><span>de presença</span></div>
      <div><b>${pct(f.dever)}</b><span>fez o dever</span></div>
      <div><b>${f.faltas}</b><span>falta${f.faltas === 1 ? "" : "s"}</span></div>
      <div class="destaque"><b>${f.obs}</b><span>observaç${f.obs === 1 ? "ão" : "ões"}</span></div>
    </div>
    <h3>Dia a dia</h3>
    <div class="faixa" aria-label="Cada quadrado é uma aula">${marcas}</div>
    <p class="chave"><span><i class="ok"></i> fez o dever</span><span><i class="obs"></i> observação</span><span><i class="falta"></i> faltou</span></p>
    <h3>Quantas vezes</h3>
    ${barra("Não fez a lição de casa", f.naoFez, "aluno-at")}
    ${barra("Caderno incompleto", f.incompleto, "aluno-at")}
    ${barra("Outras observações", f.outras)}
    ${barra("Faltas", f.faltas)}
    <h3>Registros</h3>
    ${regs.length ? `<div class="registros">${regs.map((x) => `<div class="reg"><b>${dataBR(x.data).slice(0, 5)}</b><span>${x.s.tipo === "falta" ? "Faltou" : esc(x.s.obs)}${x.nota ? `<small>${esc(x.nota)}</small>` : ""}</span></div>`).join("")}</div>` : `<p class="dica">Nenhuma observação nem falta neste período.</p>`}
    <div class="atalhos"><button class="botao claro" data-acao="histDoAluno" data-id="${aluno.id}">${icone("historico")} Histórico deste aluno</button><button class="botao" data-acao="copiarFicha" data-id="${aluno.id}">${icone("copiar")} Copiar resumo do aluno</button><button class="botao claro" data-acao="baixarRelatorio" data-alcance="aluno" data-id="${aluno.id}">${icone("baixar")} Baixar relatório</button></div>
    ` : `<p class="dica">Nenhuma chamada neste período.</p>`}
  </section>`;
}
