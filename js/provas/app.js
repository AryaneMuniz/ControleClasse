// provas/app.js — a área PROVAS dentro do Controle de Classe: estado (IndexedDB), telas pelo
// endereço (#provas, #prova-editar/ID, #prova-adaptar/ID, #provas-alunos, #provas-respostas,
// #provas-aprovacoes, #provas-ajustes...) e os toques. O app principal (../app.js) chama
// desenhar() quando o endereço é desta área. O aluno faz a prova só pelo link (#p=...).

import { carregar, salvar, vazio, normalizar, hojeISO, encolherImagem, bytesDaImagem } from "./dados.js";
import { lerDocx } from "./docx-ler.js";
import { separarQuestoes, novoId } from "./questoes.js";
import { PADRAO, AJ_ORIGINAL, juntarAtalhos, montar, PROVA_TREINO } from "./adaptacoes.js";
import { gabaritoDe, limparResposta, codigoDaResposta } from "./correcao.js";
import { provaParaPedido, assinatura, limparPedido, limparDevolutiva, aplicarDevolutiva, emailValido, codigoDoLink, alvoAprov, COM_DIRECAO, COM_LINK } from "./aprovacao.js";
import { gerarDocx } from "./docx-escrever.js";
import { papelHtml, esc } from "./papel.js";
import { icone } from "./icones.js";
import { telaInicio, telaEditar, telaAdaptar, telaPerfis, telaAjustes, telaRecebidas, telaResultado, telaAprovacoes, telaPedido } from "./telas.js";
import { abrirModo, fecharModo, provaTravada } from "./aluno.js";
import { pedirPermanencia, dadosPermanentes, salvarCopia } from "./copia.js";
import { codificar, decodificar, hashSenha, semGabarito, limparDoLink, LIMITE_LINK, fimDaValidade } from "./link.js";
import { reduzirImagem } from "./dados.js";

const app = document.getElementById("app");
let E = vazio();
let permanente = false;
let modoLink = false;        // aberto por um link de prova: só a prova, nada do app
// Ligação com a Chamada (turmas e alunos), preenchida pelo app principal em iniciar().
let ctx = { turma: () => null, professora: () => "" };
const naArea = () => document.body.dataset.area === "provas";
const sessao = {};          // por adaptação: { aj, atalhos, alunoId } (atalhos não ficam salvos)
let trazerAberto = "";      // prova com o painel "trazer questões" aberto
let colarAberto = "";       // prova com a caixa "cole o link da direção" aberta

// ---------- guardar ----------
let tempo = null;
function guardar(ja = false) {
  clearTimeout(tempo);
  const f = async () => { if (!(await salvar(E))) avisar("Não foi possível salvar neste aparelho. Faça uma cópia em Ajustes."); };
  if (ja) f(); else tempo = setTimeout(f, 400);
}

function avisar(t) {
  const a = document.getElementById("aviso");
  a.textContent = t; a.classList.add("on");
  clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("on"), 3200);
}

function confirmar(texto, sim = "Sim") {
  const d = document.getElementById("dlg");
  d.querySelector("p").textContent = texto;
  d.querySelector("[value=ok]").textContent = sim;
  d.returnValue = "";
  d.showModal();
  return new Promise((ok) => d.addEventListener("close", () => ok(d.returnValue === "ok"), { once: true }));
}

// ---------- rotas ----------
const ROTAS = { provas: "inicio", "prova-editar": "editar", "prova-adaptar": "adaptar", "provas-alunos": "alunos", "provas-ajustes": "ajustes",
  "provas-respostas": "respostas", "prova-resultado": "resultado", "provas-aprovacoes": "aprovacoes", "prova-pedido": "pedido" };
const rota = () => {
  const [tela, id, sub] = location.hash.slice(1).split("/");
  return { tela: ROTAS[tela] || "inicio", id, sub };
};
// O endereço é da área Provas? (inclui os links: prova #p=, resposta #r=, pedido #a=, devolutiva #d=)
export const ehDeProvas = (h = location.hash) => /^#[prad]=/.test(h) || h.slice(1).split("/")[0] in ROTAS;
export const emModoLink = () => modoLink;
const provaAtual = () => E.provas.find((p) => p.id === rota().id);

// ---------- adaptações ----------
// Cada prova tem várias adaptações (uma por aluno ou por grupo), cada uma um item à parte.
// As questões vêm sempre da prova: corrigir a prova corrige todas.
const adaptadasDe = (p) => (p.adaptadas ||= []);
const adAtual = (p) => p && adaptadasDe(p).find((a) => a.id === rota().sub);
function novaAdaptacao(p, base) {
  const ad = { id: novoId(), nome: "", alunoId: "", aj: base ? structuredClone(base.aj) : {}, nova: true };
  adaptadasDe(p).push(ad);
  return ad;
}
// Adaptação aberta e sem mexer nada: some da lista (não vira item vazio).
function limparNovas() {
  let mudou = false;
  for (const p of E.provas) {
    const antes = adaptadasDe(p).length;
    p.adaptadas = p.adaptadas.filter((a) => !a.nova);
    if (p.adaptadas.length !== antes) mudou = true;
  }
  if (mudou) guardar();
}
function sessaoDe(ad) {
  return (sessao[ad.id] ||= { aj: { ...structuredClone(PADRAO), ...(ad.aj || {}) }, atalhos: [], alunoId: ad.alunoId || "", classeId: ad.classeId || "", quem: ad.quem || "",
    outro: !!(ad.quem && !ad.classeId && !ad.alunoId), abertos: new Set() });
}
// Guarda o que está na tela na adaptação.
// classeId/quem: aluno da turma escolhido na hora, sem adaptações guardadas antes.
function guardarAd(ad, s) {
  ad.aj = s.aj; ad.alunoId = s.alunoId; ad.classeId = s.alunoId ? "" : s.classeId; ad.quem = s.alunoId ? "" : s.quem;
  delete ad.nova; guardar();
}
// Acha a prova OU a adaptação pelo id (a adaptada tem aprovação própria).
function achar(id) {
  for (const p of E.provas) {
    if (p.id === id) return { p, ad: null, alvo: p };
    const ad = (p.adaptadas || []).find((a) => a.id === id);
    if (ad) return { p, ad, alvo: alvoAprov(p, ad) };
  }
  return null;
}
const primeiro = (nome) => (nome || "").trim().split(/\s+/)[0] || "";

// A prova como o montar() espera: só os campos do tipo escolhido.
function paraMontar(p) {
  return {
    ...p,
    questoes: p.questoes.map((q) => ({
      ...q,
      alternativas: q.tipo === "multipla" ? q.alternativas || [] : [],
      itensVF: q.tipo === "vf" ? q.itensVF || [] : [],
      itens: q.tipo === "itens" ? q.itens || [] : [],
      linhas: q.tipo === "aberta" ? q.linhas ?? 3 : 0,
    })),
  };
}
const cabecalho = (p) => ({ escola: E.escola, professora: E.professora || ctx.professora(), ...(p.meta || {}), logo: E.logo });

