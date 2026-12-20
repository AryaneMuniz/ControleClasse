// app.js — liga tudo: guarda o estado, escolhe a tela pelo endereço (#chamada,
// #mensagens, #turma) e reage aos toques. As telas são desenhadas pelo telas.js.
// A área PROVAS (gerador de provas adaptadas) mora em js/provas/: quando o endereço é dela
// (#provas..., ou um link de prova/resposta/aprovação), quem desenha é o provas/app.js.
// Cada área só reage aos toques da sua própria tela (body[data-area]).

import { carregar, salvar, vazio, hojeISO, novoId, chamadaDe, normalizar, padroesAjustes, fimDeSemana, teveChamada, nomesDaLista } from "./dados.js";
import { telaHistorico, soAutomatica, semAcento, telaConfig, telaInicio, telaAluno, telaChamada, telaMensagens, telaTurma, telaAjustes, previaFamilia, efetivos, esc } from "./telas.js";
import { periodo, moverPeriodo, fichaAluno, textoFicha } from "./resumo.js";
import { relatorio, diarioDia, diarioMes } from "./relatorio.js";
import { pedirPermanencia, salvarCopia } from "./copia.js";
import { OUTRA, OBS_FIXAS, NAO_FEZ, dataBR } from "./textos.js";
import * as Provas from "./provas/app.js";
import { icone } from "./icones.js";

let E = carregar() || vazio();
let dia = hojeISO();
const app = document.getElementById("app");
const TELAS = ["inicio", "chamada", "mensagens", "turma", "ajustes", "historico"];
let perRef = hojeISO();                 // dia de referência do período das estatísticas
let perOutro = { de: hojeISO().slice(0, 8) + "01", ate: hojeISO() }; // "Datas" escolhidas
let busca = "";  // filtro de nome na Chamada
let calMes = null; // calendário aberto na Chamada (AAAA-MM) ou fechado (null)
let rel = { alcance: "turma", aluno: "" }; // escolha do bloco "Baixar relatório"
let mp = { modelo: "", para: "turma" };
const fdsOk = new Set();                    // fins de semana em que a professora quis fazer chamada
const abertosDias = new Set();
const abertosHist = new Set();              // dias abertos no Histórico
const HIST_VAZIO = { dia: "", aluno: "", obs: "", obsPer: "mes", mes: "", tipo: "marcas" };
let histF = { ...HIST_VAZIO }; // filtros do Histórico
let histMeses = 2;                          // quantos meses o Histórico mostra              // dias anteriores abertos em "Ficaram sem mandar"
const diaDo = (el) => el.closest("[data-dia]")?.dataset.dia || dia;   // cartão de outro dia ou o dia da tela
const abertos = new Set();                  // partes dos Ajustes abertas     // Mensagem pronta escolhida em Mensagens
const per = () => periodo(E.aj.periodo, perRef, Number(E.aj.inicioLetivo) || 2, perOutro);

const turma = () => E.turmas.find((t) => t.id === E.turmaAtual) || E.turmas[0];
const telaAtual = () => {
  if (!E.turmas.length) return "config";
  const h = location.hash.slice(1);
  if (h.startsWith("aluno-")) return "aluno";
  return TELAS.includes(h) ? h : "inicio";
};

function guardar() {
  if (!salvar(E)) avisar("Não foi possível salvar neste aparelho. Baixe uma cópia de segurança.");
}

