// app.js — liga tudo: guarda o estado, escolhe a tela pelo endereço (#chamada,
// #mensagens, #turma) e reage aos toques. As telas são desenhadas pelo telas.js.

import { carregar, salvar, vazio, hojeISO, novoId, chamadaDe, normalizar } from "./dados.js";
import { telaConfig, telaChamada, telaMensagens, telaTurma, esc } from "./telas.js";
import { OUTRA, OBS_FIXAS } from "./textos.js";

let E = carregar() || vazio();
let dia = hojeISO();
const app = document.getElementById("app");
const TELAS = ["chamada", "mensagens", "turma"];

const turma = () => E.turmas.find((t) => t.id === E.turmaAtual) || E.turmas[0];
const telaAtual = () => {
  if (!E.turmas.length) return "config";
  const h = location.hash.slice(1);
  return TELAS.includes(h) ? h : "chamada";
};

function guardar() {
  if (!salvar(E)) avisar("Não consegui salvar neste aparelho. Baixe uma cópia de segurança.");
}

// ---------- Desenhar ----------
function desenhar() {
  const foco = document.activeElement?.id;
  const tela = telaAtual();
  const t = turma();
  const hoje = hojeISO();
  document.body.dataset.tela = tela;
  document.querySelectorAll("nav a").forEach((a) => a.setAttribute("aria-current", a.hash === "#" + tela ? "page" : "false"));

  const sel = document.getElementById("turmaSel");
  sel.innerHTML = E.turmas.map((x) => `<option value="${x.id}"${x.id === t?.id ? " selected" : ""}>${esc(x.nome)}</option>`).join("");

  app.innerHTML =
    tela === "config" ? telaConfig(E) :
    tela === "chamada" ? telaChamada(E, t, dia, hoje) :
    tela === "mensagens" ? telaMensagens(E, t, dia, hoje) :
    telaTurma(E, t);
  document.querySelectorAll(".msg textarea, .geral textarea").forEach(crescer);
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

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
  avisar("Copiado! Agora é só colar no ClassApp.");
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
    location.hash = alunos.length ? "#chamada" : "#turma";
    desenhar();
  },
  irDia(b) { dia = b.dataset.dia; desenhar(); },
  todosPresentes() {
    for (const a of turma().alunos) if (a.ativo !== false) reg(a.id).p = true;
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
  copiar(b) { copiar(document.getElementById(b.dataset.alvo).value); },
  compartilhar(b) {
    navigator.share({ text: document.getElementById(b.dataset.alvo).value }).catch(() => {});
  },
  refazer(b) {
    const m = chamadaDe(E, turma().id, dia).m[b.dataset.id];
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
    if (!(await confirmar(`Tirar ${a.nome} da turma? As chamadas antigas continuam guardadas e dá para trazer de volta.`, "Tirar da turma"))) return;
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
    if (!(await confirmar(`Excluir a turma ${t.nome} e todas as chamadas dela? Isso não tem volta.`, "Excluir turma"))) return;
    E.turmas = E.turmas.filter((x) => x.id !== t.id);
    delete E.chamadas[t.id];
    E.turmaAtual = E.turmas[0]?.id ?? null;
    guardar(); desenhar();
  },
  baixar() {
    const blob = new Blob([JSON.stringify(E, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `controle-de-classe-${hojeISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
};

const linhas = (txt) => txt.split(/\r?\n/).map((s) => s.replace(/^\s*\d+[.)-]?\s+/, "").trim()).filter(Boolean);

// ---------- Eventos ----------
app.addEventListener("click", (e) => {
  const b = e.target.closest("[data-acao]");
  if (b && acoes[b.dataset.acao]) acoes[b.dataset.acao](b, e);
});

// Caixinhas e menus: muda o registro e redesenha (para atualizar o placar).
app.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "data") { dia = el.value || hojeISO(); desenhar(); return; }
  if (el.id === "incluirFaltas") { chamadaDe(E, turma().id, dia).faltas = el.checked; guardar(); desenhar(); return; }
  if (el.dataset.env) {
    const c = chamadaDe(E, turma().id, dia);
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
  } else if (campo === "f") {
    r.f = el.checked;
    r.p = true;
    if (r.f && OBS_FIXAS.includes(r.o)) r.o = ""; // marcou que fez: tira "não fez"/"incompleto"
  } else if (campo === "o") {
    r.o = el.value;
    r.p = true;
    if (OBS_FIXAS.includes(r.o)) r.f = false;
    if (r.o === OUTRA) setTimeout(() => document.getElementById(`n-${linha.dataset.id}`)?.focus());
  } else return; // texto ("n") já foi guardado no "input"; redesenhar aqui engoliria o próximo toque

  guardar(); desenhar();
});

// Campos de texto: guarda enquanto digita, sem redesenhar (senão o teclado fecha).
app.addEventListener("input", (e) => {
  const el = e.target;
  const c = () => chamadaDe(E, turma().id, dia);
  if (el.dataset.campo === "n") reg(el.closest(".linha").dataset.id).n = el.value;
  else if (el.dataset.msg) { (c().m[el.dataset.msg] ??= {}).t = el.value; crescer(el); }
  else if (el.id === "geral") { c().g = el.value; crescer(el); }
  else if (el.dataset.aluno) turma().alunos.find((a) => a.id === el.dataset.aluno).nome = el.value;
  else if (el.dataset.obs) E.obs[Number(el.dataset.obs)] = el.value;
  else if (el.id === "turmaNome") { turma().nome = el.value; atualizarSeletor(); }
  else if (el.id === "professora") E.professora = el.value;
  else return;
  guardar();
});

function atualizarSeletor() {
  const op = document.querySelector(`#turmaSel option[value="${turma().id}"]`);
  if (op) op.textContent = turma().nome;
}

document.getElementById("turmaSel").addEventListener("change", (e) => {
  E.turmaAtual = e.target.value;
  guardar(); desenhar();
});

// Restaurar backup (o campo de arquivo fica fora das telas, no index.html).
document.getElementById("arquivoBackup").addEventListener("change", async (e) => {
  const arq = e.target.files[0];
  e.target.value = "";
  if (!arq) return;
  try {
    const novo = normalizar(JSON.parse(await arq.text()));
    const n = novo.turmas.reduce((s, t) => s + t.alunos.length, 0);
    const msg = E.turmas.length
      ? `Trocar os dados deste aparelho pela cópia de segurança (${novo.turmas.length} turma(s), ${n} alunos)? O que está aqui agora será substituído.`
      : `Restaurar ${novo.turmas.length} turma(s) com ${n} alunos?`;
    if (!(await confirmar(msg, "Restaurar"))) return;
    E = novo;
    guardar();
    location.hash = "#chamada";
    desenhar();
    avisar("Cópia de segurança restaurada.");
  } catch (err) {
    avisar(err.message.startsWith("Esse") ? err.message : "Não consegui ler esse arquivo.");
  }
});

addEventListener("hashchange", desenhar);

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
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

desenhar();
