// aluno.js — modo aluno no tablet: uma questão por tela, o app lê em voz alta (questão e
// opções, pela cor quando "cores" está ligado), o aluno toca na opção. Para quem não
// consegue escrever, a resposta aberta pode ser gravada falando.
// Sem cronômetro, sem nota, sem "certo/errado" na hora. As respostas ficam só na memória
// (somem ao sair): a professora vê no fim.
// TRAVA: depois de "Começar", o aluno não sai da prova: sem botão de sair, tela cheia,
// "voltar" do navegador não funciona. Só a professora sai: segura o canto de cima à
// esquerda por 3 segundos (e digita a senha, se tiver uma em Ajustes).
// O botão de início / troca de apps só o sistema trava (Acesso Guiado / Fixar app).
// MODO LINK (prova aberta por um link que a professora mandou): sem nenhuma opção para o
// aluno mudar; o progresso fica guardado no aparelho (se a página recarregar, volta de
// onde parou, ainda travada); no fim, "Enviar para a professora" manda as respostas.

import { icone } from "./icones.js";
import { CORES } from "./adaptacoes.js";
import { esc } from "./papel.js";
import { codificar } from "./link.js";

const txt = (l) => l.map((p) => p.t).join("");
const html = (l) => l.map((p) => (p.b ? `<b>${esc(p.t)}</b>` : esc(p.t))).join("");
const L = (aj, x) => (aj.caixaAlta ? x.toUpperCase() : x);

let S = null;      // { m, raiz, sair, op, hash, i, resp, ler, fim, verResp, gravando, travado, porta, pin }
const SEGURAR_MS = 3000;

// ---------- voz ----------
// Cuidados de celular:
// - iPhone/iPad só deixam falar depois de um toque: o 1º toque ("Começar", "Ouvir")
//   "destrava" a voz falando algo vazio na hora do toque.
// - cancel() seguido de speak() na mesma hora faz o Android e o iPhone engolirem a fala:
//   espera um pouquinho depois de cancelar.
// - Texto longo numa fala só costuma ser cortado: vai em pedaços (frase a frase).
// - As vozes chegam atrasadas no Android: escolhe a voz na hora de falar.
const temVoz = () => "speechSynthesis" in globalThis && "SpeechSynthesisUtterance" in globalThis;

// Qual aparelho: as dicas de voz e de trava mudam (iPhone/iPad, Android/Samsung, computador).
export function aparelho() {
  const ua = navigator.userAgent || "";
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const inApp = /WhatsApp|FBAN|FBAV|Instagram|Line\//i.test(ua) || (android && /; wv\)/.test(ua));
  return { tipo: ios ? "ios" : android ? "android" : "pc", inApp, samsung: /Samsung|SM-/i.test(ua) };
}
const DICA_VOZ = {
  ios: "Sem som? Tire o iPhone do modo silencioso (chave do lado) e aumente o volume. Se abriu pelo WhatsApp: toque nos 3 pontinhos ou no ícone da bússola e escolha \"Abrir no Safari\".",
  android: "Sem som? Aumente o volume de mídia. Se continuar: Configurações > Gerenciamento geral > Conversão de texto em voz > baixe a voz em Português (Brasil).",
  pc: "Sem som? Confira o volume e a caixa de som/fone. Use o navegador atualizado (Safari, Chrome ou Edge).",
};
let semVozPt = false;
function conferirVozes() {
  if (!temVoz()) return;
  const vs = speechSynthesis.getVoices();
  semVozPt = vs.length > 0 && !vs.some((v) => /^pt/i.test(v.lang));
}
function voz() {
  const vs = speechSynthesis.getVoices();
  return vs.find((v) => /^pt[-_]br/i.test(v.lang)) || vs.find((v) => /^pt/i.test(v.lang)) || null;
}
if (temVoz()) { conferirVozes(); speechSynthesis.addEventListener?.("voiceschanged", conferirVozes); }