// ---------- Desenhar ----------
function desenhar() {
  const sel = document.getElementById("turmaSel");             // turma do topo (vale para as duas áreas)
  sel.innerHTML = E.turmas.map((x) => `<option value="${x.id}"${x.id === turma()?.id ? " selected" : ""}>${esc(x.nome)}</option>`).join("");
  sel.hidden = !E.turmas.length;
  document.body.classList.remove("so-direcao");                // tela da direção (Provas liga de novo se for o caso)
  document.querySelector(".marca strong").textContent = "Controle de Classe";
  if (Provas.emModoLink() || Provas.ehDeProvas()) return Provas.desenhar();   // área Provas (funciona mesmo sem turma)
  document.body.dataset.area = "classe";
  const foco = document.activeElement?.id;
  const tela = telaAtual();
  const t = turma();
  const hoje = hojeISO();
  document.body.dataset.tela = tela;
  const aba = ["aluno", "ajustes"].includes(tela) ? "inicio" : tela === "historico" ? "chamada" : tela;   // ficha e Ajustes abrem pelo Início
  document.querySelectorAll(".abas a").forEach((a) => a.setAttribute("aria-current", a.hash === "#" + aba ? "page" : "false"));

  if (tela === "chamada") preencherInicio(t, hoje);
  app.innerHTML =
    tela === "config" ? telaConfig(E) :
    tela === "inicio" ? telaInicio(E, t, hoje, per(), rel) :
    tela === "aluno" ? (() => { const al = t.alunos.find((x) => x.id === location.hash.slice(7)); return al ? telaAluno(E, t, al, per()) : telaInicio(E, t, hoje, per()); })() :
    tela === "chamada" ? telaChamada(E, t, dia, hoje, calMes, busca, fdsOk.has(dia)) :
    tela === "mensagens" ? telaMensagens(E, t, dia, hoje, mp, abertosDias) :
    tela === "ajustes" ? telaAjustes(E, abertos) :
    tela === "historico" ? telaHistorico(E, t, abertosHist, histMeses, { ...histF, hoje: hojeISO() }) :
    telaTurma(E, t);
  document.querySelectorAll(".msg textarea, .geral textarea, .pronta textarea, .modelo textarea").forEach(crescer);
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

// Ajustes: a chamada de HOJE pode já começar com todos presentes (e com dever feito).
function preencherInicio(t, hoje) {
  if (dia !== hoje || E.aj.inicio === "branco") return;
  if (fimDeSemana(dia) && !fdsOk.has(dia)) return;          // fim de semana: não começa sozinha
  const c = chamadaDe(E, t.id, dia);
  if (c.semAula || c.iniciada || Object.keys(c.r).length) return;
  for (const a of t.alunos) if (a.ativo !== false) c.r[a.id] = { p: true, f: true, o: "", n: "" };
  c.iniciada = true;
  guardar();
}

// Ajustes: tema e tamanho da letra
const escuroAgora = () => E.aj.tema === "escuro" || (E.aj.tema !== "claro" && matchMedia("(prefers-color-scheme: dark)").matches);
function aplicarAparencia() {
  const r = document.documentElement;
  r.dataset.tema = E.aj.tema;
  r.style.zoom = { normal: 1, grande: 1.12, maior: 1.25 }[E.aj.letra] || 1;
  const bt = document.getElementById("btTema");   // botão do topo: mostra para onde vai
  bt.innerHTML = icone(escuroAgora() ? "sol" : "lua");
  bt.setAttribute("aria-label", escuroAgora() ? "Mudar para o claro" : "Mudar para o escuro");
  document.getElementById("btAjustes").innerHTML ||= icone("ajustes");   // engrenagem do lado do tema
}
// Sol/lua no topo: troca na hora entre claro e escuro (o "Automático" continua nos Ajustes).
document.getElementById("btTema").addEventListener("click", () => {
  E.aj.tema = escuroAgora() ? "claro" : "escuro";
  guardar(); aplicarAparencia();
  if (document.body.dataset.area === "classe" && telaAtual() === "ajustes") desenhar();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => aplicarAparencia());

// A caixa da mensagem cresce até caber o texto todo (sem rolagem escondida).
function crescer(el) {
  el.style.height = "auto";
  el.style.height = el.scrollHeight + 4 + "px";
}

// ---------- Avisos e confirmação (no lugar de alert/confirm) ----------
let tempoAviso;
function avisar(texto) {
  const el = document.getElementById("aviso");
  el.textContent = texto;
  el.classList.add("on");
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => el.classList.remove("on"), 3200);
}

function confirmar(texto, ok = "Sim") {
  const d = document.getElementById("dlg");
  d.querySelector("p").textContent = texto;
  d.querySelector("[value=ok]").textContent = ok;
  d.returnValue = "";
  d.showModal();
  return new Promise((res) => d.addEventListener("close", () => res(d.returnValue === "ok"), { once: true }));
}

// ---------- Copiar e enviar ----------
async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const ta = document.createElement("textarea"); // plano B para navegadores antigos
    ta.value = texto;
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  avisar("Mensagem copiada.");
}

