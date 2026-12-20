// papel.js — desenha a prova adaptada (o que adaptacoes.montar() devolve) como folhas A4
import { porLinha } from "./docx-escrever.js";
// em HTML. Serve para a prévia na tela e para imprimir / salvar em PDF. Segue o mesmo
// desenho do Word (docx-escrever.js): cabeçalho limpo com a logo, título, questões.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const linhaHtml = (l) => l.map((p) => (p.b ? `<b>${esc(p.t)}</b>` : esc(p.t))).join("");

export function cabecalhoHtml(m, { escola = "", professora = "", disciplina = "", serie = "", periodo = "", logo = null } = {}) {
  const M = (t) => (m.aj.caixaAlta ? t.toLocaleUpperCase("pt-BR") : t);
  const dados = [`${esc(M("Data"))}: <span class="p-traco"></span>/<span class="p-traco"></span>/<span class="p-traco"></span>`, ...[professora && `${M("Professora")}: ${M(professora)}`, disciplina && M(disciplina), serie && M(serie), periodo && M(periodo)]
    .filter(Boolean).map(esc)].join("<span class=\"pt\">·</span>");
  return `<header class="p-cab${logo ? " com-logo" : ""}">
    ${logo ? `<img class="p-logo" src="${esc(logo.src)}" alt="">` : ""}
    <div class="p-cab-txt">
      ${escola ? `<div class="p-escola">${esc(M(escola))}</div>` : ""}
      <div class="p-nome">${esc(M("Nome"))}: <span class="p-traco longo"></span></div>
      <div class="p-dados">${dados}</div>
    </div>
  </header>`;
}

function questaoHtml(q, aj, compacto = false) {
  const enun = q.linhas.map((l, k) => `<p>${k === 0 ? `<b class="p-num">${q.numero}.</b> ` : ""}${linhaHtml(l)}${k === q.linhas.length - 1 && q.valor ? ` <span class="p-valor">(${esc(q.valor)})</span>` : ""}</p>`).join("");
  const imgs = q.imagens.map((i) => `<div class="p-img"><img src="${esc(i.src)}" alt="${esc(i.desc || "")}"></div>`).join("");
  const letra = (l) => (aj.caixaAlta ? l.toUpperCase() : l);
  const alts = q.alternativas.map((a) => `<p class="p-alt">${a.cor ? `<span class="p-cor" style="color:#${a.cor.hex}" title="${a.cor.nome}">${a.cor.simbolo}</span>` : ""}${aj.caixasMarcar ? `<span class="p-caixa"></span>` : `<span class="p-par">(&nbsp;&nbsp;&nbsp;)</span>`}<b>${letra(a.letra)})</b> ${a.linhas.map(linhaHtml).join(" ")}</p>`).join("");
  const linhas = (n) => Array.from({ length: n }, () => `<div class="p-linha"></div>`).join("");
  const itens = q.itens.map((it) => `${it.linhas.map((l, k) => `<p class="p-item">${k === 0 ? `<b>${letra(it.letra)})</b> ` : ""}${linhaHtml(l)}</p>`).join("")}${linhas(it.linhasResposta)}`).join("");
  const vf = q.itensVF.map((v) => aj.vfCircular
    ? `<p class="p-alt p-vf">${v.linhas.map(linhaHtml).join(" ")} <span class="p-vfc"><b>V</b><b>F</b></span></p>`
    : `<p class="p-alt"><span class="p-par">(&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)</span> ${v.linhas.map(linhaHtml).join(" ")}</p>`).join("");
  const feito = aj.checkFeito ? `<p class="p-feito"><span class="p-caixa peq"></span>${aj.caixaAlta ? "TERMINEI" : "Terminei"}</p>` : "";
  const lado = compacto && !aj.caixasMarcar && !aj.coresOpcoes ? porLinha(q, aj.letra) : 1;   // alternativas curtas lado a lado (economiza papel)
  return `<section class="p-q${aj.bordaQuestao ? " borda" : ""}">${enun}${imgs}${lado > 1 ? `<div class="p-lado" style="--lado:${lado}">${alts}</div>` : alts}${itens}${vf}${linhas(q.linhasResposta)}${feito}</section>`;
}

// Devolve as folhas (cada .p-folha vira uma página na impressão).
export function papelHtml(m, cab) {
  const aj = m.aj;
  const estilo = `--letra:${aj.letra}pt;--entre:${aj.entrelinhas * 1.2};--espaco:${aj.espacoLetras ? (aj.letra * 0.12).toFixed(1) + "pt" : "normal"};--img:${aj.imagensMaiores ? "12cm" : "7cm"}`;
  const topo = `${cabecalhoHtml(m, cab)}
    ${m.titulo ? `<h1 class="p-titulo">${esc(m.titulo)}</h1>` : ""}
    ${m.mensagem ? `<p class="p-msg">${esc(m.mensagem)}</p>` : ""}
    ${m.instrucoes.map((l) => `<p class="p-instr">${linhaHtml(l)}</p>`).join("")}`;
  const folhas = m.paginas.map((pag, i) => `<div class="p-folha" style="${estilo}">${i === 0 ? topo : ""}${pag.map((q) => questaoHtml(q, aj, !!cab?.compacto)).join("")}</div>`);
  if (!m.total) folhas[0] = `<div class="p-folha" style="${estilo}">${topo}<p class="p-vazio">Nenhuma questão escolhida.</p></div>`;
  if (m.orientacoes.length) folhas.push(`<div class="p-folha p-orient"><h2>Orientações para quem aplica a prova</h2><p class="p-sub">Esta folha não vai para o aluno.</p><ul>${m.orientacoes.map((o) => `<li>${esc(o)}</li>`).join("")}</ul></div>`);
  return folhas.join("");
}