// Aviso quando a voz não sai (o adulto vê e resolve).
function avisoVoz(texto) {
  const modo = S?.raiz.querySelector(".modo");
  if (!modo) return;
  let el = modo.querySelector(".aviso-voz");
  if (!texto) { el?.remove(); return; }
  if (!el) { el = document.createElement("button"); el.className = "aviso-voz"; el.dataset.a = "fechar-aviso-voz"; modo.append(el); }
  el.textContent = texto;
}
// O iPhone só libera a voz se a fala COMEÇAR dentro do toque: nada de setTimeout antes
// do 1º speak, e nunca cancelar a fala muda de destrave (cancelar = continua travado).
let vozLiberada = false, destravando = false;
const falasVivas = [];   // o Chrome perde a fala se o objeto for coletado da memória antes de tocar
function guardarFala(u) { falasVivas.push(u); if (falasVivas.length > 40) falasVivas.shift(); return u; }
// iPhone: a voz de site obedece à chave do silencioso. Pedir a sessão de áudio "playback"
// (Safari 17+) e tocar um som mudo de <audio> dentro do toque faz a voz sair como a de um vídeo.
let somMudo = null;
function audioDeMidia() {
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* sem suporte */ }
  try {
    if (!somMudo) {
      const n = 4410, b = new Uint8Array(44 + n * 2), v = new DataView(b.buffer);   // 0,1 s de silêncio (WAV)
      const str = (o, t) => [...t].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
      str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true);
      v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true); v.setUint32(28, 88200, true);
      v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
      somMudo = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" })));
      somMudo.setAttribute("playsinline", ""); somMudo.preload = "auto";
    }
    somMudo.currentTime = 0;
    somMudo.play()?.catch?.(() => {});
  } catch { /* ok */ }
}
function liberarVoz() {
  if (aparelho().tipo === "ios" && !(temVoz() && speechSynthesis.speaking)) audioDeMidia();   // não atropela fala em curso
  if (vozLiberada || !temVoz()) return;
  const u = guardarFala(new SpeechSynthesisUtterance("."));
  u.volume = 0; u.lang = "pt-BR";
  destravando = true;
  u.onend = u.onerror = () => { destravando = false; };
  speechSynthesis.speak(u);
  vozLiberada = true;
}
function calar() { marcarLendo(null); try { if (temVoz() && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel(); } catch { /* sem voz */ } }
// Destaca na tela o trecho que a voz está lendo (enunciado, cada opção, cada frase).
function marcarLendo(alvo) {
  if (!S) return;
  S.raiz.querySelectorAll(".lendo").forEach((el) => el.classList.remove("lendo"));
  const el = alvo && S.raiz.querySelector(alvo);
  if (el) { el.classList.add("lendo"); el.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }
}
let vezFala = 0;
// t: texto, ou lista de { t, alvo } (alvo = seletor do trecho na tela, para destacar).
function falar(t) {
  if (!temVoz()) { avisoVoz("Este navegador não tem leitura em voz alta. " + (aparelho().tipo === "ios" ? "Abra no Safari." : "Abra no Chrome.")); return; }
  // Ocupado de verdade só se estiver falando outra coisa (a fala muda do destrave pode ficar na fila).
  const ocupado = !destravando && (speechSynthesis.speaking || speechSynthesis.pending);
  if (ocupado) calar();
  const minha = ++vezFala;
  const partes = typeof t === "string" ? [{ t }] : t;
  const pedacos = partes.flatMap(({ t: x, alvo }) => x.toLocaleLowerCase("pt-BR")   // caixa alta às vezes é soletrada
    .split(/(?<=[.?!])\s+/).flatMap((f) => f.match(/.{1,180}(\s|$)/g) || [f]).map((f) => f.trim()).filter(Boolean).map((f) => ({ f, alvo })));
  const vel = Number(S?.m.aj.vozVel) || 0.9;
  const tocar = () => {
    if (minha !== vezFala) return;                               // já pediram outra fala
    try { speechSynthesis.resume(); } catch { /* ok */ }
    const v = voz();
    let comecou = false;
    pedacos.forEach(({ f: p, alvo }, k) => {
      const u = guardarFala(new SpeechSynthesisUtterance(p));
      u.lang = "pt-BR"; u.rate = vel;
      u.addEventListener("start", () => { if (minha === vezFala) marcarLendo(alvo); });
      if (k === pedacos.length - 1) u.addEventListener("end", () => { if (minha === vezFala) marcarLendo(null); });
      if (v) u.voice = v;
      if (k === 0) { u.onstart = () => { comecou = true; avisoVoz(""); }; u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") avisoVoz(DICA_VOZ[aparelho().tipo]); }; }
      speechSynthesis.speak(u);
    });
    setTimeout(() => { if (!comecou && minha === vezFala) avisoVoz((semVozPt ? "Este aparelho não tem voz em português. " : "") + DICA_VOZ[aparelho().tipo]); }, 3000);
  };
  // Livre: fala JÁ, ainda dentro do toque. Ocupado: o cancel() precisa de um respiro antes.
  if (ocupado) setTimeout(tocar, 150); else tocar();
}
// A voz fala a letra E a cor: "Opção A, azul".
const nomeOpcao = (a) => `Opção ${a.letra.toUpperCase()}${a.cor ? `, ${a.cor.nome}` : ""}`;
export const textoDaQuestao = (q) => textoQuestao(q);
const semPonto = (t) => t.replace(/[.;:\s]+$/, "");
// A questão em trechos, cada um com o pedaço da tela que deve ficar destacado.
export function partesDaQuestao(q, soPergunta = false) {
  const p = [{ t: `Questão ${q.numero}. ${q.linhas.map(txt).join(" ")}`, alvo: ".modo-enun" }];
  q.imagens.forEach((im, k) => { if (im.desc) p.push({ t: `Imagem: ${semPonto(im.desc)}.`, alvo: `.modo-img[data-i="${k}"]` }); });
  if (soPergunta) return p;
  q.alternativas.forEach((a, k) => p.push({ t: `${nomeOpcao(a)}: ${semPonto(a.linhas.map(txt).join(" "))}.`, alvo: `.opcao[data-k="${k}"]` }));
  q.itensVF.forEach((v, k) => p.push({ t: `Frase ${k + 1}: ${semPonto(v.linhas.map(txt).join(" "))}. Verdadeiro ou falso?`, alvo: `.vf-linha[data-vf="${k}"]` }));
  q.itens.forEach((it) => p.push({ t: `Item ${it.letra}: ${it.linhas.map(txt).join(" ")}`, alvo: `.item[data-item="${it.letra}"]` }));
  return p;
}
function textoQuestao(q) { return partesDaQuestao(q).map((x) => x.t).join(" "); }

// ---------- abrir / sair ----------
// op: { conferir(pin) -> Promise<bool>, temSenha, link, ler, apelido, chave (para guardar o progresso) }
export function abrirModo(raiz, m, sair, op = {}) {
  fecharModo();
  S = { m, raiz, sair, op, hash: location.hash, i: -1, resp: {}, ler: op.ler ?? true, fim: false, verResp: false, gravando: null, travado: false, porta: null, pin: "", saidas: [], bloqueada: false, pausas: [], pausa: null, codigo: "" };
  raiz.addEventListener("click", clique);
  raiz.addEventListener("input", digitar);
  raiz.addEventListener("pointerdown", segurar);
  const salvo = op.chave && (() => { try { return JSON.parse(localStorage.getItem(op.chave)); } catch { return null; } })();
  if (salvo?.travado) {                       // fechou/recarregou no meio da prova: volta BLOQUEADA
    S.resp = salvo.resp || {}; S.i = salvo.i ?? 0; S.fim = !!salvo.fim; S.saidas = salvo.saidas || []; S.erros = salvo.erros || 0; S.esperaAte = salvo.esperaAte || 0; S.pausas = salvo.pausas || []; S.enviado = !!salvo.enviado;
    travar();
    if (!salvo.bloqueada) S.saidas.push({ quando: Date.now(), como: "fechou ou recarregou a página" });
    bloquear();
  }
  desenhar();
  atualizarCodigo();
}

// Progresso no aparelho (só no modo link; os áudios não dá para guardar).
function guardarProgresso() {
  if (!S?.op.chave) return;
  const resp = Object.fromEntries(Object.entries(S.resp).map(([k, r]) => [k, { alt: r.alt, vf: r.vf, texto: r.texto, audios: {} }]));
  try { localStorage.setItem(S.op.chave, JSON.stringify({ i: S.i, fim: S.fim, travado: S.travado, resp, saidas: S.saidas, bloqueada: S.bloqueada, erros: S.erros || 0, esperaAte: S.esperaAte || 0, pausas: S.pausas, enviado: !!S.enviado })); } catch { /* cheio */ }
  atualizarCodigo();
}

// O código da resposta (#r=...) fica sempre pronto: o "compartilhar" do iPhone precisa
// acontecer na hora do toque, sem esperar a compressão.
export function respostaParaProfessora() {
  return {
    v: 1, e: S.op.envio, ap: S.op.apelido || "", em: Date.now(), fim: S.fim,
    q: questoes().map((q) => {
      const r = S.resp[q.id];
      return { a: r?.alt ?? null, vf: q.itensVF.map((_, k) => r?.vf?.[k] || null), t: r?.texto || {}, au: Object.keys(r?.audios || {}) };
    }),
    s: S.saidas.map((x) => ({ q: x.quando, c: x.como })),
    p: S.pausas.map((x) => ({ q: x.quando, d: x.d })),
  };
}
function atualizarCodigo() {
  if (!S?.op.envio) return;
  const meu = S;
  codificar(respostaParaProfessora()).then((c) => { if (S === meu) S.codigo = c; }).catch(() => {});
}

// O app pergunta isto antes de trocar de tela: com a prova travada, volta para ela.
export const provaTravada = () => (S?.travado ? S.hash : null);

// ---------- trava ----------
const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement;

// SAIU DA PROVA (trocou de app, minimizou, saiu da tela cheia, fechou): a prova bloqueia
// e só continua com a senha da professora. A saída fica registrada nas respostas.
function bloquear(como) {
  if (!S?.travado || S.ignorarSaida) return;
  if (como && !S.bloqueada) S.saidas.push({ quando: Date.now(), como });
  S.bloqueada = true;
  S.porta = "bloqueada"; S.pin = ""; S.pinErro = false;
  try { speechSynthesis.cancel(); } catch { /* ok */ }
  guardarProgresso();
  desenhar();
}
function saiuDaTela() { if (document.visibilityState === "hidden") bloquear("saiu da tela (trocou de app ou desligou a tela)"); }
function pedirTelaCheia() {
  const el = document.documentElement;
  try { (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {}); } catch { /* iPhone não deixa */ }
}
function sairTelaCheia() {
  try { if (telaCheia()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); } catch { /* ok */ }
}
const naoSair = (e) => { e.preventDefault(); e.returnValue = ""; };
// O Chrome do Android pula entradas de histórico criadas sem toque: por isso a trava
// empilha algumas entradas a cada toque do aluno (com toque elas valem).
let paredes = 0;
function reforcarTrava() {
  if (paredes >= 3) return;
  try { history.pushState({ trava: true }, "", S.hash); paredes++; } catch { /* ok */ }
}
const prenderVoltar = () => {
  if (!S?.travado) return;
  paredes = Math.max(0, paredes - 1);
  history.pushState({ trava: true }, "", S.hash);
};
const semMenu = (e) => { if (S?.travado && !e.target.closest("textarea")) e.preventDefault(); };
function mudouTelaCheia() {
  if (S?.travado && !telaCheia() && S.tinhaTelaCheia && S.porta !== "menu") bloquear("saiu da tela cheia");
  if (telaCheia()) S && (S.tinhaTelaCheia = true);
}
const aoFechar = (e) => {
  if (S?.travado && !S.bloqueada && !S.ignorarSaida) { S.saidas.push({ quando: Date.now(), como: "tentou fechar a página" }); S.bloqueada = true; S.porta = "bloqueada"; guardarProgresso(); desenhar(); }
  naoSair(e);
};

function travar() {
  S.travado = true;
  pedirTelaCheia();
  setTimeout(() => { try { navigator.keyboard?.lock?.(["Escape"])?.catch?.(() => {}); } catch { /* sem suporte */ } }, 300);
  paredes = 0;
  reforcarTrava(); reforcarTrava(); reforcarTrava();
  addEventListener("popstate", prenderVoltar);
  addEventListener("beforeunload", aoFechar);
  document.addEventListener("visibilitychange", saiuDaTela);
  document.addEventListener("contextmenu", semMenu);
  document.addEventListener("fullscreenchange", mudouTelaCheia);
  document.addEventListener("webkitfullscreenchange", mudouTelaCheia);
}
function destravar() {
  if (!S) return;
  S.travado = false;
  try { navigator.keyboard?.unlock?.(); } catch { /* ok */ }
  removeEventListener("popstate", prenderVoltar);
  removeEventListener("beforeunload", aoFechar);
  document.removeEventListener("visibilitychange", saiuDaTela);
  document.removeEventListener("contextmenu", semMenu);
  document.removeEventListener("fullscreenchange", mudouTelaCheia);
  document.removeEventListener("webkitfullscreenchange", mudouTelaCheia);
  sairTelaCheia();
}

// Canto escondido: segurar 3 s abre a porta da professora.
function segurar(e) {
  if (!S?.travado || !e.target.closest(".porta")) return;
  const el = e.target.closest(".porta");
  el.classList.add("segurando");
  const t = setTimeout(() => { if (!S) return; S.porta = S.op.temSenha ? "senha" : "menu"; S.pin = ""; desenhar(); }, SEGURAR_MS);
  const soltar = () => { clearTimeout(t); el.classList.remove("segurando"); };
  el.addEventListener("pointerup", soltar, { once: true });
  el.addEventListener("pointerleave", soltar, { once: true });
  el.addEventListener("pointercancel", soltar, { once: true });
}

// Depois de 5 senhas erradas, espera 30 s; a cada 5 erros seguidos a espera dobra (até 16 min).
// Impede o aluno de ficar chutando senhas de 4 dígitos. Guardado no progresso: recarregar não zera.
export const ESPERA_BASE_MS = 30000;
export function esperaDepoisDeErros(erros) {
  if (!erros || erros % 5) return 0;
  return ESPERA_BASE_MS * 2 ** Math.min(erros / 5 - 1, 5);
}
function segundosDeEspera() { return Math.max(0, Math.ceil(((S.esperaAte || 0) - Date.now()) / 1000)); }

function portaHtml() {
  const bloq = S.porta === "bloqueada";
  const espera = segundosDeEspera(), dis = espera ? " disabled" : "";
  if (espera) { clearTimeout(portaHtml.t); portaHtml.t = setTimeout(() => { if (S?.porta === "senha" || S?.porta === "bloqueada") desenhar(); }, 1000); }
  if (S.porta === "senha" || bloq) return `<div class="porta-fundo${bloq ? " bloq" : ""}"><div class="porta-caixa">${bloq
    ? `<h2>${L(S.m.aj, "Prova bloqueada")}</h2><p>${L(S.m.aj, "Você saiu da prova. Chame a professora para continuar.")}</p>`
    : `<h2>Senha da professora</h2>`}
    <p class="pin-pontos" aria-live="polite">${"●".repeat(S.pin.length) || "&nbsp;"}</p>
    ${espera ? `<p class="pin-erro">Muitas tentativas. Espere ${espera} segundos.</p>` : S.pinErro ? `<p class="pin-erro">Senha errada.</p>` : ""}
    <div class="pin">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-a="pin" data-n="${n}"${dis}>${n}</button>`).join("")}<button data-a="pin-apagar" class="pin-x"${dis}>Apagar</button><button data-a="pin" data-n="0"${dis}>0</button><button data-a="pin-ok" class="pin-ok"${dis}>OK</button></div>
    ${bloq ? "" : `<button class="botao claro pin-cancelar" data-a="porta-fechar">Cancelar</button>`}</div></div>`;
  if (S.porta === "menu") return `<div class="porta-fundo"><div class="porta-caixa"><h2>Professora</h2>
    ${S.saidas.length ? `<p class="adulto-alerta">O aluno saiu da prova ${S.saidas.length} ${S.saidas.length > 1 ? "vezes" : "vez"}.</p>` : ""}<div class="porta-bts"><button class="botao" data-a="ver-resp">Ver respostas</button>${S.op.treino ? "" : `<button class="botao" data-a="enviar">${icone("copia")} Enviar respostas</button>`}<button class="botao claro" data-a="continuar">${S.bloqueada ? "Desbloquear e continuar" : "Voltar para a prova"}</button><button class="botao perigo" data-a="sair">${S.op.link ? "Encerrar a prova" : "Sair da prova"}</button></div></div></div>`;
  return "";
}
export function fecharModo() {
  if (!S) return;
  calar();
  S.gravando?.rec.stop();
  for (const r of Object.values(S.resp)) for (const a of Object.values(r.audios || {})) URL.revokeObjectURL(a);
  destravar();
  S.raiz.removeEventListener("click", clique);
  S.raiz.removeEventListener("input", digitar);
  S.raiz.removeEventListener("pointerdown", segurar);
  S = null;
}

const questoes = () => S.m.paginas.flat();
const resp = (q) => (S.resp[q.id] ||= { alt: null, vf: {}, texto: {}, audios: {} });

// ---------- para o adulto, antes de entregar ----------
const TRAVA = {
  ios: `<b>Travar o iPhone/iPad (Acesso Guiado)</b><ol>
    <li>Ajustes &gt; Acessibilidade &gt; Acesso Guiado: ligue e crie um código (só uma vez).</li>
    <li>Com esta prova aberta, aperte 3 vezes o botão lateral (ou o de início) &gt; Iniciar.</li>
    <li>Para sair: 3 vezes de novo e o código.</li></ol>`,
  android: `<b>Travar o celular/tablet (Fixar app)</b><ol>
    <li>Configurações &gt; Segurança e privacidade &gt; Outras configurações de segurança &gt; Fixar janelas: ligue (só uma vez).</li>
    <li>Com esta prova aberta, toque em Recentes (|||), toque no ícone do navegador no alto &gt; Fixar este app.</li>
    <li>Para sair: segure Voltar e Recentes juntos (com gestos: deslize de baixo para cima e segure).</li></ol>`,
  pc: `<b>No computador</b><ol>
    <li>Ao tocar em Começar, a prova abre em tela cheia. Para sair dela, é preciso segurar a tecla Esc (Chrome/Edge).</li>
    <li>Fechar a aba pede confirmação.</li>
    <li>O computador não deixa bloquear a troca de janelas (Alt+Tab): fique por perto.</li></ol>`,
};
function paraAdulto() {
  if (!S.op.link) return "";
  const ap = aparelho();
  const abrir = ap.inApp ? `<p class="adulto-alerta">Você abriu dentro de outro app. Para a voz e a trava funcionarem, abra no navegador: menu de 3 pontinhos &gt; Abrir no ${ap.tipo === "ios" ? "Safari" : "Chrome"}.</p>` : "";
  const voz = !temVoz() ? `<p class="adulto-alerta">Este navegador não lê em voz alta. Abra no ${ap.tipo === "ios" ? "Safari" : "Chrome"}.</p>`
    : semVozPt ? `<p class="adulto-alerta">Este aparelho ainda não tem voz em português. ${DICA_VOZ[ap.tipo]}</p>` : "";
  return `<details class="adulto" open><summary>Antes de entregar ao aluno (para o adulto)</summary>
    ${abrir}${voz}
    <p><b>Teste o som:</b> toque em "Ouvir" acima. ${DICA_VOZ[ap.tipo]}</p>
    <p><b>Se o aluno sair da prova</b> (trocar de app, fechar, sair da tela cheia ou a tela apagar), ela bloqueia e só continua com a senha da professora. Deixe a tela sem apagar sozinha durante a prova.</p>
    ${TRAVA[ap.tipo]}</details>`;
}

// ---------- desenhar ----------
function botaoGravar(q, chave) {
  const r = resp(q);
  const gravandoAqui = S.gravando && S.gravando.q === q.id && S.gravando.chave === chave;
  return `<div class="gravar">
    ${gravandoAqui ? `<button class="botao gravando" data-a="parar">${icone("fechar")} Parar de gravar</button>`
      : `<button class="botao claro" data-a="gravar" data-chave="${chave}">${icone("som")} ${r.audios[chave] ? "Gravar de novo" : "Responder falando"}</button>`}
    ${r.audios[chave] ? `<audio controls src="${r.audios[chave]}"></audio>` : ""}
  </div>`;
}

function telaQuestao(q) {
  const aj = S.m.aj, r = resp(q), total = questoes().length;
  const alts = q.alternativas.map((a, k) => {
    const c = a.cor;
    return `<button class="opcao${r.alt === k ? " escolhida" : ""}${c ? " colorida" : ""}" data-a="alt" data-k="${k}" style="${c ? `--cor:#${c.hex};--sobre:#${c.sobre}` : ""}" aria-pressed="${r.alt === k}">
      ${c ? `<span class="forma" aria-hidden="true">${c.simbolo}</span>` : ""}<span class="op-letra">${L(aj, a.letra)})</span>
      <span class="op-txt">${a.linhas.map(html).join(" ")}</span>${c ? `<span class="oculto">${c.nome}</span>` : ""}
    </button>`;
  }).join("");
  const vf = q.itensVF.map((v, k) => `<div class="vf-linha" data-vf="${k}"><p>${v.linhas.map(html).join(" ")}</p><div class="vf-bts">
    <button class="vf-bt${r.vf[k] === "V" ? " escolhida" : ""}" data-a="vf" data-k="${k}" data-v="V" style="--cor:#${CORES[0].hex};--sobre:#${CORES[0].sobre}"><span class="forma">${CORES[0].simbolo}</span> ${L(aj, "Verdadeiro")}</button>
    <button class="vf-bt${r.vf[k] === "F" ? " escolhida" : ""}" data-a="vf" data-k="${k}" data-v="F" style="--cor:#${CORES[2].hex};--sobre:#${CORES[2].sobre}"><span class="forma">${CORES[2].simbolo}</span> ${L(aj, "Falso")}</button></div></div>`).join("");
  const escrever = (chave) => `<textarea class="resp" data-chave="${chave}" rows="3" placeholder="${L(aj, "Escreva aqui, se quiser")}">${esc(r.texto[chave] || "")}</textarea>${botaoGravar(q, chave)}`;
  const itens = q.itens.map((it) => `<div class="item" data-item="${it.letra}"><p><b>${L(aj, it.letra)})</b> ${it.linhas.map(html).join(" ")}</p>${escrever(it.letra)}</div>`).join("");
  const aberta = q.tipo === "aberta" ? escrever("_") : "";
  const ultima = S.i === total - 1;
  return `
  <div class="modo-topo">
    <span class="progresso" aria-label="Questão ${S.i + 1} de ${total}">${questoes().map((_, k) => `<i class="${k < S.i ? "feita" : k === S.i ? "agora" : ""}"></i>`).join("")}</span>
    <span class="contagem">${S.i + 1} / ${total}</span>
    <button class="botao claro mini pausa-bt" data-a="pausa">${L(aj, "Pausa")}</button>
  </div>
  <article class="modo-q">
    <div class="ouvir"><button class="botao" data-a="ouvir">${icone("som")} ${L(aj, "Ouvir tudo")}</button><button class="botao claro" data-a="ouvir-pergunta">${L(aj, "Repetir a pergunta")}</button></div>
    <div class="modo-enun">${q.linhas.map((l, k) => `<p>${k === 0 ? `<b class="q-n">${q.numero}.</b> ` : ""}${html(l)}</p>`).join("")}</div>
    ${q.imagens.map((i, k) => `<img class="modo-img" data-i="${k}" src="${esc(i.src)}" alt="${esc(i.desc || "")}">`).join("")}
    ${alts ? `<div class="opcoes">${alts}</div>` : ""}${vf}${itens}${aberta}
  </article>
  <div class="modo-nav">
    <button class="botao claro" data-a="voltar"${S.i === 0 ? " disabled" : ""}>${icone("esq")} Voltar</button>
    <button class="botao" data-a="${ultima ? "terminar" : "proxima"}">${ultima ? `${icone("check")} Terminei` : `Próxima ${icone("dir")}`}</button>
  </div>`;
}

function telaRespostas() {
  const linhas = questoes().map((q) => {
    const r = S.resp[q.id] || { vf: {}, texto: {}, audios: {} };
    let o = "";
    if (q.alternativas.length) {
      const a = q.alternativas[r.alt];
      o = a ? `<p>${a.cor ? `<span class="forma" style="color:#${a.cor.hex}">${a.cor.simbolo}</span> ${a.cor.nome}, ` : ""}${a.letra}) ${a.linhas.map(html).join(" ")}${a.correta ? " <b class=\"ok\">(correta)</b>" : ""}</p>` : `<p class="dica">Não respondeu.</p>`;
    }
    o += q.itensVF.map((v, k) => `<p>${v.linhas.map(html).join(" ")}: <b>${r.vf[k] || "sem resposta"}</b></p>`).join("");
    const chaves = q.tipo === "aberta" ? ["_"] : q.itens.map((it) => it.letra);
    o += chaves.map((c) => `${c !== "_" ? `<p><b>${c})</b></p>` : ""}${r.texto?.[c] ? `<p class="escrito">${esc(r.texto[c])}</p>` : ""}${r.audios?.[c] ? `<audio controls src="${r.audios[c]}"></audio>` : ""}${!r.texto?.[c] && !r.audios?.[c] ? `<p class="dica">Sem resposta.</p>` : ""}`).join("");
    return `<li><b>${q.numero}.</b> ${esc(q.linhas.map(txt).join(" ").slice(0, 90))}${o}</li>`;
  }).join("");
  return `<section class="modo-fim cartao"><h2>Respostas do aluno</h2>
    <p class="dica">${S.op.link ? "As respostas ficam neste aparelho até encerrar a prova." : "As respostas não ficam salvas. Envie, anote ou tire um print antes de sair."}</p>
    <ol class="lista-resp">${linhas}</ol>
    <div class="modo-nav"><button class="botao claro" data-a="revisar">${icone("esq")} Voltar para a prova</button><button class="botao" data-a="enviar">${icone("copia")} Enviar respostas</button><button class="botao perigo" data-a="sair">${S.op.link ? "Encerrar a prova" : "Sair da prova"}</button></div></section>`;
}

function desenhar() {
  const qs = questoes();
  document.body.classList.toggle("modo-cheio", true);
  let h;
  const treino = S.op.treino;
  if (S.pausa) h = `<section class="modo-fim pausa"><h2>${L(S.m.aj, "Pausa")}</h2><p>${L(S.m.aj, "Pode respirar com calma. A prova espera você.")}</p>
    <button class="botao grande" data-a="fim-pausa">${L(S.m.aj, "Voltar para a prova")} ${icone("dir")}</button></section>`;
  else if (S.verResp) h = telaRespostas();
  else if (S.faltam) h = `<section class="modo-fim"><h2>${L(S.m.aj, "Falta responder")}</h2><p>${L(S.m.aj, textoFaltam())}</p>
    <div class="modo-nav centro"><button class="botao grande" data-a="ir-branco">${icone("esq")} ${L(S.m.aj, `Ir para a questão ${questoes()[emBranco()[0]].numero}`)}</button><button class="botao claro" data-a="terminar-mesmo">${L(S.m.aj, "Terminar assim mesmo")}</button></div></section>`;
  else if (S.fim) h = `<section class="modo-fim"><h2>${L(S.m.aj, treino ? "Muito bem!" : "Você terminou!")}</h2><p>${L(S.m.aj, treino ? "Agora você já sabe como é a prova." : "Pode avisar a professora.")}</p>
    <div class="modo-nav centro"><button class="botao claro" data-a="revisar">${icone("esq")} ${L(S.m.aj, "Voltar e conferir")}</button>${S.op.link && !treino ? `<button class="botao grande" data-a="enviar">${icone("copia")} ${L(S.m.aj, S.enviado ? "Enviar de novo" : "Enviar para a professora")}</button>` : ""}</div>
    ${S.enviado ? `<p class="enviado" role="status">${icone("check")} ${L(S.m.aj, "Enviado! Confira se a mensagem chegou para a professora.")}</p>` : ""}</section>`;
  else if (S.i < 0) h = `<section class="modo-fim"><h2>${esc(S.m.titulo || L(S.m.aj, "Prova"))}</h2>
    <p>${L(S.m.aj, treino ? "Vamos treinar como funciona a prova. Não vale nota." : `São ${qs.length} questões. Uma de cada vez, sem pressa.`)}</p>
    <button class="botao claro" data-a="ouvir-inicio">${icone("som")} ${L(S.m.aj, "Ouvir")}</button>
    ${paraAdulto()}
    ${S.m.mensagem ? `<p class="modo-msg">${esc(S.m.mensagem)}</p>` : ""}
    ${S.op.link ? "" : `<label class="op ler-sozinho"><input type="checkbox" data-a="ler"${S.ler ? " checked" : ""}> Ler cada questão em voz alta sozinho</label>
    <p class="dica aviso-trava">Depois de "Começar", a prova fica travada na tela. Para sair, a professora segura o canto de cima, à esquerda, por 3 segundos${S.op.temSenha ? " e digita a senha" : ""}.</p>`}
    <div class="modo-nav${S.op.link ? " centro" : ""}">${S.op.link ? "" : `<button class="botao claro" data-a="sair">${icone("esq")} Sair</button>`}<button class="botao grande" data-a="comecar">${L(S.m.aj, "Começar")} ${icone("dir")}</button></div></section>`;
  else h = telaQuestao(qs[S.i]);
  S.raiz.innerHTML = `<div class="modo" style="--letra-tela:${Math.max(20, Math.round(S.m.aj.letra * 1.45))}px">${S.travado ? `<div class="porta" aria-hidden="true"></div>` : ""}${h}${S.porta ? portaHtml() : ""}</div>`;
  scrollTo(0, 0);
}

function irPara(i) {
  S.i = i; S.fim = false; S.verResp = false; S.faltam = false;
  guardarProgresso();
  desenhar();
  if (S.ler) falar(partesDaQuestao(questoes()[i]));
  else calar();
}

// ---------- gravar resposta falando ----------
async function gravar(q, chave) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { alert("Este aparelho não deixa gravar áudio pelo navegador."); return; }
  try {
    calar();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const partes = [];
    rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (!S) return;
      const r = resp(q);
      if (r.audios[chave]) URL.revokeObjectURL(r.audios[chave]);
      const blob = new Blob(partes, { type: rec.mimeType || "audio/mp4" });
      r.audios[chave] = URL.createObjectURL(blob);
      (r.blobs ||= {})[chave] = blob;
      S.gravando = null;
      desenhar();
    };
    rec.start();
    S.gravando = { q: q.id, chave, rec };
    desenhar();
  } catch {
    alert("Não foi possível usar o microfone. Verifique a permissão do navegador.");
  }
}

// ---------- toques ----------
// Questões sem nenhuma resposta (nem marcada, nem escrita, nem gravada).
function emBranco() {
  return questoes().map((q, i) => {
    const r = S.resp[q.id];
    const tem = r && (r.alt != null || Object.keys(r.vf || {}).length || Object.values(r.texto || {}).some((t) => t?.trim()) || Object.keys(r.audios || {}).length);
    return tem ? -1 : i;
  }).filter((i) => i >= 0);
}
function textoFaltam() {
  const n = emBranco().map((i) => questoes()[i].numero);
  return n.length === 1 ? `A questão ${n[0]} está sem resposta.` : `${n.length} questões estão sem resposta: ${n.slice(0, -1).join(", ")} e ${n.at(-1)}.`;
}
function terminar() {
  S.faltam = false; S.fim = true; guardarProgresso(); desenhar();
  if (S.ler) falar(S.op.treino ? "Muito bem! Agora você já sabe como é a prova." : "Você terminou! Pode avisar a professora.");
}

function clique(e) {
  const b = e.target.closest("[data-a]");
  if (!b || !S) return;
  const a = b.dataset.a;
  const q = questoes()[S.i];
  liberarVoz();                       // todo toque destrava a voz no iPhone/iPad
  if (S.travado) reforcarTrava();     // e renova a "parede" do botão voltar
  if (a === "ler") { S.ler = b.checked; return; }
  if (a === "comecar") { travar(); return irPara(0); }
  if (a === "continuar") { S.porta = null; S.bloqueada = false; guardarProgresso(); pedirTelaCheia(); desenhar(); return; }
  if (a === "porta-fechar") { if (S.bloqueada) { S.porta = "bloqueada"; desenhar(); return; } S.porta = null; S.pinErro = false; desenhar(); return; }
  if (a === "pin-apagar") { S.pin = S.pin.slice(0, -1); desenhar(); return; }
  if (a === "pin") { if (segundosDeEspera()) return; if (S.pin.length < 6) S.pin += b.dataset.n; S.pinErro = false; desenhar(); return; }
  if (a === "pin-ok") {
    if (segundosDeEspera()) return;
    const pin = S.pin;
    Promise.resolve(S.op.conferir ? S.op.conferir(pin) : false).then((ok) => {
      if (!S) return;
      if (ok) { S.porta = "menu"; S.erros = 0; S.esperaAte = 0; }
      else { S.pinErro = true; S.pin = ""; S.erros = (S.erros || 0) + 1; const w = esperaDepoisDeErros(S.erros); if (w) S.esperaAte = Date.now() + w; }
      guardarProgresso();
      desenhar();
    });
    return;
  }
  if (a === "enviar") return enviarRespostas();
  if (a === "ouvir") return falar(partesDaQuestao(q));
  if (a === "ouvir-pergunta") return falar(partesDaQuestao(q, true));
  if (a === "fechar-aviso-voz") { avisoVoz(""); return; }
  if (a === "ouvir-inicio") return falar(S.op.treino ? "Treino. Vamos treinar como funciona a prova. Não vale nota." : `${S.m.titulo || "Prova"}. São ${questoes().length} questões. Uma de cada vez, sem pressa.`);
  if (a === "pausa") { S.pausa = { quando: Date.now() }; desenhar(); falar("Pausa. Pode respirar com calma. Quando quiser, toque em voltar para a prova."); return; }
  if (a === "fim-pausa") {
    if (S.pausa) S.pausas.push({ quando: S.pausa.quando, d: Date.now() - S.pausa.quando });
    S.pausa = null; guardarProgresso(); return irPara(S.i);
  }
  if (a === "proxima") return irPara(S.i + 1);
  if (a === "voltar") return irPara(S.i - 1);
  if (a === "terminar") {                     // questão em branco? avisa antes de terminar
    if (!S.op.treino && emBranco().length) { S.faltam = true; desenhar(); falar(textoFaltam()); return; }
    return terminar();
  }
  if (a === "terminar-mesmo") return terminar();
  if (a === "ir-branco") { S.faltam = false; return irPara(emBranco()[0]); }
  if (a === "ver-resp") { S.porta = null; S.bloqueada = false; guardarProgresso(); S.verResp = true; desenhar(); return; }
  if (a === "revisar") { S.porta = null; return irPara(Math.max(0, Math.min(S.i, questoes().length - 1))); }
  if (a === "sair") {
    if (S.op.chave) try { localStorage.removeItem(S.op.chave); } catch { /* ok */ }
    const sair = S.sair; fecharModo(); document.body.classList.remove("modo-cheio"); sair(); return;
  }
  if (a === "alt") {
    const k = Number(b.dataset.k), alt = q.alternativas[k];
    resp(q).alt = k; guardarProgresso();
    S.raiz.querySelectorAll(".opcao").forEach((o) => { const sel = Number(o.dataset.k) === k; o.classList.toggle("escolhida", sel); o.setAttribute("aria-pressed", sel); });
    falar([{ t: `${nomeOpcao(alt)}: ${alt.linhas.map(txt).join(" ")}`, alvo: `.opcao[data-k="${k}"]` }]);
    return;
  }
  if (a === "vf") {
    resp(q).vf[b.dataset.k] = b.dataset.v; guardarProgresso();
    b.parentElement.querySelectorAll(".vf-bt").forEach((o) => o.classList.toggle("escolhida", o === b));
    falar(b.dataset.v === "V" ? "Verdadeiro" : "Falso");
    return;
  }
  if (a === "gravar") return gravar(q, b.dataset.chave);
  if (a === "parar") S.gravando?.rec.stop();
}

function digitar(e) {
  const t = e.target.closest("textarea.resp");
  if (!t || !S) return;
  resp(questoes()[S.i]).texto[t.dataset.chave] = t.value;
  clearTimeout(digitar.t); digitar.t = setTimeout(guardarProgresso, 500);
}

// ---------- enviar respostas para a professora ----------
export function textoRespostas() {
  const linhas = [`Respostas: ${S.m.titulo || "Prova"}`];
  if (S.op.apelido) linhas.push(`Aluno: ${S.op.apelido}`);
  const hora = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  linhas.push(S.saidas.length ? `Saiu da prova ${S.saidas.length}x: ${S.saidas.map((x) => `${hora(x.quando)} (${x.como})`).join("; ")}` : "Não saiu da prova.");
  if (S.pausas.length) linhas.push(`Pediu pausa ${S.pausas.length}x: ${S.pausas.map((x) => `${hora(x.quando)} (${Math.max(1, Math.round(x.d / 60000))} min)`).join("; ")}`);
  for (const q of questoes()) {
    const r = S.resp[q.id] || { vf: {}, texto: {}, audios: {} };
    const partes = [];
    if (q.alternativas.length) {
      const a = q.alternativas[r.alt];
      partes.push(a ? `${a.letra}) ${a.cor ? a.cor.nome + ": " : ""}${a.linhas.map(txt).join(" ")}` : "sem resposta");
    }
    q.itensVF.forEach((v, k) => partes.push(`${v.linhas.map(txt).join(" ").replace(/[.;:\s]+$/, "")}: ${r.vf[k] || "sem resposta"}`));
    const chaves = q.tipo === "aberta" ? ["_"] : q.itens.map((it) => it.letra);
    for (const c of chaves) {
      const t = (r.texto?.[c] || "").trim();
      const audio = r.audios?.[c] ? "(respondeu em áudio)" : "";
      partes.push(`${c !== "_" ? c + ") " : ""}${t || audio || "sem resposta"}${t && audio ? " " + audio : ""}`);
    }
    linhas.push(`${q.numero}. ${partes.join(" | ")}`);
  }
  return linhas.join("\n");
}

function enviou() {
  if (!S) return;
  S.enviado = true; guardarProgresso();
  if (S.fim && !S.verResp) { desenhar(); falar("Enviado!"); }
}
async function enviarRespostas() {
  S.ignorarSaida = true;                       // abrir o WhatsApp não conta como saída
  setTimeout(() => { if (S) S.ignorarSaida = false; }, 60000);
  let texto = textoRespostas();
  if (S.op.envio && S.codigo) texto += `\n\nProfessora: abra este link no app para ver a prova corrigida:\n${location.origin}${location.pathname}#r=${S.codigo}`;
  const ext = (b) => (/webm/.test(b.type) ? "webm" : /ogg/.test(b.type) ? "ogg" : "m4a");
  const arquivos = [];
  for (const q of questoes()) for (const [c, blob] of Object.entries(S.resp[q.id]?.blobs || {})) arquivos.push(new File([blob], `questao-${q.numero}${c !== "_" ? "-" + c : ""}.${ext(blob)}`, { type: blob.type }));
  try {
    if (arquivos.length && navigator.canShare?.({ files: arquivos, text: texto })) { await navigator.share({ files: arquivos, text: texto }); return enviou(); }
    if (navigator.share) { await navigator.share({ text: texto }); return enviou(); }
  } catch (e) { if (e?.name === "AbortError") return; }
  open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
  enviou();
}