// ---------- Registro de um aluno na chamada do dia ----------
const reg = (id) => {
  const c = chamadaDe(E, turma().id, dia);
  return (c.r[id] ??= { p: false, f: false, o: "", n: "" });
};

// ---------- Ações dos botões (data-acao="...") ----------
const acoes = {
  comecar() {
    const nome = document.getElementById("cfgTurma").value.trim() || "Minha turma";
    const alunos = linhas(document.getElementById("cfgAlunos").value);
    const t = { id: novoId(), nome, alunos: alunos.map((n) => ({ id: novoId(), nome: n, ativo: true })) };
    E.professora = document.getElementById("cfgProfessora").value.trim();
    E.turmas.push(t);
    E.turmaAtual = t.id;
    guardar();
    location.hash = alunos.length ? "#inicio" : "#turma";
    desenhar();
  },
  irDia(b) { dia = b.dataset.dia; if (b.closest(".calendario")) calMes = null; desenhar(); },
  calAbrir() { calMes = calMes ? null : dia.slice(0, 7); desenhar(); },
  calMes(b) {
    const [a, m] = calMes.split("-").map(Number);
    const d = new Date(a, m - 1 + Number(b.dataset.n), 1);
    calMes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    desenhar();
  },
  todosPresentes() {
    for (const a of turma().alunos) if (a.ativo !== false) { const r = reg(a.id); if (!r.p) Object.assign(r, { p: true, f: !OBS_FIXAS.includes(r.o) }); }
    guardar(); desenhar();
  },
  todosFizeram() {
    for (const a of turma().alunos) {
      const r = reg(a.id);
      if (a.ativo !== false && r.p && !OBS_FIXAS.includes(r.o)) r.f = true;
    }
    guardar(); desenhar();
  },
  fechar() { location.hash = "#mensagens"; scrollTo(0, 0); },
  // "Hoje não teve chamada" (feriado, passeio...): o dia fica de fora das estatísticas e das mensagens.
  semChamada(b) {
    const d = b.dataset.dia || dia;
    const c = chamadaDe(E, turma().id, d);
    if (teveChamada(c) && !soAutomatica(c)) return;
    c.semAula = true; c.r = {}; delete c.iniciada;
    guardar(); desenhar();
    avisar("Dia marcado sem chamada.");
  },
  desfazerSemChamada(b) { delete chamadaDe(E, turma().id, b.dataset.dia || dia).semAula; guardar(); desenhar(); },
  fdsMesmoAssim() { fdsOk.add(dia); desenhar(); },
  verPendentes() { dia = hojeISO(); },
  abrirChamada(b) { dia = b.dataset.dia; calMes = null; location.hash = "#chamada"; scrollTo(0, 0); },
  abrirMensagens(b) { dia = b.dataset.dia; location.hash = "#mensagens"; scrollTo(0, 0); },
  histMais() { histMeses += 3; desenhar(); },
  histDia(b) {
    const d = b.dataset.dia;
    histF.dia = histF.dia === d && b.closest(".calendario") ? "" : d;   // tocar de novo no mesmo dia limpa
    histF.mes = d.slice(0, 7);
    desenhar();
    const r = document.querySelector(".hist-resultado");
    if (histF.dia && r && r.getBoundingClientRect().top > innerHeight - 200) r.scrollIntoView({ behavior: "smooth", block: "start" });
  },
  histLimparDia() { histF.dia = ""; desenhar(); },
  histDoAluno(b) { histF = { ...HIST_VAZIO, aluno: b.dataset.id }; location.hash = "#historico"; scrollTo(0, 0); },
  histVerAluno(b) { histF.aluno = b.dataset.id; histF.dia = ""; desenhar(); document.querySelector(".hist-resultado")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
  histObsLimpar() { histF.obs = ""; desenhar(); },
  histObsPer(b) { histF.obsPer = b.dataset.per; desenhar(); },
  // Copia as presenças (e, se marcado, as observações) de outro dia para a chamada aberta.
  copiarChamada() {
    const de = document.getElementById("copiaDe")?.value;
    const comObs = document.getElementById("copiaObs")?.checked;
    const t = turma();
    const src = E.chamadas[t.id]?.[de];
    if (!src) return;
    const c = chamadaDe(E, t.id, dia);
    c.r = {};
    for (const a of t.alunos) {
      if (a.ativo === false) continue;
      const r = src.r[a.id];
      const p = !!r?.p;
      c.r[a.id] = comObs && r ? { p, f: !!r.f, o: r.o || "", n: r.n || "" } : { p, f: p, o: "", n: "" };
    }
    delete c.iniciada; delete c.semAula;
    guardar(); desenhar();
    avisar(`Chamada de ${dataBR(de).slice(0, 5)} copiada. Ajuste o que for diferente.`);
  },
  semChamadaVarios(b) {
    const t = turma();
    for (const d of b.dataset.dias.split(",")) {
      const c = chamadaDe(E, t.id, d);
      if (teveChamada(c)) continue;
      c.semAula = true; c.r = {}; delete c.iniciada;
    }
    guardar(); desenhar();
    avisar("Dias marcados sem chamada.");
  },
  histTipo(b) { histF.tipo = b.dataset.tipo; desenhar(); },
  histCalMes(b) {
    const [a, m] = (histF.mes || (histF.dia || hojeISO()).slice(0, 7)).split("-").map(Number);
    const d = new Date(a, m - 1 + Number(b.dataset.n), 1);
    histF.mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    desenhar();
  },
  async excluirChamada(b) {
    const d = b.dataset.dia;
    const [, m, dd] = d.split("-");
    if (!(await confirmar(`Excluir a chamada de ${dd}/${m}? Presenças, observações e mensagens do dia serão excluídas. Esta ação não pode ser desfeita.`, "Excluir"))) return;
    delete E.chamadas[turma().id]?.[d];
    abertosHist.delete(d);
    guardar(); desenhar(); avisar("Chamada excluída.");
  },
  // Diário (estrutura do diário de classe), para imprimir ou salvar em PDF.
  baixarDiarioDia(b) {
    const r = diarioDia({ E, turmaId: turma().id, dia: b.dataset.dia, escola: Provas.dadosParaCopia()?.escola || "", ajusta: (x) => efetivos(E, x), hoje: hojeISO() });
    baixarArquivo(r.nome, r.html, "text/html");
    avisar("Diário baixado.");
  },
  baixarDiarioMes(b) {
    const r = diarioMes({ E, turmaId: turma().id, mes: b.dataset.mes, escola: Provas.dadosParaCopia()?.escola || "", ajusta: (x) => efetivos(E, x), hoje: hojeISO() });
    baixarArquivo(r.nome, r.html, "text/html");
    avisar("Diário do mês baixado.");
  },
  async apagarMsgsDia(b) {
    const d = b.dataset.dia;
    const [, m, dd] = d.split("-");
    if (!(await confirmar(`Apagar as mensagens não enviadas de ${dd}/${m}? A chamada do dia será mantida.`, "Apagar"))) return;
    chamadaDe(E, turma().id, d).mApagadas = true;
    abertosDias.delete(d);
    guardar(); desenhar(); avisar("Mensagens do dia apagadas.");
  },
  async apagarMsgsTodas(b) {
    const dias = b.dataset.dias.split(",");
    if (!(await confirmar(`Apagar as mensagens não enviadas de ${dias.length} dias anteriores? As chamadas serão mantidas.`, "Apagar todas"))) return;
    for (const d of dias) chamadaDe(E, turma().id, d).mApagadas = true;
    abertosDias.clear();
    guardar(); desenhar(); avisar("Mensagens anteriores apagadas.");
  },
  copiar(b) { copiar(document.getElementById(b.dataset.alvo).value); },
  compartilhar(b) {
    navigator.share({ text: document.getElementById(b.dataset.alvo).value }).catch(() => {});
  },
  refazer(b) {
    const m = chamadaDe(E, turma().id, diaDo(b)).m[b.dataset.id];
    if (m) delete m.t;
    guardar(); desenhar();
  },
  refazerGeral() { chamadaDe(E, turma().id, dia).g = null; guardar(); desenhar(); },

  adicionar() {
    const el = document.getElementById("novosAlunos");
    const novos = linhas(el.value);
    if (!novos.length) return el.focus();
    turma().alunos.push(...novos.map((n) => ({ id: novoId(), nome: n, ativo: true })));
    el.value = "";
    guardar(); desenhar();
    avisar(novos.length === 1 ? "Aluno adicionado." : `${novos.length} alunos adicionados.`);
  },
  async tirar(b) {
    const a = turma().alunos.find((x) => x.id === b.dataset.id);
    if (!(await confirmar(`Remover ${a.nome} da turma? As chamadas anteriores serão mantidas, e o aluno poderá voltar à turma.`, "Remover"))) return;
    a.ativo = false;
    guardar(); desenhar();
  },
  voltar(b) {
    turma().alunos.find((x) => x.id === b.dataset.id).ativo = true;
    guardar(); desenhar();
  },
  novaObs() {
    E.obs.push("Nova observação");
    guardar(); desenhar();
    const el = document.getElementById(`ob-${E.obs.length - 1}`);
    el?.focus(); el?.select();
  },
  novoModelo() {
    E.modelos.push({ id: novoId(), titulo: "", texto: "" });
    guardar(); desenhar();
    document.getElementById(`mt-${E.modelos.length - 1}`)?.focus();
  },
  async tirarModelo(b) {
    const m = E.modelos[Number(b.dataset.i)];
    if (!m) return;
    if ((m.titulo.trim() || m.texto.trim()) && !(await confirmar(`Apagar a mensagem pronta "${m.titulo.trim() || "sem nome"}"?`, "Apagar"))) return;
    E.modelos.splice(Number(b.dataset.i), 1);
    guardar(); desenhar();
  },
  tirarObs(b) {
    E.obs.splice(Number(b.dataset.i), 1);
    guardar(); desenhar();
  },
  novaTurma() {
    const t = { id: novoId(), nome: "Nova turma", alunos: [] };
    E.turmas.push(t);
    E.turmaAtual = t.id;
    guardar(); desenhar();
    const el = document.getElementById("turmaNome");
    el?.focus(); el?.select();
  },
  async excluirTurma() {
    const t = turma();
    if (!(await confirmar(`Excluir a turma ${t.nome} e todas as chamadas? Esta ação não pode ser desfeita.`, "Excluir turma"))) return;
    E.turmas = E.turmas.filter((x) => x.id !== t.id);
    delete E.chamadas[t.id];
    E.turmaAtual = E.turmas[0]?.id ?? null;
    guardar(); desenhar();
  },
  perMover(b) { perRef = moverPeriodo(E.aj.periodo, perRef, Number(b.dataset.n)); desenhar(); },
  copiarFicha(b) {
    const t = turma(), al = t.alunos.find((x) => x.id === b.dataset.id), p = per();
    copiar(textoFicha({ aluno: al, turma: t.nome, periodo: p, ficha: fichaAluno(E.chamadas[t.id], al, p.de, p.ate, (r) => efetivos(E, r)) }));
  },
  baixarRelatorio(b) {
    const alcance = b.dataset.alcance || rel.alcance;
    const alunoId = b.dataset.id || rel.aluno;
    if (alcance === "aluno" && !alunoId) { avisar("Selecione um aluno."); document.getElementById("relAluno")?.focus(); return; }
    const r = relatorio({ E, alcance, turmaId: turma().id, alunoId, p: per(), ajusta: (x) => efetivos(E, x), hoje: hojeISO() });
    baixarArquivo(r.nome, r.html, "text/html");
    avisar("Relatório baixado.");
  },
  textosOriginais(b) {
    E.aj[b.dataset.qual] = structuredClone(padroesAjustes()[b.dataset.qual]);
    guardar(); desenhar();
    avisar("Textos originais restaurados.");
  },
  async apagarTudo() {
    if (!(await confirmar("Apagar todos os dados deste aparelho (turmas, alunos, chamadas, ajustes e provas)? Esta ação não pode ser desfeita. Baixe uma cópia de segurança antes, se necessário.", "Apagar tudo"))) return;
    E = vazio();
    guardar(); aplicarAparencia();
    await Provas.apagarProvas();
    location.hash = "";
    desenhar();
    avisar("Dados apagados.");
  },
  async baixar() {
    const r = await salvarCopia(`controle-de-classe-${hojeISO()}.json`, JSON.stringify({ ...E, provas: Provas.dadosParaCopia() }, null, 1));
    if (r === "cancelado") return;
    E.aj.ultimoBackup = hojeISO();
    guardar();
    desenhar();
    avisar(r === "compartilhado" ? "Cópia salva." : "Cópia baixada. Guarde no Drive ou no e-mail.");
  },
};

function baixarArquivo(nome, texto, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo + ";charset=utf-8" }));
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const linhas = (txt) => nomesDaLista(txt);