// Abas de dentro da área Provas.
function subnav(tela) {
  const abas = [["provas", "Provas"], ...(COM_LINK || E.resultados.length ? [["provas-respostas", "Respostas"]] : []), ["provas-alunos", "Adaptações"],
    ...(COM_DIRECAO && E.aprovacoes.length ? [["provas-aprovacoes", "Aprovações"]] : [])];   // os ajustes das provas abrem pelos Ajustes gerais
  const atual = { inicio: "provas", editar: "provas", adaptar: "provas", respostas: "provas-respostas", resultado: "provas-respostas",
    alunos: "provas-alunos", aprovacoes: "provas-aprovacoes", pedido: "provas-aprovacoes", ajustes: "provas-ajustes" }[tela];
  return `<nav class="subnav" aria-label="Provas">${abas.map(([h, t]) => `<a href="#${h}"${h === atual ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
}

// ---------- desenhar ----------
export function desenhar() {
  document.body.dataset.area = "provas";
  if (modoLink) return;
  const preso = provaTravada();                  // prova travada no tablet: não sai dela
  if (preso) { if (location.hash !== preso) history.pushState(null, "", preso); return; }
  const { tela } = rota();
  const p = provaAtual();
  const rolagem = scrollY;
  fecharModo(); document.body.classList.remove("modo-cheio");
  document.body.dataset.tela = "provas-" + tela;
  // Tela da direção: só os pedidos e a prova (sem abas, turma nem menu das provas).
  const soDirecao = ["pedido", "aprovacoes"].includes(tela);
  document.body.classList.toggle("so-direcao", soDirecao);
  document.querySelector(".marca strong").textContent = soDirecao ? "Aprovação de provas" : "Controle de Classe";
  document.querySelectorAll(".abas a").forEach((a) => a.setAttribute("aria-current", a.hash === "#provas" ? "page" : "false"));

  if (["editar", "adaptar"].includes(tela) && !p) { location.hash = "#provas"; return; }
  if (tela === "adaptar" && !adAtual(p)) {           // "Adaptar" sem dizer qual: começa uma nova
    const ad = novaAdaptacao(p);
    history.replaceState(null, "", `#prova-adaptar/${p.id}/${ad.id}`);
  }
  if (tela === "editar") { app.innerHTML = subnav(tela) + telaEditar(E, p, trazerAberto === p.id, colarAberto === p.id); if (colarAberto === p.id) { colarAberto = ""; document.getElementById("colarDevolutiva")?.focus(); } }
  else if (tela === "adaptar") {
    const ad = adAtual(p);
    const s = sessaoDe(ad);
    const m = montar(paraMontar(p), s.aj);
    app.innerHTML = subnav(tela) + telaAdaptar(E, p, ad, s, m, ctx.turma(), alvoAprov(p, ad), colarAberto === ad.id);
    if (colarAberto === ad.id) { colarAberto = ""; document.getElementById("colarDevolutiva")?.focus(); }
    const prev = document.getElementById("previa");
    prev.innerHTML = papelHtml(m, cabecalho(p));
    encaixarPrevia();
    scrollTo(0, desenhar.manter ? rolagem : 0);
  } else if (tela === "alunos") app.innerHTML = subnav(tela) + telaPerfis(E, ctx.turma());
  else if (tela === "respostas") app.innerHTML = subnav(tela) + telaRecebidas(E);
  else if (tela === "aprovacoes") app.innerHTML = subnav(tela) + telaAprovacoes(E);
  else if (tela === "pedido") {
    const ped = E.aprovacoes.find((x) => x.id === rota().id);
    if (!ped) { location.hash = "#provas-aprovacoes"; return; }
    app.innerHTML = subnav(tela) + telaPedido(E, ped);
    const pv = document.getElementById("previaPedido");          // prova adaptada: a direção vê como sai
    if (pv && ped.prova.adaptacao) {
      const pr = { ...ped.prova, questoes: ped.prova.questoes.map((q, i) => ({ ...q, id: "q" + i })) };
      pv.innerHTML = papelHtml(montar(paraMontar(pr), ped.prova.adaptacao.aj), { escola: "", professora: ped.prof, ...(ped.prova.meta || {}) });
      pv.style.setProperty("--zoom", Math.min(1, (pv.clientWidth - 2) / 794).toFixed(3));
    }
  }
  else if (tela === "resultado") {
    const res = E.resultados.find((x) => x.id === rota().id);
    if (!res) { location.hash = "#provas-respostas"; return; }
    app.innerHTML = subnav(tela) + telaResultado(E, res);
  }
  else if (tela === "ajustes") app.innerHTML = subnav(tela) + telaAjustes(E, permanente);
  else { limparNovas(); app.innerHTML = subnav(tela) + telaInicio(E, ctx.turma()); }
  if (tela === "editar" && desenhar.manter) scrollTo(0, rolagem);
  desenhar.manter = false;
  document.querySelectorAll("textarea[data-qc], textarea[data-p]").forEach(crescer);
}
// redesenha sem voltar ao topo
const redesenhar = () => { desenhar.manter = true; desenhar(); };

function encaixarPrevia() {
  const prev = document.getElementById("previa");
  if (!prev) return;
  const larg = prev.clientWidth;
  prev.style.setProperty("--zoom", Math.min(1, (larg - 2) / 794).toFixed(3));   // 21 cm = 794 px
}
addEventListener("resize", encaixarPrevia);

function crescer(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }

// ---------- abrir Word ----------
async function abrirWord(arq) {
  if (/\.pdf$/i.test(arq.name)) { avisar("Arquivo PDF: abra no Word (Arquivo > Abrir), salve como .docx e abra o novo arquivo aqui."); return; }
  if (!/\.docx$/i.test(arq.name)) { avisar("Selecione um arquivo .docx (Word). Arquivos .doc antigos precisam ser salvos como .docx no Word."); return; }
  avisar("Lendo a prova...");
  try {
    const { blocos } = await lerDocx(new Uint8Array(await arq.arrayBuffer()));
    const lida = separarQuestoes(blocos);
    if (!lida.questoes.length) avisar("Nenhuma questão numerada (1., 2)...) encontrada. Monte as questões manualmente.");
    for (const q of lida.questoes) {
      q.imagens = await Promise.all(q.imagens.map(encolherImagem));
      q.itens ||= [];
    }
    const p = {
      id: novoId(), nome: arq.name.replace(/\.docx$/i, ""), criada: hojeISO(),
      titulo: lida.titulo, instrucoes: lida.instrucoes, meta: lida.meta, questoes: lida.questoes,
    };
    E.provas.push(p);
    guardar(true);
    location.hash = `#prova-editar/${p.id}`;
    avisar(`${p.questoes.length} questões encontradas. Confira antes de adaptar.`);
  } catch (e) {
    console.error(e);
    avisar("Não foi possível ler o arquivo. Verifique se ele abre normalmente no Word.");
  }
}

const novaQuestao = () => ({ id: novoId(), tipo: "multipla", enunciado: "", valor: "", imagens: [], alternativas: [{ texto: "", correta: false }, { texto: "", correta: false }], itensVF: [], itens: [], linhas: 3 });

// ---------- arquivo para baixar / compartilhar ----------
async function entregar(nome, blob) {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare) {
    const f = new File([blob], nome, { type: blob.type });
    try { if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nome }); return; } } catch (e) { if (e?.name === "AbortError") return; }
  }
  baixarArquivo(nome, blob);
}
function baixarArquivo(nome, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
// A prova SEM adaptação, em Word (para anexar no e-mail da direção, como já se faz hoje).
// (Na adaptada: a prova JÁ adaptada, que é o que a direção aprova.)
function wordNormal(p) {
  const pm = paraMontar(p);
  pm.questoes = pm.questoes.map((q) => ({ ...q, imagens: q.imagens.map(bytesDaImagem) }));
  const bytes = gerarDocx(montar(pm, p.adaptacao ? { ...structuredClone(PADRAO), ...p.adaptacao.aj } : structuredClone(AJ_ORIGINAL)), { ...cabecalho(p), logo: E.logo ? bytesDaImagem(E.logo) : null, compacto: !p.adaptacao });
  return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
// Nome da adaptação: o que a professora escreveu, ou o aluno.
const rotuloAd = (ad) => ad.nome?.trim() || E.alunos.find((a) => a.id === ad.alunoId)?.apelido || primeiro(ad.quem);
const nomeArq = (p, ad) => {
  const r = rotuloAd(ad);
  return `${p.nome || p.titulo || "prova"} - adaptada${r ? " - " + r : ""}`.replace(/[\\/:*?"<>|]+/g, " ").trim();
};

function baixarWord(p, ad) {
  const s = sessaoDe(ad);
  const pm = paraMontar(p);
  pm.questoes = pm.questoes.map((q) => ({ ...q, imagens: q.imagens.map(bytesDaImagem) }));
  const m = montar(pm, s.aj);
  const cab = cabecalho(p);
  const bytes = gerarDocx(m, { ...cab, logo: E.logo ? bytesDaImagem(E.logo) : null });
  entregar(nomeArq(p, ad) + ".docx", new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
}

function imprimir(p, ad) { imprimirCom(p, sessaoDe(ad).aj, nomeArq(p, ad)); }
// A prova original (sem adaptação): é a que vai para o Drive.
const nomeOriginal = (p) => `${p.nome || p.titulo || "prova"}`.replace(/[\\/:*?"<>|]+/g, " ").trim();
function imprimirCom(p, aj, nome, compacto = false) {
  const m = montar(paraMontar(p), aj);
  document.getElementById("impressao").innerHTML = papelHtml(m, { ...cabecalho(p), compacto });
  const t = document.title;
  document.title = nome;                            // vira o nome do PDF
  document.body.classList.add("imprimindo");               // só a folha da prova sai na impressão
  addEventListener("afterprint", () => { document.title = t; document.body.classList.remove("imprimindo"); }, { once: true });
  setTimeout(() => print(), 50);
}

// ---------- enviar link ----------
// O iPhone só deixa abrir o compartilhar / o e-mail logo depois do toque. Montar o link
// (compactar, diminuir imagens) pode passar desse tempo: aí o link fica pronto guardado e
// a professora toca de novo — e o segundo toque abre na hora, sem esperar nada.
let pronto = null;                                   // { chave, dados, ate }
const toqueVenceu = () => navigator.userActivation ? !navigator.userActivation.isActive : false;
function pegarPronto(chave) {
  const d = pronto?.chave === chave && pronto.ate > Date.now() ? pronto.dados : null;
  pronto = null;
  return d;
}
function guardarPronto(chave, dados, botao) {
  pronto = { chave, dados, ate: Date.now() + 5 * 60e3 };
  botao.classList.add("pronto-tocar");
  botao.lastChild.textContent = " Pronto! Toque para enviar";
  avisar("Pronto. Toque novamente para enviar.");
}

async function montarLinkAluno(p, ad, treino) {
  const s = sessaoDe(ad);
  const montada = treino ? montar(PROVA_TREINO, { ...s.aj, questoes: null, soObjetivas: false }) : montar(paraMontar(p), s.aj);
  const m = semGabarito(montada);
  const al = E.alunos.find((a) => a.id === s.alunoId);
  const nomeAl = al?.apelido || primeiro(s.quem) || ad.nome?.trim() || "";
  const sal = novoId();
  // O gabarito fica AQUI (envio); o link leva só o número do envio.
  const envio = treino ? null : { id: novoId(), provaId: p.id, adId: ad.id, nome: p.nome || p.titulo || "Prova", alunoId: al?.id || "", apelido: nomeAl, quando: Date.now(), gab: gabaritoDe(montada) };
  const ate = treino ? 0 : fimDaValidade(p.validade ?? "7");
  const base = { v: 1, sal, h: await hashSenha(E.senha, sal), ler: true, apelido: al?.apelido || primeiro(s.quem),
    ...(envio ? { e: envio.id } : {}), ...(treino ? { treino: true } : {}), ...(ate ? { ate } : {}) };
  const temImg = m.paginas.flat().some((q) => q.imagens.length);
  let link = "";
  for (const tam of temImg ? [520, 380, 260] : [0]) {
    const mm = structuredClone(m);
    for (const q of mm.paginas.flat()) q.imagens = await Promise.all(q.imagens.map(async (i) => ({ ...(await reduzirImagem(i, tam)), desc: i.desc || "" })));
    link = `${location.origin}${location.pathname}#p=${await codificar({ ...base, m: mm })}`;
    if (link.length <= LIMITE_LINK) break;
  }
  if (link.length > LIMITE_LINK) { avisar("As imagens deixam o link grande demais para o WhatsApp. Tire ou troque por imagens menores."); return null; }
  const titulo = `${treino ? "Treino" : "Prova"}: ${treino ? p.nome || p.titulo || "prova" : m.titulo || p.nome}${nomeAl ? " - " + nomeAl : ""}`;
  return { link, envio, titulo };
}

async function enviarLink(p, ad, botao, treino = false) {
  if (!COM_LINK || !sessaoDe(ad).aj.som) { avisar("Só a prova com som vai por link. Marque \"Prova com som\" nas adaptações."); return; }
  if (!E.senha) {
    avisar("Crie primeiro a senha da professora (4 a 6 números). Ela destrava a prova no tablet do aluno.");
    navegar("#provas-ajustes"); setTimeout(() => document.querySelector('[data-e="senha"]')?.focus(), 300); return;
  }
  const s = sessaoDe(ad);
  const chave = `link|${p.id}|${ad.id}|${treino}|${s.alunoId}|${JSON.stringify(s.aj)}|${p.questoes.length}`;
  let d = pegarPronto(chave);
  if (!d) {
    botao.disabled = true;
    try { d = await montarLinkAluno(p, ad, treino); }
    catch (e) { console.error(e); avisar("Não foi possível gerar o link neste navegador."); }
    finally { botao.disabled = false; }
    if (!d) return;
    if (toqueVenceu()) return guardarPronto(chave, d, botao);
  }
  // daqui até abrir o compartilhar não tem espera nenhuma (o toque ainda vale)
  const copiar = () => navigator.clipboard.writeText(d.link).then(() => avisar("Link copiado. Cole no WhatsApp para enviar."), () => avisar("Não foi possível copiar o link."));
  const registrar = () => { if (d.envio && !E.envios.some((x) => x.id === d.envio.id)) { E.envios.push(d.envio); guardar(true); } };
  if (navigator.share) {
    navigator.share({ title: d.titulo, text: `${d.titulo}. Abra no tablet do aluno:`, url: d.link })
      .then(registrar, (e) => { if (e?.name !== "AbortError") { registrar(); copiar(); } });
  } else { registrar(); copiar(); }
}

// Prova aberta por link: só a prova, travada; destrava com a senha da professora.
async function abrirLink(cod) {
  modoLink = true;
  document.body.classList.add("modo-link");
  let d;
  try { d = limparDoLink(await decodificar(cod)); } catch {
    app.innerHTML = `<p class="vazio">Este link de prova está incompleto. Peça para a professora mandar de novo.</p>`; return;
  }
  const chave = "prova-link-" + (await hashSenha(cod.slice(0, 4000), "progresso")).slice(0, 16);
  let comecou = false;
  try { comecou = !!localStorage.getItem(chave); } catch { /* ok */ }
  if (d.ate && Date.now() > d.ate && !comecou) {
    app.innerHTML = `<section class="modo-fim"><h2>Este link venceu</h2><p>Peça para a professora mandar um link novo.</p></section>`; return;
  }
  const fim = () => { app.innerHTML = `<section class="modo-fim"><h2>Prova encerrada</h2><p>Pode fechar esta página.</p></section>`; };
  abrirModo(app, d.m, fim, { link: true, temSenha: true, ler: d.ler, apelido: d.apelido, chave, envio: d.e, treino: d.treino, conferir: async (pin) => (await hashSenha(pin, d.sal)) === d.h });
}

// Vai para a tela; se já estiver nela, só redesenha (trocar para o mesmo # não avisa nada).
function navegar(alvo) { if (location.hash === alvo) desenhar(); else location.hash = alvo; }

// ---------- aprovação pela direção ----------
// Manda por WhatsApp (ou copia). Chama o compartilhar NA HORA (sem esperar nada antes).
// Devolve uma promessa: false se a pessoa cancelou.
function compartilhar(titulo, texto, link) {
  const copiar = () => navigator.clipboard.writeText(`${texto}\n${link}`)
    .then(() => { avisar("Link copiado. Cole no WhatsApp para enviar."); return true; },
      () => { open(`https://wa.me/?text=${encodeURIComponent(`${texto}\n${link}`)}`, "_blank"); return true; });
  if (navigator.share) return navigator.share({ title: titulo, text: texto, url: link }).then(() => true, (e) => (e?.name === "AbortError" ? false : copiar()));
  return copiar();
}
const endereco = () => `${location.origin}${location.pathname}`;

// Abre o e-mail da pessoa já com destinatário, assunto e o link. Alguns programas de e-mail
// cortam textos muito longos: aí o link vai copiado e a pessoa cola. Sem espera antes de abrir.
function enviarEmail(para, assunto, texto, link) {
  let corpo = `${texto}\n\n${link}\n`;
  if (link.length > 7000) {
    navigator.clipboard.writeText(link).catch(() => {});
    corpo = `${texto}\n\n[O link é grande e foi copiado: cole aqui.]\n`;
    avisar("O link foi copiado: cole no corpo do e-mail.");
  }
  location.href = `mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
  return Promise.resolve(true);
}

async function montarPedido(p) {
  const ver = (p.aprovacao?.versao || 0) + 1;
  const rot = p.adaptacao ? rotuloAd(achar(p.id)?.ad || {}) : "";
  const pedido = { v: 1, t: "aprov", id: novoId(), pid: p.id, ver, ...(p.adaptacao ? { rot: rot || "aluno" } : {}), prof: E.professora.trim(), email: emailValido(E.emailProf), quando: Date.now(), prova: provaParaPedido(p) };
  const temImg = pedido.prova.questoes.some((q) => q.imagens.length);
  let link = "";
  for (const tam of temImg ? [700, 520, 380] : [0]) {
    const pp = structuredClone(pedido);
    for (const q of pp.prova.questoes) q.imagens = await Promise.all(q.imagens.map(async (i) => ({ ...(await reduzirImagem(i, tam)), desc: i.desc })));
    link = `${endereco()}#a=${await codificar(pp)}`;
    if (link.length <= LIMITE_LINK) break;
  }
  if (link.length > LIMITE_LINK) { avisar("As imagens deixam o link grande demais. Tire ou troque por imagens menores."); return null; }
  return { pedido, ver, link, word: wordNormal(p) };
}

async function pedirAprovacao(p, botao, porEmail = false) {
  if (porEmail && !emailValido(E.emailDirecao)) { avisar("Cadastre o e-mail da direção em Ajustes."); return; }
  if (!E.professora.trim() && ctx.professora()) E.professora = ctx.professora();   // o nome que ela já pôs na Chamada
  if (!E.professora.trim()) { avisar("Escreva seu nome nos ajustes das provas: é por ele que a direção organiza os pedidos."); return navegar("#provas-ajustes"); }
  if (!p.questoes.length) { avisar("A prova ainda não tem questões."); return; }
  const chave = `aprov|${p.id}|${porEmail}|${assinatura(p)}|${p.aprovacao?.versao || 0}|${E.professora}|${E.emailProf || ""}`;
  let d = pegarPronto(chave);
  if (!d) {
    botao.disabled = true;
    try { d = await montarPedido(p); }
    catch (e) { console.error(e); avisar("Não foi possível gerar o link neste navegador."); }
    finally { botao.disabled = false; }
    if (!d) return;
    if (toqueVenceu()) return guardarPronto(chave, d, botao);
  }
  const { pedido, ver, link } = d;
  const nome = (p.nome || p.titulo || "Prova") + (pedido.rot ? ` - adaptada para ${pedido.rot}` : "");
  const texto = porEmail
    ? `Olá,\n\nSegue a prova "${nome}"${ver > 1 ? ` (versão ${ver}, com as alterações pedidas)` : ""} para aprovação. O Word vai em anexo.\n\nPode responder este e-mail normalmente. Se preferir, pelo link abaixo dá para ler com o gabarito e aprovar com um toque.\n\n${E.professora.trim()}\n\nLink:`
    : `Prova para aprovação: ${nome}${ver > 1 ? ` (versão ${ver})` : ""}, de ${E.professora.trim()}. Abra para ler e aprovar:`;
  const arquivo = `${nome} - para aprovação${ver > 1 ? ` v${ver}` : ""}.docx`.replace(/[\\/:*?"<>|]+/g, " ");
  // daqui até abrir o e-mail / compartilhar não tem espera nenhuma (o toque ainda vale)
  if (porEmail) baixarArquivo(arquivo, d.word);                   // a professora anexa, como hoje
  const envio = porEmail ? enviarEmail(emailValido(E.emailDirecao), `Aprovação de prova: ${nome}${ver > 1 ? ` (versão ${ver})` : ""}`, texto, link)
    : compartilhar(`Aprovação: ${nome}`, texto, link);
  if (!(await envio)) return;
  const a = (p.aprovacao ||= { historico: [] });
  a.historico.push({ id: pedido.id, versao: ver, enviado: pedido.quando, status: "aguardando", comentario: "" });
  Object.assign(a, { status: "aguardando", pedidoId: pedido.id, versao: ver, enviado: pedido.quando, assinatura: assinatura(p), comentario: "" });
  guardar(true); redesenhar();
}

// Direção: chegou um pedido (#a=...)
async function receberPedido(cod) {
  let d;
  try { d = limparPedido(await decodificar(cod)); } catch { avisar("Este link de aprovação está incompleto. Peça para mandar de novo."); return false; }
  const ja = E.aprovacoes.find((x) => x.id === d.id);
  if (!ja) E.aprovacoes.push({ ...d, recebido: Date.now(), status: "pendente", comentario: "" });
  guardar(true);
  navegar(`#prova-pedido/${d.id}`);
  return true;
}

async function responderPedido(ped, st, botao) {
  const c = (document.getElementById("comentarioDirecao")?.value || "").trim();
  if (st === "alterar" && !c) { avisar("Descreva as alterações necessárias."); document.getElementById("comentarioDirecao")?.focus(); return; }
  const chave = `dev|${ped.id}|${st}|${c}`;
  let d = pegarPronto(chave);
  if (!d) {
    botao.disabled = true;
    try {
      const dev = { v: 1, t: "dev", id: ped.id, pid: ped.pid, ver: ped.ver, st, c, quando: Date.now() };
      d = { dev, link: `${endereco()}#d=${await codificar(dev)}` };
    } catch (e) { console.error(e); avisar("Não foi possível gerar o link neste navegador."); }
    finally { botao.disabled = false; }
    if (!d) return;
    if (toqueVenceu()) return guardarPronto(chave, d, botao);
  }
  const { dev, link } = d;
  {
    const nome = (ped.prova.nome || ped.prova.titulo || "Prova") + (ped.prova.adaptacao ? ` - adaptada${ped.rot ? " para " + ped.rot : ""}` : "");
    const texto = `Prova "${nome}": ${st === "aprovada" ? "APROVADA" : "precisa de alterações"}.${c ? `\n\n${c}` : ""}`
      + `\n\nPara registrar no app: toque no link abaixo e, na página que abrir, toque em "Copiar resposta para o app". Depois abra o Controle de Classe e, na prova, toque em "Colar a resposta da direção".\n\nLink:`;
    const envio = ped.email ? enviarEmail(ped.email, `Prova ${st === "aprovada" ? "aprovada" : "com alterações"}: ${nome}`, texto, link)
      : compartilhar(`Resposta da direção: ${nome}`, texto, link);
    if (!(await envio)) return;
    Object.assign(ped, { status: st, comentario: c, respondido: dev.quando });
    guardar(true); redesenhar();
  }
}

// Professora: chegou a resposta da direção (#d=...)
async function receberDevolutiva(cod) {
  let dev;
  try { dev = limparDevolutiva(await decodificar(cod)); } catch { avisar("Esta resposta da direção está incompleta."); return false; }
  const achado = achar(dev.pid);
  if (!achado) { telaRespostaFora(dev, cod); return true; }
  const { p, ad, alvo } = achado;
  const r = aplicarDevolutiva(alvo, dev);
  if (r === "desconhecida") { avisar("Não achei este pedido de aprovação nesta prova."); return false; }
  guardar(true);
  const nome = (p.nome || p.titulo || "Prova") + (ad ? ` (adaptada${rotuloAd(ad) ? " para " + rotuloAd(ad) : ""})` : "");
  avisar(r === "antiga" ? `Resposta de uma versão anterior de "${nome}" registrada.` : r === "aprovada" ? `"${nome}" foi aprovada.` : `"${nome}": a direção pediu alterações.`);
  navegar(r !== "alterar" ? "#provas" : ad ? `#prova-adaptar/${p.id}/${ad.id}` : `#prova-editar/${p.id}`);
  return true;
}

// O link da direção abriu fora do app onde a prova está (no iPhone: Safari ou app do e-mail,
// e a prova está no app da Tela de Início). Mostra o que ela disse e ajuda a levar o link para lá.
let linkFora = "";
function telaRespostaFora(dev, cod) {
  linkFora = `${endereco()}#d=${cod}`;
  document.body.dataset.area = "provas";
  document.body.dataset.tela = "provas-fora";
  app.innerHTML = `<section class="cartao">
    <h1>Resposta da direção</h1>
    <p class="selo-aprov selo-${dev.st === "aprovada" ? "aprovada" : "alterar"}">${dev.st === "aprovada" ? "Aprovada" : "Pediu alterações"}</p>
    ${dev.c ? `<p class="comentario">${esc(dev.c)}</p>` : ""}
    <div class="linha-bts"><button class="botao grande" data-acao="copiar-link-fora">${icone("copia")} Copiar resposta para o app</button></div>
    <ol>
      <li>Toque em <b>Copiar resposta para o app</b>.</li>
      <li>Abra o Controle de Classe pelo ícone da Tela de Início.</li>
      <li>Na prova, toque em <b>Colar a resposta da direção</b>.</li>
    </ol>
    <p class="dica">Esta página abriu fora do app onde a prova está (no iPhone, o link do e-mail abre no Safari ou no próprio app de e-mail). Por isso a resposta precisa ser levada para lá.</p>
  </section>`;
}

// Professora tocou em "Colar a resposta da direção": lê o link copiado (o iPhone pergunta "Colar?").
async function colarDevolutiva(id) {
  let t = "";
  try { t = await navigator.clipboard.readText(); } catch { /* sem permissão: vai para a caixa de colar */ }
  const cod = codigoDoLink(t, "d");
  if (cod) return receberDevolutiva(cod);
  colarAberto = id;
  avisar("Não achei o link copiado. Cole aqui o link do e-mail da direção.");
  const ach = achar(id);
  const destino = ach?.ad ? `#prova-adaptar/${ach.p.id}/${id}` : `#prova-editar/${id}`;
  if (location.hash === destino) desenhar(); else location.hash = destino;
}

// Resposta do aluno que voltou (#r=... ou colada): guarda e mostra corrigida.
async function receberResposta(cod) {
  let r;
  try { r = limparResposta(await decodificar(cod)); } catch { avisar("Essa resposta está incompleta. Peça para mandar de novo."); return false; }
  const ja = r.e && E.resultados.find((x) => x.envioId === r.e);
  const res = ja || { id: novoId(), envioId: r.e };
  Object.assign(res, { recebido: Date.now(), r });
  if (!ja) E.resultados.push(res);
  guardar(true);
  navegar(`#prova-resultado/${res.id}`);
  return true;
}

// ---------- toques ----------
document.addEventListener("click", async (e) => {
  if (!naArea() || modoLink) return;
  const b = e.target.closest("[data-acao], [data-atalho]");
  if (!b || b.tagName === "INPUT" && b.type === "file") return;
  const p = provaAtual();
  const qEl = b.closest("[data-q]");
  const q = qEl && p?.questoes.find((x) => x.id === qEl.dataset.q);
  const acao = b.dataset.acao;
  // Adaptação: a da tela Adaptar, ou a do item da lista (data-prova + data-ad)
  const pAd = b.dataset.prova ? E.provas.find((x) => x.id === b.dataset.prova) : p;
  const ad = pAd && adaptadasDe(pAd).find((a) => a.id === (b.dataset.ad || rota().sub));

  if (b.dataset.atalho) {                                     // chips dos atalhos
    const s = sessaoDe(ad);
    const k = b.dataset.atalho;
    s.atalhos = s.atalhos.includes(k) ? s.atalhos.filter((x) => x !== k) : [...s.atalhos, k];
    s.aj = { ...juntarAtalhos(s.atalhos), questoes: s.aj.questoes };
    guardarAd(ad, s);                                         // o aluno escolhido continua
    return redesenhar();
  }

  switch (acao) {
    case "prova-branco": {
      const n = { id: novoId(), nome: "Prova nova", criada: hojeISO(), titulo: "", instrucoes: [], meta: {}, questoes: [novaQuestao()] };
      E.provas.push(n); guardar(true);
      location.hash = `#prova-editar/${n.id}`;
      return;
    }
    case "prova-apagar": {
      const alvo = E.provas.find((x) => x.id === b.dataset.id);
      if (!alvo) return;
      const nAd = adaptadasDe(alvo).filter((a) => !a.nova).length;
      if (!(await confirmar(`Apagar a prova "${alvo.nome || alvo.titulo}"${nAd ? ` e ${nAd === 1 ? "a adaptação dela" : `as ${nAd} adaptações dela`}` : ""}? Esta ação não pode ser desfeita.`, "Apagar"))) return;
      E.provas = E.provas.filter((x) => x !== alvo); guardar(true);
      avisar("Prova apagada.");
      return rota().tela === "inicio" ? desenhar() : navegar("#provas");
    }
    case "q-mais": {
      const i = b.dataset.depois ? p.questoes.findIndex((x) => x.id === b.dataset.depois) + 1 : 0;
      p.questoes.splice(i, 0, novaQuestao()); guardar(); return redesenhar();
    }
    case "q-subir": case "q-descer": {
      const i = p.questoes.indexOf(q), j = acao === "q-subir" ? i - 1 : i + 1;
      [p.questoes[i], p.questoes[j]] = [p.questoes[j], p.questoes[i]]; guardar(); return redesenhar();
    }
    case "q-apagar":
      if (!(await confirmar("Remover esta questão da prova?", "Tirar"))) return;
      p.questoes = p.questoes.filter((x) => x !== q); guardar(); return redesenhar();
    case "destacar": {
      const t = qEl.querySelector("textarea[data-qc=enunciado]");
      const [a, z] = [t.selectionStart, t.selectionEnd];
      if (a === z) { avisar("Selecione as palavras."); return; }
      const sel = t.value.slice(a, z);
      const tirar = /^\*\*[\s\S]+\*\*$/.test(sel);
      t.value = t.value.slice(0, a) + (tirar ? sel.slice(2, -2) : `**${sel.trim()}**`) + t.value.slice(z);
      q.enunciado = t.value; guardar(); return;
    }
    case "certa":
      q.alternativas.forEach((x, k) => { x.correta = k === Number(b.dataset.i); }); guardar(); return;
    case "sub-mais":
      (q[b.dataset.sub] ||= []).push(b.dataset.sub === "itens" ? { texto: "", linhas: 2 } : b.dataset.sub === "alternativas" ? { texto: "", correta: false } : { texto: "" });
      guardar(); return redesenhar();
    case "sub-apagar":
      q[b.dataset.sub].splice(Number(b.dataset.i), 1); guardar(); return redesenhar();
    case "trazer-abrir": trazerAberto = p.id; return redesenhar();
    case "trazer-fechar": trazerAberto = ""; return redesenhar();
    case "trazer-ok": {
      const marcadas = [...document.querySelectorAll("[data-trazer]:checked")].map((x) => x.dataset.trazer.split(":"));
      if (!marcadas.length) { avisar("Marque as questões a copiar."); return; }
      for (const [pid, qid] of marcadas) {
        const orig = E.provas.find((x) => x.id === pid)?.questoes.find((x) => x.id === qid);
        if (orig) p.questoes.push({ ...structuredClone(orig), id: novoId() });
      }
      trazerAberto = ""; guardar(true);
      avisar(`${marcadas.length} quest${marcadas.length > 1 ? "ões copiadas" : "ão copiada"} para o fim da prova.`);
      return redesenhar();
    }
    case "img-apagar":
      q.imagens.splice(Number(b.dataset.i), 1); guardar(); return redesenhar();
    case "baixar-word": case "imprimir": case "enviar-link": case "enviar-treino":
      if (ad?.nova && acao !== "enviar-treino") { delete ad.nova; guardar(); }   // usou: fica na lista
  }
  switch (acao) {
    case "original-word": { const po = E.provas.find((x) => x.id === b.dataset.id); return po && entregar(nomeOriginal(po) + ".docx", wordNormal(po)); }
    case "original-pdf": { const po = E.provas.find((x) => x.id === b.dataset.id); return po && imprimirCom(po, structuredClone(AJ_ORIGINAL), nomeOriginal(po), true); }
    case "baixar-word": return ad && baixarWord(pAd, ad);
    case "imprimir": return ad && imprimir(pAd, ad);
    case "enviar-link": return ad && enviarLink(pAd, ad, b);
    case "enviar-treino": return ad && enviarLink(pAd, ad, b, true);
    case "adapt-nova": {                                        // mais uma adaptação da mesma prova
      if (!pAd) return;
      const base = b.dataset.copiar && ad;
      const nova = novaAdaptacao(pAd, base);
      if (base) avisar("Cópia criada. Escolha o aluno e ajuste as adaptações.");
      location.hash = `#prova-adaptar/${pAd.id}/${nova.id}`;
      return;
    }
    case "ver-previa": document.querySelector(".previa-col")?.scrollIntoView({ behavior: "smooth" }); return;
    case "adapt-salvar": {
      if (!ad) return;
      const s = sessaoDe(ad);
      if (s.outro && !s.quem.trim()) { avisar("Informe o nome ou apelido do aluno (ou escolha Nenhum)."); document.getElementById("quemOutro")?.focus(); return; }
      // Guarda também no perfil do aluno: na próxima prova as adaptações já vêm marcadas.
      const { questoes, ...ajPerfil } = s.aj;
      let al = E.alunos.find((a) => a.id === s.alunoId) || (s.classeId && E.alunos.find((a) => a.classeId === s.classeId));
      if (!al && (s.classeId || s.outro)) {
        al = { id: novoId(), apelido: s.classeId ? primeiro(s.quem) : s.quem.trim(), aj: {}, ...(s.classeId ? { classeId: s.classeId } : {}) };
        E.alunos.push(al);
      }
      if (al) { al.aj = structuredClone(ajPerfil); s.alunoId = al.id; s.classeId = ""; s.quem = ""; s.outro = false; }
      guardarAd(ad, s); guardar(true);
      avisar(`Adaptação salva${rotuloAd(ad) ? ` (${rotuloAd(ad)})` : ""}. Disponível na lista, abaixo da prova.`);
      return navegar("#provas");
    }
    case "adapt-apagar": {
      if (!ad) return;
      const r = rotuloAd(ad);
      if (!(await confirmar(`Apagar a adaptação${r ? ` de ${r}` : ""}? A prova original será mantida.`, "Apagar"))) return;
      pAd.adaptadas = pAd.adaptadas.filter((a) => a !== ad); delete sessao[ad.id]; guardar(true);
      avisar("Adaptação apagada.");
      return rota().tela === "adaptar" ? navegar("#provas") : desenhar();
    }
    case "pedir-aprovacao": case "pedir-aprovacao-email": {
      const alvo = achar(b.dataset.id)?.alvo || p;
      if (!alvo) return;
      if (alvo.provaId) { const a = achar(alvo.id).ad; if (a.nova) { delete a.nova; guardar(true); } }   // pediu aprovação: fica na lista
      return pedirAprovacao(alvo, b, acao === "pedir-aprovacao-email");
    }
    case "aprovar": case "pedir-alteracao": case "reenviar-resposta": {
      const ped = E.aprovacoes.find((x) => x.id === rota().id);
      if (!ped) return;
      if (acao === "reenviar-resposta") return responderPedido(ped, ped.status, b);
      return responderPedido(ped, acao === "aprovar" ? "aprovada" : "alterar", b);
    }
    case "marcar-aprovada": case "marcar-alterar": {
      const alvo = achar(b.dataset.id)?.alvo;
      const a = alvo?.aprovacao;
      if (!a) return;
      const c = (document.getElementById("comentarioManual")?.value || "").trim();
      const st = acao === "marcar-aprovada" ? "aprovada" : "alterar";
      if (st === "alterar" && !c) { avisar("Escreva o que a direção pediu para mudar."); return; }
      const h = a.historico.find((x) => x.id === a.pedidoId);
      Object.assign(a, { status: st, comentario: c, respondido: Date.now() });
      if (h) Object.assign(h, { status: st, comentario: c, respondido: a.respondido, manual: true });
      guardar(true); return redesenhar();
    }
    case "mudar-decisao": {
      const ped = E.aprovacoes.find((x) => x.id === rota().id);
      if (ped) { ped.status = "pendente"; guardar(); redesenhar(); }
      return;
    }
    case "pedido-apagar": {
      const ped = E.aprovacoes.find((x) => x.id === b.dataset.id);
      if (!ped || !(await confirmar("Remover este pedido do painel?", "Tirar"))) return;
      E.aprovacoes = E.aprovacoes.filter((x) => x !== ped); guardar(true);
      location.hash = "#provas-aprovacoes"; return desenhar();
    }
    case "colar-devolutiva": return colarDevolutiva(b.dataset.id);
    case "devolutiva-colar": {
      const cod = codigoDoLink(document.getElementById("colarDevolutiva")?.value, "d");
      if (!cod) { avisar("Não achei o link da direção no que foi colado. Copie o link que veio no e-mail dela."); return; }
      return receberDevolutiva(cod);
    }
    case "copiar-link-fora": {
      try { await navigator.clipboard.writeText(linkFora); avisar("Copiado. Abra o app pela tela de início e toque em Colar."); }
      catch { avisar("Não foi possível copiar. Toque e segure o link no e-mail e escolha Copiar."); }
      return;
    }
    case "resp-colar": {
      const cod = codigoDaResposta(document.getElementById("colarResp")?.value);
      if (!cod) { avisar("Cole a mensagem que o aluno mandou (com o link)."); return; }
      return receberResposta(cod);
    }
    case "corrigir-q": {                       // a professora corrige a questão de escrever
      const res = E.resultados.find((x) => x.id === b.dataset.res);
      if (!res) return;
      const i = Number(b.dataset.i), v = Number(b.dataset.v);
      res.manual ||= {};
      if (res.manual[i] === v) delete res.manual[i]; else res.manual[i] = v;   // tocar de novo desfaz
      guardar(); return redesenhar();
    }
    case "resultado-apagar": {
      const res = E.resultados.find((x) => x.id === b.dataset.id);
      if (!res || !(await confirmar("Apagar esta resposta?", "Apagar"))) return;
      E.resultados = E.resultados.filter((x) => x !== res); guardar(true);
      if (rota().tela === "resultado") { location.hash = "#provas-respostas"; return; }
      return desenhar();
    }
    case "perfil-salvar": {
      const da = document.getElementById("alunoTurma")?.value || "";
      const doTurma = da && ctx.turma()?.alunos.find((a) => a.id === da);
      const ap = doTurma ? doTurma.nome.trim().split(/\s+/)[0] : document.getElementById("apelidoNovo").value.trim();
      if (!ap) { avisar("Escolha um aluno da turma ou informe um apelido."); return; }
      const s = sessaoDe(ad);
      const { questoes, ...aj } = s.aj;
      const velho = doTurma && E.alunos.find((a) => a.classeId === doTurma.id);
      if (velho) { velho.aj = aj; s.alunoId = velho.id; guardarAd(ad, s); guardar(true); avisar(`Adaptações de ${doTurma.nome} atualizadas.`); return redesenhar(); }
      const novo = { id: novoId(), apelido: ap, aj, ...(doTurma ? { classeId: doTurma.id } : {}) };
      E.alunos.push(novo); s.alunoId = novo.id; guardarAd(ad, s); guardar(true);
      avisar(`Perfil de ${ap} salvo.`); return redesenhar();
    }
    case "perfil-atualizar": {
      const s = sessaoDe(ad);
      const al = E.alunos.find((a) => a.id === s.alunoId);
      const { questoes, ...aj } = s.aj;
      if (al) { al.aj = aj; guardar(true); avisar(`Perfil de ${al.apelido} atualizado.`); }
      return;
    }
    case "perfil-apagar": {
      const al = E.alunos.find((a) => a.id === b.dataset.id);
      if (!al || !(await confirmar(`Apagar o perfil de ${al.apelido}?`, "Apagar"))) return;
      E.alunos = E.alunos.filter((a) => a !== al); guardar(true); return desenhar();
    }
    case "logo-tirar":
      E.logo = null; guardar(true); return desenhar();
    case "copia-salvar": {
      const r = await salvarCopia(`provas-adaptadas-${hojeISO()}.json`, JSON.stringify(E));
      if (r !== "cancelado") avisar("Cópia salva."); return;
    }
    case "apagar-tudo":
      if (!(await confirmar("Apagar as provas, as adaptações, as respostas e o cabeçalho deste aparelho? A Chamada não será alterada. Esta ação não pode ser desfeita sem uma cópia de segurança.", "Apagar as provas"))) return;
      E = vazio(); guardar(true); location.hash = "#provas"; return desenhar();
  }
});

document.addEventListener("input", (e) => {
  if (!naArea() || modoLink) return;
  const t = e.target;
  const p = provaAtual();
  if (t.dataset.e === "senha") { t.value = t.value.replace(/\D/g, "").slice(0, 6); E.senha = t.value.length >= 4 ? t.value : ""; guardar(); return; }
  if (t.dataset.e) { E[t.dataset.e] = t.value; guardar(); return; }
  if (t.dataset.apelido) { const al = E.alunos.find((a) => a.id === t.dataset.apelido); if (al) { al.apelido = t.value; guardar(); } return; }
  if (!p) return;
  if (t.id === "quemOutro") { const ad = adAtual(p); if (ad) { const s = sessaoDe(ad); s.quem = t.value.slice(0, 40); guardarAd(ad, s); } return; }
  if (t.id === "adNome") { const ad = adAtual(p); if (ad) { ad.nome = t.value.slice(0, 40); delete ad.nova; guardar(); } return; }
  if (t.dataset.p) {
    if (t.dataset.p === "instrucoes") p.instrucoes = t.value.split("\n").map((x) => x.trim()).filter(Boolean);
    else if (t.dataset.p.startsWith("meta.")) (p.meta ||= {})[t.dataset.p.slice(5)] = t.value;
    else p[t.dataset.p] = t.value;
    if (t.tagName === "TEXTAREA") crescer(t);
    guardar(); return;
  }
  const qEl = t.closest("[data-q]");
  const q = qEl && p.questoes.find((x) => x.id === qEl.dataset.q);
  if (!q) return;
  if (t.dataset.img) { const im = q.imagens[Number(t.dataset.img)]; if (im) { im.desc = t.value; guardar(); } return; }
  if (t.dataset.qc && t.dataset.qc !== "tipo") {
    q[t.dataset.qc] = t.type === "number" ? Math.max(0, Number(t.value) || 0) : t.value;
    if (t.tagName === "TEXTAREA") crescer(t);
    guardar(); return;
  }
  if (t.dataset.sub && t.type !== "radio") {
    const item = q[t.dataset.sub][Number(t.dataset.i)];
    if (t.dataset.campo === "linhas") item.linhas = Math.max(0, Number(t.value) || 0);
    else if (t.dataset.campo === "certa") item.certa = t.value;
    else item.texto = t.value;
    guardar();
  }
});

document.addEventListener("change", async (e) => {
  if (!naArea() || modoLink) return;
  const t = e.target;
  const p = provaAtual();
  if (t.id === "arquivoWord" && t.files[0]) { await abrirWord(t.files[0]); t.value = ""; return; }
  if (t.dataset.acao === "logo" && t.files[0]) {
    const f = t.files[0];
    E.logo = await encolherImagem({ tipo: f.type || "image/png", dados: new Uint8Array(await f.arrayBuffer()) });
    guardar(true); avisar("Logo salva. Ela aparece no cabeçalho das provas."); return desenhar();
  }
  if (t.dataset.acao === "copia-abrir" && t.files[0]) {
    try {
      const novo = normalizar(JSON.parse(await t.files[0].text()));
      if (!(await confirmar(`Substituir os dados deste aparelho pela cópia (${novo.provas.length} provas, ${novo.alunos.length} perfis)?`, "Trocar"))) return;
      E = novo; guardar(true); avisar("Cópia aberta."); location.hash = "#provas"; desenhar();
    } catch (err) { avisar(err.message || "Esse arquivo não é uma cópia do app."); }
    t.value = ""; return;
  }
  if (!p) return;
  const qEl = t.closest("[data-q]");
  const q = qEl && p.questoes.find((x) => x.id === qEl.dataset.q);
  if (t.dataset.qc === "tipo" && q) {
    q.tipo = t.value;
    if (q.tipo === "multipla" && !q.alternativas?.length) q.alternativas = [{ texto: "", correta: false }, { texto: "", correta: false }];
    if (q.tipo === "vf" && !q.itensVF?.length) q.itensVF = [{ texto: "" }];
    if (q.tipo === "itens" && !q.itens?.length) q.itens = [{ texto: "", linhas: 2 }, { texto: "", linhas: 2 }];
    guardar(); return redesenhar();
  }
  if (t.dataset.acao === "img-mais" && t.files[0] && q) {
    const f = t.files[0];
    q.imagens.push(await encolherImagem({ tipo: f.type || "image/png", dados: new Uint8Array(await f.arrayBuffer()) }));
    guardar(); return redesenhar();
  }
  // tela Adaptar
  const ad = rota().tela === "adaptar" ? adAtual(p) : null;
  if (!ad) return;
  const s = sessaoDe(ad);
  if (t.id === "validadeSel") { p.validade = t.value; guardar(); return; }
  if (t.id === "perfilSel") {
    s.outro = t.value === "outro";
    if (s.outro) { s.alunoId = ""; s.classeId = ""; s.quem = ""; }       // fora da turma: escreve o nome
    else if (t.value.startsWith("c:")) {          // aluno da turma sem adaptações guardadas: escolhe agora
      const id = t.value.slice(2);
      s.alunoId = ""; s.classeId = id; s.quem = ctx.turma()?.alunos.find((a) => a.id === id)?.nome || "";
    } else {                                      // aluno com adaptações guardadas: elas vêm junto
      const al = E.alunos.find((a) => a.id === t.value);
      s.alunoId = t.value; s.classeId = ""; s.quem = ""; s.atalhos = [];
      if (al) s.aj = { ...structuredClone(PADRAO), ...(al.aj || {}), questoes: s.aj.questoes };
    }
  } else if (t.dataset.aj) {
    s.aj[t.dataset.aj] = t.type === "checkbox" ? t.checked : Number(t.value);
  } else if (t.dataset.qsel) {
    const todas = p.questoes.map((x) => x.id);
    const marcadas = new Set(s.aj.questoes || todas);
    t.checked ? marcadas.add(t.dataset.qsel) : marcadas.delete(t.dataset.qsel);
    s.aj.questoes = marcadas.size === todas.length ? null : todas.filter((id) => marcadas.has(id));
  } else if (t.dataset.orient) {
    const o = new Set(s.aj.orientacoes);
    t.checked ? o.add(t.dataset.orient) : o.delete(t.dataset.orient);
    s.aj.orientacoes = [...o];
  } else return;
  guardarAd(ad, s);
  redesenhar();
});

// Grupos do Adaptar que a professora abriu continuam abertos quando a tela redesenha.
document.addEventListener("toggle", (e) => {
  const d = e.target;
  if (!naArea() || !d.classList?.contains("grupo-aj")) return;
  const ad = adAtual(provaAtual());
  if (!ad) return;
  const ab = sessaoDe(ad).abertos;
  d.open ? ab.add(d.dataset.grupo) : ab.delete(d.dataset.grupo);
}, true);

// ---------- começar (chamado pelo app principal) ----------
// Devolve true se a tela já foi desenhada aqui (link de prova, resposta, pedido ou devolutiva).
export async function iniciar(ligacao) {
  ctx = { ...ctx, ...ligacao };
  if (location.hash.startsWith("#p=")) { document.body.dataset.area = "provas"; await abrirLink(location.hash.slice(3)); return true; }
  E = await carregar();
  const j = await receberDoEndereco();
  permanente = await dadosPermanentes();
  return j;
}

// Link de volta (resposta do aluno #r=, pedido #a=, devolutiva #d=) no endereço.
// Serve na abertura e também quando o link cai numa aba com o app já aberto
// (aí o navegador só troca o "#..." e não recarrega a página).
export const ehLinkDeVolta = (h = location.hash) => /^#[rad]=/.test(h);
export async function receberDoEndereco() {
  const chegou = { "#r=": [receberResposta, "#provas-respostas"], "#a=": [receberPedido, "#provas-aprovacoes"], "#d=": [receberDevolutiva, "#provas"] }[location.hash.slice(0, 3)];
  if (!chegou || modoLink) return false;
  const cod = location.hash.slice(3);
  history.replaceState(null, "", chegou[1]);
  if (!(await chegou[0](cod))) desenhar();
  return true;
}


// Cópia de segurança junto com a da Chamada.
export const dadosParaCopia = () => E;
export async function restaurarCopia(d) { E = normalizar(d); await salvar(E); }
export async function apagarProvas() { E = vazio(); await salvar(E); }
export const resumoCopia = (d) => `${d?.provas?.length || 0} prova(s)`;