// ---------- Eventos ----------
const naChamada = () => document.body.dataset.area === "classe";
app.addEventListener("click", (e) => {
  if (!naChamada()) return;
  const b = e.target.closest("[data-acao]");
  if (b && acoes[b.dataset.acao]) acoes[b.dataset.acao](b, e);
});

// Ajustes: lembra quais partes estão abertas (o "toggle" não sobe, por isso a captura).
app.addEventListener("toggle", (e) => {
  const d = e.target;
  if (d.dataset?.secao) d.open ? abertos.add(d.dataset.secao) : abertos.delete(d.dataset.secao);
  if (d.dataset?.hist) d.open ? abertosHist.add(d.dataset.hist) : abertosHist.delete(d.dataset.hist);
  if (d.dataset?.dpend) d.open ? abertosDias.add(d.dataset.dpend) : abertosDias.delete(d.dataset.dpend);
}, true);

// Caixinhas e menus: muda o registro e redesenha (para atualizar o placar).
app.addEventListener("change", (e) => {
  if (!naChamada()) return;
  const el = e.target;
  if (el.id === "data") { dia = el.value || hojeISO(); desenhar(); return; }
  if (el.id === "histAluno") { histF.aluno = el.value; histF.dia = ""; histF.tipo = "marcas"; desenhar(); return; }
  if (el.id === "histObs") { histF.obs = el.value; histF.dia = ""; desenhar(); return; }
  if (el.id === "incluirFaltas") { chamadaDe(E, turma().id, dia).faltas = el.checked; guardar(); desenhar(); return; }
  if (el.dataset.aj) {
    E.aj[el.dataset.aj] = el.type === "checkbox" ? el.checked : /^(lembrarBackup|inicioLetivo|avisoSeguidas)$/.test(el.dataset.aj) ? Number(el.value) : el.value;
    guardar(); return;
  }
  if (el.dataset.modelo && (el.type === "checkbox" || el.tagName === "SELECT")) {
    const [a, k] = el.dataset.modelo.split(".");
    E.aj[a][k] = el.type === "checkbox" ? el.checked : el.value;
    guardar(); atualizarPrevia(); return;
  }
  if (el.id === "mpModelo") { mp.modelo = el.value; desenhar(); return; }
  if (el.id === "mpPara") { mp.para = el.value; desenhar(); return; }
  if (el.name === "relAlcance") { rel.alcance = el.value; desenhar(); return; }
  if (el.id === "relAluno") { rel.aluno = el.value; return; }
  if (el.name === "perTipo") { E.aj.periodo = el.value; guardar(); desenhar(); return; }
  if (el.id === "perDe" || el.id === "perAte") { perOutro[el.id === "perDe" ? "de" : "ate"] = el.value; desenhar(); return; }
  if (el.name === "ajTema" || el.name === "ajLetra") {
    E.aj[el.name === "ajTema" ? "tema" : "letra"] = el.value;
    guardar(); aplicarAparencia(); return;
  }
  if (el.dataset.env) {
    const c = chamadaDe(E, turma().id, diaDo(el));
    (c.m[el.dataset.env] ??= {}).env = el.checked;
    guardar(); desenhar(); return;
  }
  const linha = el.closest(".linha");
  if (!linha) return;
  const r = reg(linha.dataset.id);
  const campo = el.dataset.campo;
  if (campo === "p") {
    r.p = el.checked;
    if (!r.p) Object.assign(r, { f: false, o: "", n: "" }); // faltou: limpa o resto
    else r.f = !OBS_FIXAS.includes(r.o); // presente: fez, até marcar "Não fez o dever"
  } else if (campo === "nf") {
    r.f = !el.checked;
    r.p = true;
    if (r.f && OBS_FIXAS.includes(r.o)) r.o = ""; // desmarcou "não fez": tira "não fez"/"incompleto"
    if (!r.f && !r.o) r.o = NAO_FEZ; // marcou "não fez": já põe a observação (dá para trocar)
  } else if (campo === "o") {
    r.o = el.value;
    r.p = true;
    if (OBS_FIXAS.includes(r.o)) r.f = false;
    else if (!r.o) r.f = true; // tirou a observação: volta a "fez"
    if (r.o === OUTRA) setTimeout(() => document.getElementById(`n-${linha.dataset.id}`)?.focus());
  } else return; // texto ("n") já foi guardado no "input"; redesenhar aqui engoliria o próximo toque

  guardar(); desenhar();
});

// Campos de texto: guarda enquanto digita, sem redesenhar (senão o teclado fecha).
app.addEventListener("input", (e) => {
  if (e.target.id === "cfgAlunos") {                // mostra quantos alunos o app entendeu
    const n = linhas(e.target.value);
    const el = document.getElementById("cfgContagem");
    if (el) el.textContent = n.length ? `${n.length} ${n.length === 1 ? "aluno" : "alunos"}: ${n.slice(0, 3).join(", ")}${n.length > 3 ? "..." : ""}` : "Um nome por linha ou separados por vírgula.";
    return;
  }
  if (!naChamada()) return;
  const el = e.target;
  const c = () => chamadaDe(E, turma().id, dia);
  if (el.id === "busca") {
    busca = el.value;
    let algum = false;
    for (const l of document.querySelectorAll("#lista .linha")) {
      const nome = l.querySelector(".nome").textContent;
      const ok = !busca || semAcento(nome).includes(semAcento(busca));
      l.classList.toggle("escondida", !ok);
      algum ||= ok;
    }
    document.querySelector(".sem-resultado").hidden = algum;
    return;
  }
  if (el.dataset.campo === "n") reg(el.closest(".linha").dataset.id).n = el.value;
  else if (el.dataset.msg) { (chamadaDe(E, turma().id, diaDo(el)).m[el.dataset.msg] ??= {}).t = el.value; crescer(el); }
  else if (el.id === "geral") { c().g = el.value; crescer(el); }
  else if (el.dataset.aluno) turma().alunos.find((a) => a.id === el.dataset.aluno).nome = el.value;
  else if (el.dataset.obs) E.obs[Number(el.dataset.obs)] = el.value;
  else if (el.dataset.mtitulo) E.modelos[Number(el.dataset.mtitulo)].titulo = el.value;
  else if (el.dataset.mtexto) { E.modelos[Number(el.dataset.mtexto)].texto = el.value; crescer(el); }
  else if (el.id === "mp-texto" || el.id?.startsWith("mp-")) { crescer(el); return; }
  else if (el.id === "turmaNome") { turma().nome = el.value; atualizarSeletor(); }
  else if (el.id === "professora") { E.professora = el.value; atualizarPrevia(); }
  else if (el.dataset.fechoobs !== undefined) {
    (E.aj.familia.porObs ??= {})[el.dataset.fechoobs] = el.value;
    atualizarPrevia();
  } else if (el.dataset.modelo && el.tagName !== "SELECT" && el.type !== "checkbox") {
    const [a, k] = el.dataset.modelo.split(".");
    E.aj[a][k] = el.value;
    atualizarPrevia();
  } else return;
  guardar();
});

function atualizarPrevia() {
  const p = document.getElementById("previaFamilia");
  if (p) p.textContent = previaFamilia(E);
}

function atualizarSeletor() {
  const op = document.querySelector(`#turmaSel option[value="${turma().id}"]`);
  if (op) op.textContent = turma().nome;
}

document.getElementById("turmaSel").addEventListener("change", (e) => {
  E.turmaAtual = e.target.value;
  histF = { ...HIST_VAZIO };
  guardar(); desenhar();
});

// Restaurar backup (o campo de arquivo fica fora das telas, no index.html).
document.getElementById("arquivoBackup").addEventListener("change", async (e) => {
  const arq = e.target.files[0];
  e.target.value = "";
  if (!arq) return;
  try {
    const lido = JSON.parse(await arq.text());
    // Cópia só das provas (do app antigo "Prova Adaptada"): restaura só a parte Provas.
    if (lido && !Array.isArray(lido.turmas) && Array.isArray(lido.provas)) {
      if (!(await confirmar(`Substituir as provas deste aparelho pelas da cópia (${lido.provas.length} prova(s))? A Chamada não será alterada.`, "Restaurar"))) return;
      await Provas.restaurarCopia(lido); avisar("Provas restauradas."); location.hash = "#provas"; return;
    }
    const provasDaCopia = lido?.provas && !Array.isArray(lido.provas) ? lido.provas : null;
    if (lido) delete lido.provas;
    const novo = normalizar(lido);
    const n = novo.turmas.reduce((s, t) => s + t.alunos.length, 0);
    const msg = E.turmas.length
      ? `Substituir os dados deste aparelho pela cópia de segurança (${novo.turmas.length} turma(s), ${n} alunos)? Os dados atuais serão substituídos.`
      : `Restaurar ${novo.turmas.length} turma(s) com ${n} alunos?`;
    if (!(await confirmar(msg, "Restaurar"))) return;
    E = novo;
    guardar(); aplicarAparencia();
    if (provasDaCopia) await Provas.restaurarCopia(provasDaCopia);
    location.hash = "#inicio";
    desenhar();
    avisar("Cópia de segurança restaurada.");
  } catch (err) {
    avisar(err.message.startsWith("Esse") ? err.message : "Não foi possível ler o arquivo.");
  }
});

addEventListener("hashchange", () => {
  busca = "";                                              // saiu da tela: limpa a busca
  if (Provas.ehLinkDeVolta()) return Provas.receberDoEndereco(); // link da direção/aluno caiu no app já aberto
  desenhar();
});

// Voltou para o app no dia seguinte (ele ficou aberto)? Pula para o novo "hoje".
let hojeVisto = hojeISO();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  const h = hojeISO();
  if (h !== hojeVisto) {
    if (dia === hojeVisto) dia = h;
    hojeVisto = h;
    const ativo = document.activeElement;
    if (!ativo || !/INPUT|TEXTAREA|SELECT/.test(ativo.tagName)) desenhar();
  }
});

if (navigator.share) document.body.classList.add("pode-compartilhar");
// Fontes do Google só para a professora: na tela do aluno (link #p=) nada é baixado de fora.
if (!location.hash.startsWith("#p=")) {
  for (const [rel, href, cross] of [["preconnect", "https://fonts.googleapis.com"], ["preconnect", "https://fonts.gstatic.com", true],
    ["stylesheet", "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;800&family=Nunito:wght@400;600;700&display=swap"]]) {
    const l = document.createElement("link"); l.rel = rel; l.href = href; if (cross) l.crossOrigin = "";
    document.head.append(l);
  }
}

aplicarAparencia();
pedirPermanencia();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

Provas.iniciar({ turma: () => (E.turmas.length ? turma() : null), professora: () => E.professora })
  .then((jaDesenhou) => { if (!jaDesenhou) desenhar(); });
