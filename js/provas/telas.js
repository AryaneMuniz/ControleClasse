// telas.js — desenha as telas (só HTML; quem reage aos toques é o app.js).

import { icone } from "./icones.js";
import { ATALHOS, ORIENTACOES, PADRAO } from "./adaptacoes.js";
import { esc } from "./papel.js";
import { corrigir, numBR, letraDe } from "./correcao.js";
import { situacao, alvoAprov, COM_DIRECAO, COM_LINK } from "./aprovacao.js";

export { esc };

// O que dá para ajustar, agrupado como aparece na tela "Adaptar".
export const GRUPOS = [
  { titulo: "Letra e espaço", campos: [
    { k: "letra", rot: "Tamanho da letra", ops: [[12, "12"], [14, "14"], [16, "16"], [18, "18"], [20, "20"], [24, "24"]] },
    { k: "entrelinhas", rot: "Espaço entre as linhas", ops: [[1.15, "Normal"], [1.5, "Maior"], [2, "Bem maior"]] },
    { k: "espacoLetras", rot: "Mais espaço entre as letras" },
    { k: "caixaAlta", rot: "Tudo em letra maiúscula" },
  ] },
  { titulo: "Organização da folha", campos: [
    { k: "bordaQuestao", rot: "Cada questão numa caixa" },
    { k: "checkFeito", rot: "Quadradinho \"Terminei\" em cada questão" },
    { k: "mensagemInicio", rot: "Mensagem tranquilizadora no começo" },
  ] },
  { titulo: "Enunciados", campos: [
    { k: "destacarComandos", rot: "Negrito nos comandos (leia, marque, circule...)" },
    { k: "frasesSeparadas", rot: "Uma frase por linha" },
  ] },
  { titulo: "Respostas", campos: [
    { k: "soObjetivas", rot: "Só questões de marcar (tira as dissertativas)" },
    { k: "alternativasMax", rot: "Alternativas", ops: [[0, "Todas"], [3, "Até 3"], [2, "Só 2"]] },
    { k: "caixasMarcar", rot: "Quadrado grande para marcar" },
    { k: "coresOpcoes", rot: "Cada alternativa com uma cor e forma (azul, amarelo...)" },
    { k: "vfCircular", rot: "Circular V ou F" },
    { k: "linhasExtra", rot: "Linhas a mais para escrever", ops: [[0, "Nenhuma"], [1, "+1"], [2, "+2"], [3, "+3"], [4, "+4"]] },
    { k: "imagensMaiores", rot: "Imagens maiores" },
  ] },
  ...(!COM_LINK ? [] : [{ titulo: "Prova com som (no tablet)", campos: [
    { k: "som", rot: "Prova com som: o aluno faz no tablet e ouve as questões (vai por link)" },
    { k: "vozVel", soComSom: true, rot: "Velocidade da voz", ops: [[0.7, "Devagar"], [0.9, "Normal"], [1.05, "Um pouco mais rápida"]] },
  ] }]),
];

const TIPOS = { multipla: "Múltipla escolha", vf: "Verdadeiro ou falso", aberta: "Resposta escrita", itens: "Itens a), b) com resposta" };

const dataBR = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const dataHora = (t) => (t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const hora = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// Resumo curto de um perfil: "Letra 18 · Caixa alta..."
export function resumoAj(aj) {
  const r = GRUPOS.flatMap((g) => itensDoGrupo(g, aj));
  if (aj.orientacoes?.length) r.push(`${aj.orientacoes.length} orientaç${aj.orientacoes.length > 1 ? "ões" : "ão"} para quem aplica`);
  return r.join(" · ") || "Sem adaptações";
}
// O que está marcado num grupo (para o resumo e para o título do grupo fechado).
function itensDoGrupo(g, aj) {
  const r = [];
  for (const c of g.campos) {
    if (c.soComSom && !aj.som) continue;
    const v = aj[c.k];
    if (c.ops) { const op = c.ops.find(([x]) => x === v); if (op && v && !(c.k === "letra" && v === 14) && !(c.k === "entrelinhas" && v === 1.15) && !(c.k === "vozVel" && v === 0.9)) r.push(c.k === "vozVel" ? `Voz ${op[1].toLowerCase()}` : c.k === "letra" ? `Letra ${v}` : c.k === "entrelinhas" ? `Entrelinhas ${op[1].toLowerCase()}` : c.k === "alternativasMax" ? `Alternativas: ${op[1].toLowerCase()}` : c.k === "linhasExtra" ? `${op[1]} linhas` : op[1]); }
    else if (v) r.push(c.rot);
  }
  return r;
}

// ---------- Início ----------
// Adaptações de uma prova, cada uma um item com os próprios botões.
const rotuloAd = (E, ad, turma) => {
  const al = E.alunos.find((a) => a.id === ad.alunoId);
  const quem = al ? nomeDo(al, turma) : ad.quem || "";
  return ad.nome?.trim() ? `${ad.nome.trim()}${quem && quem !== ad.nome.trim() ? ` (${quem})` : ""}` : quem || "Sem nome";
};
const curto = (t) => { const r = t.split(" · "); return r.length > 3 ? `${r.slice(0, 3).join(" · ")} e mais ${r.length - 3}` : t; };
function listaAdaptadas(E, p, turma) {
  const ads = (p.adaptadas || []).filter((a) => !a.nova);
  if (!ads.length) return "";
  return `<p class="adaptadas-tit">Adaptações desta prova${COM_DIRECAO ? ` <span class="dica">(cada uma é aprovada à parte)</span>` : ""}</p><ul class="adaptadas">${ads.map((ad) => {
    const d = `data-prova="${p.id}" data-ad="${ad.id}"`;
    const alvo = alvoAprov(p, ad);
    return `<li class="adaptada">
      <div class="adaptada-txt"><h4>Adaptada · ${esc(rotuloAd(E, ad, turma))}</h4>
        <p class="dica">${esc(curto(resumoAj({ ...PADRAO, ...(ad.aj || {}) })))}${ad.aj?.questoes ? ` · ${ad.aj.questoes.length} de ${p.questoes.length} questões` : ""}</p>
        ${seloAprovacao(alvo)}</div>
      <div class="adaptada-bts">
        <button class="botao claro" data-acao="baixar-word" ${d}>${icone("word")} Word</button>
        <button class="botao claro" data-acao="imprimir" ${d}>${icone("imprimir")} PDF</button>
        ${COM_LINK && ad.aj?.som ? `<button class="botao claro" data-acao="enviar-link" ${d}>${icone("copia")} Link</button>` : ""}
        <a class="botao claro" href="#prova-adaptar/${p.id}/${ad.id}">${icone("adaptar")} Ajustar</a>
        <button class="botao claro perigo-texto" data-acao="adapt-apagar" ${d}>${icone("lixo")} Apagar</button>
        ${botoesAprovacao(E, alvo)}
      </div>
    </li>`;
  }).join("")}</ul>`;
}

export function telaInicio(E, turma) {
  const falta = !E.escola || !E.logo;
  const provas = [...E.provas].sort((a, b) => (b.criada || "").localeCompare(a.criada || ""));
  return `
  <section class="boas-vindas">
    <p class="dica">Abra a prova em Word e escolha as adaptações de cada aluno. Sai em Word ou PDF${COM_LINK ? ", e a prova com som vai por link para o tablet do aluno" : ""}.</p>
    <div class="acoes-inicio">
      <label class="botao grande" for="arquivoWord">${icone("word")} Abrir prova do Word</label>
      <button class="botao claro" data-acao="prova-branco">${icone("mais")} Começar em branco</button>
    </div>
    <details class="passo"><summary>A prova está no Google Drive?</summary>
      <ol><li>Abra a prova no app do Google Docs.</li>
        <li>Toque nos 3 pontinhos &gt; Compartilhar e exportar &gt; Salvar como Word (.docx).</li>
        <li>Volte aqui, toque em "Abrir prova do Word" e escolha o arquivo novo, na pasta do Drive.</li></ol>
      <p class="dica">Depois de adaptar, toque em "Word" e escolha "Drive" para guardar a prova pronta de volta lá.</p></details>
    ${falta ? `<p class="lembrete">${icone("ajustes")} <span>Coloque o nome e a logo do colégio em <a href="#provas-ajustes">Ajustes</a>. Eles entram no cabeçalho de todas as provas.</span></p>` : ""}
  </section>
  <h2>Suas provas ${provas.length ? `<small>${provas.length}</small>` : ""}</h2>
  ${provas.length ? `<ul class="lista-provas">${provas.map((p) => `
    <li class="cartao prova">
      <div class="prova-txt">
        <h3>${esc(p.nome || p.titulo || "Prova sem nome")}</h3>
        <p class="dica">${[p.meta?.disciplina, p.meta?.serie, `${p.questoes.length} quest${p.questoes.length === 1 ? "ão" : "ões"}`, dataBR(p.criada)].filter(Boolean).map(esc).join(" · ")}</p>
        ${seloAprovacao(p)}
      </div>
      <div class="prova-bts">
        <a class="botao" href="#prova-adaptar/${p.id}">${icone("adaptar")} ${p.adaptadas?.length ? "Adaptar para outro aluno" : "Adaptar"}</a>
        <a class="botao claro" href="#prova-editar/${p.id}">${icone("editar")} Revisar</a>
        <button class="botao claro" data-acao="original-word" data-id="${p.id}">${icone("word")} Word</button>
        <button class="botao claro" data-acao="original-pdf" data-id="${p.id}">${icone("imprimir")} PDF</button>
        <button class="botao claro perigo-texto" data-acao="prova-apagar" data-id="${p.id}">${icone("lixo")} Apagar</button>
        ${botoesAprovacao(E, p, p.adaptadas?.some((a) => !a.nova))}
      </div>
      ${listaAdaptadas(E, p, turma)}
    </li>`).join("")}</ul>`
    : `<p class="vazio">Nenhuma prova ainda. Abra o arquivo do Word da prova para começar.</p>`}`;
}

// ---------- Aprovação (lado da professora) ----------
const SITUACAO = { aguardando: "Aguardando aprovação", aprovada: "Aprovada", alterar: "Alterações pedidas" };
function seloAprovacao(p) {
  if (!COM_DIRECAO) return "";
  const a = situacao(p);
  if (!a) return "";
  return `<p class="selo-aprov selo-${a.status}">${SITUACAO[a.status]}${a.versao > 1 ? ` · versão ${a.versao}` : ""}${a.mudou ? " · mudou depois de aprovada" : ""}</p>`;
}
function botoesAprovacao(E, p, temAdaptadas = false) {
  if (!COM_DIRECAO) return "";
  const a = situacao(p);
  if (a?.status === "aprovada" && !a.mudou) return "";
  const rot = (a ? "Pedir de novo" : "Pedir aprovação") + (temAdaptadas ? " da original" : "");
  // Aguardando: o que importa é receber a resposta (pedir de novo fica no Revisar).
  if (a?.status === "aguardando") return `<button class="botao claro" data-acao="colar-devolutiva" data-id="${p.id}">${icone("check")} Colar a resposta da direção</button>`;
  return (E.emailDirecao ? `<button class="botao claro" data-acao="pedir-aprovacao-email" data-id="${p.id}">${icone("check")} ${rot}</button>`
    : `<button class="botao claro" data-acao="pedir-aprovacao" data-id="${p.id}">${icone("check")} ${rot}</button>`);
}
// No Revisar: o que a direção disse e como marcar à mão (quando ela responde só por e-mail).
function painelAprovacao(E, p, abrirColar = false) {
  if (!COM_DIRECAO) return "";
  const a = situacao(p);
  const pedir = `${E.emailDirecao ? `<button class="botao" data-acao="pedir-aprovacao-email" data-id="${p.id}">${icone("check")} ${a ? "Enviar de novo" : "Pedir aprovação"} por e-mail</button>` : ""}
    <button class="botao${E.emailDirecao ? " claro" : ""}" data-acao="pedir-aprovacao" data-id="${p.id}">${icone("copia")} ${E.emailDirecao ? "Por WhatsApp" : a ? "Enviar de novo para aprovação" : "Pedir aprovação"}</button>`;
  const marcar = a?.status === "aguardando" ? `<div class="linha-bts"><button class="botao" data-acao="colar-devolutiva" data-id="${p.id}">${icone("check")} Colar a resposta da direção</button></div>
    <p class="dica">Copie o link que veio no e-mail da direção e toque aqui.</p>
    <details class="passo"${abrirColar ? " open" : ""}><summary>Não deu para colar? Ou ela respondeu só por escrito?</summary>
      <label for="colarDevolutiva">Cole aqui o link (ou o e-mail inteiro) da direção</label>
      <textarea id="colarDevolutiva" rows="2" placeholder="Toque e segure para colar"></textarea>
      <div class="linha-bts"><button class="botao claro" data-acao="devolutiva-colar">Ler a resposta</button></div>
      <p class="dica">Ela respondeu só por escrito? Marque você mesma:</p>
      <textarea id="comentarioManual" rows="2" placeholder="O que a direção pediu (se pediu alterações)"></textarea>
      <div class="linha-bts"><button class="botao claro" data-acao="marcar-aprovada" data-id="${p.id}">Foi aprovada</button><button class="botao claro" data-acao="marcar-alterar" data-id="${p.id}">Pediu alterações</button></div></details>` : "";
  return `<section class="cartao aprov aprov-${a?.status || "nada"}">
    <h3>Aprovação da direção</h3>
    ${a ? `<p><b>${SITUACAO[a.status]}</b>${a.versao > 1 ? ` (versão ${a.versao})` : ""}</p>` : `<p class="dica">Quando a prova estiver pronta, mande para a direção ler e aprovar.${E.emailDirecao ? "" : ` Cadastre o e-mail da direção em <a href="#provas-ajustes">Ajustes</a> para mandar por e-mail.`}</p>`}
    ${a?.status === "alterar" && a.comentario ? `<p class="comentario">${esc(a.comentario)}</p><p class="dica">Faça as mudanças nesta tela e envie de novo.</p>` : ""}
    ${a?.mudou ? `<p class="adulto-alerta">A prova mudou depois de aprovada. Se a mudança for importante, envie de novo.</p>` : ""}
    ${a?.status === "aprovada" && !a.mudou ? "" : `<div class="linha-bts">${pedir}</div>`}
    ${marcar}
  </section>`;
}

// ---------- Revisar (editor) ----------
function linhaLista(rot, valor, attrs, extra = "") {
  return `<div class="linha-lista">${extra}<span class="letra-lista">${rot}</span><input type="text" value="${esc(valor)}" ${attrs}><button class="botao icone-so mini claro" data-acao="sub-apagar" ${attrs} aria-label="Tirar">${icone("fechar")}</button></div>`;
}

function questaoEditor(q, i, total) {
  const L = "abcdefghij";
  let corpo = "";
  if (q.tipo === "multipla") {
    corpo = `<div class="sub"><p class="sub-tit">Alternativas <span class="dica">marque a correta (o app precisa dela para tirar alternativas)</span></p>
      ${(q.alternativas || []).map((a, k) => linhaLista(L[k] + ")", a.texto, `data-sub="alternativas" data-i="${k}"`,
        `<label class="certa" title="Correta"><input type="radio" name="certa-${q.id}" data-acao="certa" data-i="${k}"${a.correta ? " checked" : ""}><span class="oculto">Correta</span></label>`)).join("")}
      <button class="botao mini claro" data-acao="sub-mais" data-sub="alternativas">${icone("mais")} Alternativa</button></div>`;
  } else if (q.tipo === "vf") {
    corpo = `<div class="sub"><p class="sub-tit">Frases para V ou F <span class="dica">escolha V ou F em cada uma, se quiser (é o gabarito)</span></p>
      ${(q.itensVF || []).map((v, k) => linhaLista("( )", v.texto, `data-sub="itensVF" data-i="${k}"`,
        `<select class="vf-certa" data-sub="itensVF" data-i="${k}" data-campo="certa" aria-label="Resposta certa da frase ${k + 1}"><option value="">?</option><option value="V"${v.certa === "V" ? " selected" : ""}>V</option><option value="F"${v.certa === "F" ? " selected" : ""}>F</option></select>`)).join("")}
      <button class="botao mini claro" data-acao="sub-mais" data-sub="itensVF">${icone("mais")} Frase</button></div>`;
  } else if (q.tipo === "itens") {
    corpo = `<div class="sub"><p class="sub-tit">Itens <span class="dica">e quantas linhas cada um tem para responder</span></p>
      ${(q.itens || []).map((it, k) => `<div class="linha-lista"><span class="letra-lista">${L[k]})</span><input type="text" value="${esc(it.texto)}" data-sub="itens" data-i="${k}"><label class="num-linhas"><span class="oculto">Linhas</span><input type="number" min="0" max="12" value="${it.linhas ?? 2}" data-sub="itens" data-i="${k}" data-campo="linhas"></label><button class="botao icone-so mini claro" data-acao="sub-apagar" data-sub="itens" data-i="${k}" aria-label="Tirar">${icone("fechar")}</button></div>`).join("")}
      <button class="botao mini claro" data-acao="sub-mais" data-sub="itens">${icone("mais")} Item</button></div>`;
  } else {
    corpo = `<div class="sub"><label class="campo-curto">Linhas para responder <input type="number" min="0" max="20" value="${q.linhas ?? 3}" data-qc="linhas"></label></div>`;
  }
  return `
  <article class="cartao questao" data-q="${q.id}">
    <header class="q-topo">
      <strong class="q-num">${i + 1}</strong>
      <select data-qc="tipo" aria-label="Tipo da questão">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}"${q.tipo === k ? " selected" : ""}>${v}</option>`).join("")}</select>
      <label class="valor">Valor <input type="text" inputmode="decimal" value="${esc(q.valor || "")}" data-qc="valor" placeholder="1,0"></label>
      <span class="q-mover">
        <button class="botao icone-so mini claro" data-acao="q-subir" aria-label="Subir"${i === 0 ? " disabled" : ""}>${icone("cima")}</button>
        <button class="botao icone-so mini claro" data-acao="q-descer" aria-label="Descer"${i === total - 1 ? " disabled" : ""}>${icone("baixo")}</button>
        <button class="botao icone-so mini claro" data-acao="q-apagar" aria-label="Apagar questão">${icone("lixo")}</button>
      </span>
    </header>
    <div class="enunciado">
      <div class="ferramentas"><button class="botao mini claro" data-acao="destacar" title="Selecione palavras e toque aqui">${icone("negrito")} Destacar</button><span class="dica">Selecione palavras e toque em Destacar. Elas ficam entre ** e saem em negrito.</span></div>
      <textarea data-qc="enunciado" rows="3" aria-label="Enunciado da questão ${i + 1}">${esc(q.enunciado)}</textarea>
    </div>
    <div class="imagens">
      ${(q.imagens || []).map((im, k) => `<figure><img src="${esc(im.src)}" alt="${esc(im.desc || "")}"><button class="botao icone-so mini" data-acao="img-apagar" data-i="${k}" aria-label="Tirar imagem">${icone("fechar")}</button>
        <input type="text" class="img-desc" data-img="${k}" value="${esc(im.desc || "")}" maxlength="300" placeholder="O que a imagem mostra (a voz lê)" aria-label="Descrição da imagem ${k + 1}"></figure>`).join("")}
      <label class="botao mini claro">${icone("mais")} Imagem<input type="file" accept="image/*" class="oculto" data-acao="img-mais"></label>
    </div>
    ${corpo}
  </article>
  <div class="entre"><button class="botao mini claro" data-acao="q-mais" data-depois="${q.id}">${icone("mais")} Questão aqui</button></div>`;
}

// Questões de outras provas, para trazer para esta.
function trazerHtml(E, p) {
  const outras = E.provas.filter((x) => x !== p && x.questoes.length);
  if (!outras.length) return `<section class="cartao"><p class="dica">Não há outras provas neste aparelho.</p><button class="botao claro" data-acao="trazer-fechar">Fechar</button></section>`;
  return `<section class="cartao trazer"><h3>Trazer questões de outra prova</h3>
    ${outras.map((o) => `<details><summary>${esc(o.nome || o.titulo || "Prova")} <span class="dica">(${o.questoes.length})</span></summary>
      ${o.questoes.map((q, i) => `<label class="op"><input type="checkbox" data-trazer="${o.id}:${q.id}"><span><b>${i + 1}.</b> ${esc(q.enunciado.replace(/\*\*/g, "").slice(0, 90))}${q.enunciado.length > 90 ? "..." : ""}</span></label>`).join("")}</details>`).join("")}
    <div class="linha-bts"><button class="botao" data-acao="trazer-ok">${icone("mais")} Trazer as marcadas</button><button class="botao claro" data-acao="trazer-fechar">Cancelar</button></div>
    <p class="dica">Elas entram no fim desta prova, como cópia (mudar aqui não muda a outra prova).</p></section>`;
}

export function telaEditar(E, p, trazer = false, colar = false) {
  return `
  <div class="topo-tela">
    <a class="voltar" href="#provas">${icone("esq")} Provas</a>
    <a class="botao" href="#prova-adaptar/${p.id}">${icone("adaptar")} ${p.adaptadas?.length ? "Nova adaptação" : "Adaptar esta prova"}</a>
  </div>
  <h1>Revisar a prova</h1>
  <p class="dica">Confira se o app separou as questões direito. Tudo que mudar aqui vale para todas as adaptações.</p>
  ${p.aprovacao ? painelAprovacao(E, p, colar) : ""}
  <section class="cartao dados-prova">
    <label class="campo largo">Nome para você achar depois <input type="text" value="${esc(p.nome)}" data-p="nome"></label>
    <label class="campo largo">Título que sai na prova <input type="text" value="${esc(p.titulo)}" data-p="titulo"></label>
    <label class="campo">Disciplina <input type="text" value="${esc(p.meta?.disciplina || "")}" data-p="meta.disciplina"></label>
    <label class="campo">Série / ano <input type="text" value="${esc(p.meta?.serie || "")}" data-p="meta.serie"></label>
    <label class="campo">Bimestre <input type="text" value="${esc(p.meta?.periodo || "")}" data-p="meta.periodo"></label>
    <label class="campo largo">Instruções <span class="dica">(uma por linha)</span><textarea rows="2" data-p="instrucoes">${esc((p.instrucoes || []).join("\n"))}</textarea></label>
  </section>
  <h2>Questões <small>${p.questoes.length}</small></h2>
  ${trazer ? trazerHtml(E, p) : `<button class="botao claro" data-acao="trazer-abrir">${icone("copia")} Trazer questões de outra prova</button>`}
  <div class="entre"><button class="botao mini claro" data-acao="q-mais" data-depois="">${icone("mais")} Questão no começo</button></div>
  ${p.questoes.map((q, i) => questaoEditor(q, i, p.questoes.length)).join("")}
  ${p.aprovacao ? "" : painelAprovacao(E, p, colar)}
  <section class="cartao">
    <h3>A prova original, sem adaptação</h3>
    <p class="dica">Para guardar no Drive ou mandar para quem imprime.</p>
    <div class="linha-bts"><button class="botao" data-acao="original-word" data-id="${p.id}">${icone("word")} Baixar Word</button><button class="botao claro" data-acao="original-pdf" data-id="${p.id}">${icone("imprimir")} Imprimir ou PDF</button></div>
  </section>
  <div class="rodape-tela"><a class="botao grande" href="#prova-adaptar/${p.id}">${icone("adaptar")} ${p.adaptadas?.length ? "Nova adaptação" : "Adaptar esta prova"}</a></div>
  <div class="rodape-tela"><button class="botao claro perigo-texto" data-acao="prova-apagar" data-id="${p.id}">${icone("lixo")} Apagar esta prova</button></div>`;
}

// ---------- Adaptar ----------
function campoAj(c, aj) {
  if (c.ops) return `<label class="op-sel"><span>${c.rot}</span><select data-aj="${c.k}">${c.ops.map(([v, t]) => `<option value="${v}"${aj[c.k] === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>`;
  return `<label class="op"><input type="checkbox" data-aj="${c.k}"${aj[c.k] ? " checked" : ""}><span>${c.rot}</span></label>`;
}

// Nome do aluno para mostrar: o da turma (Chamada), se o perfil estiver ligado a ele.
const nomeDo = (a, turma) => turma?.alunos.find((x) => x.id === a.classeId)?.nome || a.apelido;

export function telaAdaptar(E, p, ad, s, m, turma, alvo, abrirColar = false) {
  const aj = s.aj;
  const perfil = E.alunos.find((a) => a.id === s.alunoId);
  const escolhidas = aj.questoes;
  const outras = (p.adaptadas || []).filter((x) => x !== ad && !x.nova);
  // Grupo que abre e fecha; fechado mostra o que está marcado. Fica aberto entre os redesenhos.
  const grupo = (titulo, resumo, corpo) => `<details class="cartao secao grupo-aj" data-grupo="${esc(titulo)}"${s.abertos?.has(titulo) ? " open" : ""}>
    <summary><span><h3>${titulo}</h3><span class="dica">${esc(resumo)}</span></span></summary>${corpo}</details>`;
  const quem = ad.nome?.trim() || (perfil ? nomeDo(perfil, turma) : s.quem || "");
  // Quem pode receber: alunos com adaptações guardadas e QUALQUER aluno da turma (escolhe as adaptações na hora).
  const comPerfil = [...E.alunos].sort((a, b) => nomeDo(a, turma).localeCompare(nomeDo(b, turma), "pt-BR"));
  const semPerfil = (turma?.alunos || []).filter((x) => x.ativo !== false && !E.alunos.some((a) => a.classeId === x.id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return `
  <div class="topo-tela">
    <a class="voltar" href="#provas">${icone("esq")} Provas</a>
    <a class="voltar" href="#prova-editar/${p.id}">${icone("editar")} Revisar questões</a>
  </div>
  <h1>${esc(p.nome || p.titulo || "Prova")}<small class="sub-h1">${quem ? `Adaptada para ${esc(quem)}` : "Nova adaptação"}</small></h1>
  ${COM_DIRECAO && alvo?.aprovacao?.status === "alterar" ? `<div class="cartao aprov aprov-alterar"><p><b>A direção pediu alterações</b></p>${alvo.aprovacao.comentario ? `<p class="comentario">${esc(alvo.aprovacao.comentario)}</p>` : ""}<p class="dica">Mude o que precisar aqui embaixo e, no fim da tela, toque em "Enviar de novo para aprovação".</p></div>` : ""}
  <p class="dica">Cada adaptação fica separada, embaixo da prova na lista. As questões vêm da prova original: se você corrigir a prova, todas as adaptações saem corrigidas.${outras.length ? ` Esta prova já tem ${outras.length === 1 ? "outra adaptação" : `outras ${outras.length} adaptações`}: ${outras.map((x) => esc(rotuloAd(E, x, turma))).join(", ")}.` : ""}</p>
  <div class="adaptar">
    <div class="controles">
      <section class="cartao">
        <h3>1. Para quem é</h3>
        <label class="op-sel"><span>Aluno</span><select id="perfilSel"><option value="">Nenhum (só as adaptações)</option>${semPerfil.length ? `<optgroup label="Turma ${esc(turma.nome)}">${semPerfil.map((x) => `<option value="c:${x.id}"${!s.alunoId && x.id === s.classeId ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</optgroup>` : ""}${comPerfil.length ? `<optgroup label="Com adaptações guardadas">${comPerfil.map((a) => `<option value="${a.id}"${a.id === s.alunoId ? " selected" : ""}>${esc(nomeDo(a, turma))}</option>`).join("")}</optgroup>` : ""}${!s.alunoId && s.classeId && !semPerfil.some((x) => x.id === s.classeId) ? `<option value="c:${s.classeId}" selected>${esc(s.quem)}</option>` : ""}<option value="outro"${s.outro ? " selected" : ""}>Outro (não está na turma)</option></select></label>
        ${s.outro ? `<label class="op-sel"><span>Nome ou apelido</span><input type="text" id="quemOutro" value="${esc(s.quem || "")}" maxlength="40" placeholder="Ex.: Ana"></label>` : ""}
        <p class="dica">Escolha qualquer aluno e marque as adaptações que ele precisa, mesmo que nunca tenha sido adaptado antes. Quem tem adaptações guardadas já vem com elas marcadas.</p>
        <p class="sub-tit">Atalhos (marcam as adaptações que costumam ajudar)</p>
        <div class="chips">${Object.entries(ATALHOS).map(([k, a]) => `<button class="chip" data-atalho="${k}" aria-pressed="${s.atalhos.includes(k)}">${esc(a.nome)}<small>${esc(a.cid)}</small></button>`).join("")}</div>
        <p class="dica">O atalho só marca o que costuma ajudar. Ajuste para o seu aluno: cada criança é de um jeito. O diagnóstico não fica salvo.</p>
        <label class="op-sel"><span>Nome desta adaptação (opcional)</span><input type="text" id="adNome" value="${esc(ad.nome || "")}" maxlength="40" placeholder="Ex.: Grupo da leitura"></label>
        <p class="dica">Para um grupo de alunos com as mesmas adaptações. Para um aluno só, não precisa.</p>
      </section>
      <p class="passo-tit">2. Marque as adaptações <button class="botao claro so-celular" data-acao="ver-previa">${icone("olho")} Ver como fica</button></p>
      ${GRUPOS.map((g) => { const marc = itensDoGrupo(g, aj); return grupo(g.titulo, marc.length ? marc.join(" · ") : "Nada marcado", g.campos.filter((c) => !c.soComSom || aj.som).map((c) => campoAj(c, aj)).join("")); }).join("")}
      ${grupo("Questões que entram", escolhidas ? `${escolhidas.length} de ${p.questoes.length}` : `Todas (${p.questoes.length})`, `
        <div class="q-escolha">${p.questoes.map((q, i) => `<label class="op"><input type="checkbox" data-qsel="${q.id}"${!escolhidas || escolhidas.includes(q.id) ? " checked" : ""}><span><b>${i + 1}.</b> ${esc((q.enunciado || "").replace(/\*\*/g, "").slice(0, 70))}${(q.enunciado || "").length > 70 ? "..." : ""}</span></label>`).join("")}</div>`)}
      ${grupo("Orientações para quem aplica", aj.orientacoes.length ? `${aj.orientacoes.length} marcada${aj.orientacoes.length > 1 ? "s" : ""}` : "Nenhuma", `
        <p class="dica">Ficam só aqui no app, para você consultar: não saem no Word nem no PDF (economiza uma folha).</p>
        ${Object.entries(ORIENTACOES).map(([k, t]) => `<label class="op"><input type="checkbox" data-orient="${k}"${aj.orientacoes.includes(k) ? " checked" : ""}><span>${esc(t)}</span></label>`).join("")}`)}
      <section class="cartao salvar-adapt">
        <h3>3. Pronto?</h3>
        <p class="dica">Ao salvar, esta adaptação vira um item na lista, embaixo da prova${quem ? `: "Adaptada · ${esc(quem)}"` : ""}${COM_DIRECAO ? ", e você pede a aprovação dela à direção (cada adaptada tem a sua)" : ""}.</p>
        ${perfil || s.classeId || (s.outro && s.quem) ? `<p class="dica">As adaptações também ficam guardadas para ${esc(perfil ? nomeDo(perfil, turma) : s.quem)}: na próxima prova, é só escolher o nome que elas já vêm marcadas.</p>` : ""}
        <button class="botao grande" data-acao="adapt-salvar">${icone("check")} Salvar adaptação</button>
      </section>
      ${ad.nova ? "" : painelAprovacao(E, alvo, abrirColar)}
    </div>
    <div class="previa-col">
      <div class="saidas">
        <button class="botao" data-acao="baixar-word">${icone("word")} Baixar Word</button>
        <button class="botao" data-acao="imprimir">${icone("imprimir")} Imprimir ou PDF</button>
        ${COM_LINK && aj.som ? `<button class="botao" data-acao="enviar-link">${icone("copia")} Enviar link</button>` : ""}
      </div>
      <div class="linha-bts">
        <button class="botao claro" data-acao="adapt-nova">${icone("mais")} Adaptar para outro aluno</button>
        <button class="botao claro" data-acao="adapt-nova" data-copiar="1">${icone("copia")} Copiar esta e mudar</button>
        <button class="botao claro perigo-texto" data-acao="adapt-apagar">${icone("lixo")} Apagar esta adaptação</button>
      </div>
      ${!COM_LINK ? "" : aj.som ? `<div class="link-opcoes">
        <label class="op-sel"><span>O link abre</span><select id="validadeSel">${[["hoje", "Só hoje"], ["7", "Por 7 dias"], ["30", "Por 30 dias"], ["0", "Sem prazo"]].map(([v, t]) => `<option value="${v}"${(p.validade ?? "7") === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <button class="botao claro" data-acao="enviar-treino">${icone("tablet")} Link de treino</button>
      </div>
      <p class="dica">O treino tem 3 perguntas fáceis, com as mesmas adaptações, para o aluno aprender a usar e você testar o som antes da prova. Não vale nota.</p>` : `<p class="dica">O link para o tablet é só para a prova com som. Para mandar por link, marque "Prova com som" nas adaptações.</p>`}
      ${m.avisos.length ? `<div class="avisos">${m.avisos.map((a) => `<p>${esc(a)} <a href="#prova-editar/${p.id}">Revisar</a></p>`).join("")}</div>` : ""}
      <div class="previa" id="previa"></div>
    </div>
  </div>`;
}

// ---------- Perfis ----------
export function telaPerfis(E, turma) {
  const daTurma = turma ? E.alunos.filter((a) => turma.alunos.some((x) => x.id === a.classeId)) : [];
  const outros = E.alunos.filter((a) => !daTurma.includes(a));
  const semAdapt = turma ? turma.alunos.filter((x) => x.ativo !== false && !E.alunos.some((a) => a.classeId === x.id)) : [];
  const ordem = (l) => [...l].sort((a, b) => nomeDo(a, turma).localeCompare(nomeDo(b, turma), "pt-BR"));
  const cartao = (a) => `
    <li class="cartao perfil" data-aluno="${a.id}">
      <div class="perfil-topo">
        ${a.classeId && daTurma.includes(a) ? `<h3>${esc(nomeDo(a, turma))}</h3>` : `<input type="text" value="${esc(a.apelido)}" data-apelido="${a.id}" aria-label="Apelido">`}
        <button class="botao icone-so claro" data-acao="perfil-apagar" data-id="${a.id}" aria-label="Apagar adaptações">${icone("lixo")}</button>
      </div>
      <p class="dica">${esc(resumoAj(a.aj))}</p>
      ${historico(E, a)}
    </li>`;
  return `
  <h1>Adaptações dos alunos</h1>
  <p class="dica">${turma ? `Turma ${esc(turma.nome)} (a mesma da Chamada). ` : ""}Cada aluno guarda só as adaptações que funcionam para ele. Nenhum diagnóstico fica salvo. Para guardar, escolha as adaptações na tela "Adaptar" de uma prova e toque em "Guardar adaptações".</p>
  ${daTurma.length ? `<ul class="lista-perfis">${ordem(daTurma).map(cartao).join("")}</ul>` : `<p class="vazio">Nenhum aluno ${turma ? "desta turma " : ""}com adaptações ainda.</p>`}
  ${outros.length ? `<h2>Outros <small>${outros.length}</small></h2><ul class="lista-perfis">${ordem(outros).map(cartao).join("")}</ul>` : ""}
  ${semAdapt.length ? `<details class="passo"><summary>Sem adaptações na turma (${semAdapt.length})</summary><p class="dica">${semAdapt.map((x) => esc(x.nome)).sort((a, b) => a.localeCompare(b, "pt-BR")).join(" · ")}</p></details>` : ""}`;
}

// Provas que voltaram deste aluno (mais nova primeiro).
function historico(E, a) {
  const res = (E.resultados || []).map((r) => ({ r, env: (E.envios || []).find((x) => x.id === r.envioId) })).filter((x) => x.env?.alunoId === a.id)
    .sort((x, y) => y.r.recebido - x.r.recebido);
  if (!res.length) return "";
  return `<details class="historico"><summary>Provas feitas (${res.length})</summary><ul>${res.map(({ r, env }) => {
    const c = corrigir(env.gab, r.r, r.manual || {});
    return `<li><a href="#prova-resultado/${r.id}">${esc(env.nome)}</a> <span class="dica">${dataHora(r.recebido)}${c.nota != null ? ` · nota sugerida ${numBR(c.nota)} de ${numBR(c.max)}` : ""}</span></li>`;
  }).join("")}</ul></details>`;
}

// ---------- Ajustes ----------
export function telaAjustes(E, permanente) {
  return `
  <a class="voltar" href="#ajustes">${icone("esq")} Ajustes</a>
  <h1>Ajustes das provas</h1>
  <section class="cartao">
    <h3>Cabeçalho das provas</h3>
    <label class="campo largo">Nome do colégio <input type="text" value="${esc(E.escola)}" data-e="escola"></label>
    <label class="campo largo">Professora <input type="text" value="${esc(E.professora)}" data-e="professora"></label>
    <div class="logo-area">
      <div class="logo-caixa">${E.logo ? `<img src="${esc(E.logo.src)}" alt="Logo do colégio">` : `<span class="dica">Sem logo</span>`}</div>
      <div>
        <p><b>Logo do colégio</b><br><span class="dica">Sai no canto esquerdo do cabeçalho, pequena e alinhada, em todas as provas.</span></p>
        <label class="botao claro">${icone("copia")} ${E.logo ? "Trocar logo" : "Escolher logo"}<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="oculto" data-acao="logo"></label>
        ${E.logo ? `<button class="botao claro" data-acao="logo-tirar">${icone("fechar")} Tirar</button>` : ""}
      </div>
    </div>
  </section>
  ${COM_DIRECAO ? `<section class="cartao">
    <h3>Aprovação da direção</h3>
    <p class="dica">Em "Revisar", o botão "Pedir aprovação" baixa a prova em Word e abre o seu e-mail já endereçado à direção. Você só anexa o Word e envia, como já faz hoje. A direção responde o e-mail normalmente (ou aprova pelo link que vai junto, sem instalar nada). Quando ela responder, marque em "Revisar" se foi aprovada.</p>
    <label class="campo largo">E-mail da direção <input type="email" autocomplete="off" value="${esc(E.emailDirecao || "")}" data-e="emailDirecao" placeholder="direcao@escola.com.br"></label>
    <label class="campo largo">Seu e-mail <span class="dica">(opcional: para a resposta da direção voltar por e-mail)</span><input type="email" autocomplete="email" value="${esc(E.emailProf || "")}" data-e="emailProf"></label>
  </section>` : ""}
  ${COM_LINK ? `<section class="cartao">
    <h3>Link da prova para o aluno</h3>
    <p class="dica">Em "Adaptar" &gt; "Enviar link", a prova vai pelo WhatsApp e abre no tablet do aluno. Depois que ele toca em "Começar", a prova fica presa na tela: sem botão de sair e o "voltar" não funciona. Para sair, segure o canto de cima, à esquerda, por 3 segundos e digite esta senha.</p>
    <label class="campo">Senha da professora <span class="dica">(4 a 6 números; obrigatória para enviar link)</span>
      <input type="password" inputmode="numeric" autocomplete="off" maxlength="6" value="${esc(E.senha || "")}" data-e="senha" style="max-width:180px"></label>
    <details class="passo">
      <summary>Travar também o botão de início do tablet</summary>
      <p class="dica">O app não consegue bloquear o botão de início nem a troca de apps: isso só o próprio tablet faz.</p>
      <p><b>iPad: Acesso Guiado</b></p>
      <ol><li>Ajustes do iPad &gt; Acessibilidade &gt; Acesso Guiado: ligue e defina um código.</li>
        <li>Abra o link da prova e aperte 3 vezes o botão de cima (ou o botão de início) &gt; Iniciar.</li>
        <li>Para sair: aperte 3 vezes de novo e digite o código.</li></ol>
      <p><b>Samsung: Fixar app</b></p>
      <ol><li>Configurações &gt; Segurança e privacidade &gt; Mais configurações de segurança &gt; Fixar janelas: ligue.</li>
        <li>Abra o link da prova, toque no botão de apps recentes, toque no ícone do navegador e em "Fixar este app".</li>
        <li>Para sair: segure "Voltar" e "Recentes" juntos.</li></ol>
    </details>
  </section>` : ""}
  <section class="cartao">
    <h3>Privacidade</h3>
    <details class="passo"><summary>Como o app trata os dados (para mostrar à escola)</summary>
      <ul class="privacidade">
        <li>Provas, perfis e respostas ficam só neste aparelho, no navegador. Não existe servidor, conta nem cadastro.</li>
        <li>O perfil do aluno guarda só um apelido e as adaptações. Nenhum diagnóstico (CID) é salvo: o atalho só marca opções.</li>
        ${COM_LINK ? `<li>O link da prova leva a prova dentro dele, na parte depois do "#", que o navegador não manda para o site. Não leva o gabarito, o nome da escola nem o da professora. Leva o apelido do aluno (se tiver perfil) e a senha embaralhada (não dá para ler).</li>
        <li>As respostas voltam pelo WhatsApp, numa mensagem do próprio aluno, e só são corrigidas no aparelho da professora.</li>` : ""}
        <li>O app não usa anúncios, contadores de visita nem fontes ou programas de outros sites.</li>
        ${COM_LINK ? `<li>No aparelho do aluno, o progresso fica guardado só até a professora encerrar a prova.</li>` : ""}
        <li>Para apagar tudo deste aparelho: "Apagar tudo", aqui embaixo.</li>
      </ul>
    </details>
  </section>
  <section class="cartao">
    <h3>Cópia de segurança</h3>
    <p class="dica">A cópia de segurança do app (Ajustes, na engrenagem do topo) já leva as provas e as adaptações junto com a Chamada. ${permanente ? "" : "O navegador ainda pode limpar os dados se faltar espaço: salve a cópia de vez em quando."}</p>
    <a class="botao claro" href="#ajustes">${icone("ajustes")} Ir para a cópia de segurança</a>
  </section>
  <section class="cartao">
    <h3>Apagar as provas</h3>
    <p class="dica">Tira as provas, as adaptações, as respostas e o cabeçalho deste aparelho. A Chamada não muda.</p>
    <button class="botao perigo" data-acao="apagar-tudo">${icone("lixo")} Apagar as provas</button>
  </section>`;
}

// ---------- Respostas que voltaram ----------
export function telaRecebidas(E) {
  const lista = [...E.resultados].sort((a, b) => b.recebido - a.recebido);
  return `
  <h1>Respostas</h1>
  <p class="dica">Quando o aluno termina a prova do link, ele toca em "Enviar para a professora". Abra no seu aparelho o link que chegar: a prova aparece aqui já corrigida.</p>
  ${lista.length ? `<ul class="lista-provas">${lista.map((res) => {
    const env = E.envios.find((x) => x.id === res.envioId);
    const c = env ? corrigir(env.gab, res.r, res.manual || {}) : null;
    return `<li class="cartao prova">
      <div class="prova-txt">
        <h3>${esc(res.r.ap || env?.apelido || "Aluno")}: ${esc(env?.nome || "prova de outro aparelho")}</h3>
        <p class="dica">${[dataHora(res.recebido), c?.nota != null ? `nota sugerida ${numBR(c.nota)} de ${numBR(c.max)}` : "", c?.pendentes ? `${c.pendentes} para você corrigir` : "", res.r.s.length ? `saiu ${res.r.s.length}x` : ""].filter(Boolean).map(esc).join(" · ")}</p>
      </div>
      <div class="prova-bts">
        <a class="botao" href="#prova-resultado/${res.id}">${icone("check")} Ver correção</a>
        <button class="botao icone-so claro" data-acao="resultado-apagar" data-id="${res.id}" aria-label="Apagar resposta">${icone("lixo")}</button>
      </div>
    </li>`;
  }).join("")}</ul>` : `<p class="vazio">Nenhuma resposta ainda.</p>`}
  <section class="cartao">
    <h3>O link não abriu aqui?</h3>
    <p class="dica">Se você usa o app instalado na tela de início, o link pode abrir no navegador em vez do app. Copie a mensagem do aluno e cole aqui.</p>
    <textarea id="colarResp" rows="3" aria-label="Mensagem do aluno com o link" placeholder="Cole aqui a mensagem com o link"></textarea>
    <button class="botao" data-acao="resp-colar">${icone("check")} Corrigir</button>
  </section>`;
}

const ROT = { certa: "Certa", errada: "Errada", parcial: "Parte certa", branco: "Em branco", semGabarito: "Sem gabarito", manual: "Para você corrigir" };

export function telaResultado(E, res) {
  const env = E.envios.find((x) => x.id === res.envioId);
  const r = res.r;
  const topo = `<div class="topo-tela"><a class="voltar" href="#provas-respostas">${icone("esq")} Respostas</a>
    <button class="botao icone-so claro" data-acao="resultado-apagar" data-id="${res.id}" aria-label="Apagar resposta">${icone("lixo")}</button></div>`;
  if (!env) return `${topo}<h1>${esc(r.ap || "Aluno")}</h1>
    <p class="cartao">Esta prova foi enviada de outro aparelho ou navegador, então o gabarito não está aqui. Abra a resposta no mesmo aparelho (e no mesmo navegador) de onde você mandou o link da prova.</p>`;
  const c = corrigir(env.gab, r, res.manual || {});
  const pausaMin = Math.round(r.p.reduce((s, x) => s + x.d, 0) / 60000);
  const itens = c.itens.map((it, i) => {
    const g = env.gab[i];
    const alt = (k) => { const a = g.alts[k]; return a ? `${a.letra})${a.cor ? ` ${a.cor}` : ""}: ${a.texto}` : ""; };
    let corpo = "";
    if (g.tipo === "multipla") {
      corpo = it.escolhida == null ? `<p class="dica">Não marcou.</p>` : `<p>Marcou <b>${esc(alt(it.escolhida))}</b></p>`;
      if (it.status === "errada" || it.status === "branco") corpo += `<p class="dica">Certa: ${esc(alt(it.certa))}</p>`;
      if (it.status === "semGabarito") corpo += `<p class="dica">Marque a alternativa correta em Revisar para as próximas provas corrigirem sozinhas.</p>`;
    } else if (g.tipo === "vf") {
      corpo = `<ul class="res-vf">${g.frases.map((f, k) => {
        const m = (it.vf || [])[k], ok = g.vf[k] && m === g.vf[k];
        return `<li>${esc(f.replace(/[.;:\s]+$/, ""))}: <b>${m || "sem resposta"}</b>${g.vf[k] && !ok ? ` <span class="dica">(certo: ${g.vf[k]})</span>` : ""}</li>`;
      }).join("")}</ul>`;
    } else {
      const chaves = g.tipo === "aberta" ? ["_"] : g.itens;
      corpo = chaves.map((k) => `${k !== "_" ? `<p><b>${k})</b></p>` : ""}${it.t?.[k] ? `<p class="escrito">${esc(it.t[k])}</p>` : ""}${it.au?.includes(k) ? `<p class="dica">Respondeu em áudio: o áudio veio na mensagem do WhatsApp.</p>` : ""}${!it.t?.[k] && !it.au?.includes(k) ? `<p class="dica">Sem resposta.</p>` : ""}`).join("")
        + (it.aberta ? "" : `<div class="corrigir-q"><span class="dica">Sua correção:</span>${[[1, "Certa"], [0.5, "Meio certo"], [0, "Errada"]].map(([v, t]) =>
          `<button class="chip" data-acao="corrigir-q" data-res="${res.id}" data-i="${i}" data-v="${v}" aria-pressed="${it.corrigida === v}">${t}</button>`).join("")}</div>`);
    }
    return `<li class="res-q res-${it.status}">
      <p class="res-topo"><b>${g.n}.</b> <span class="res-selo">${ROT[it.status]}${it.status === "parcial" ? ` (${it.frasesCertas} de ${it.frasesTotal})` : ""}</span>${g.valor ? ` <span class="dica">vale ${numBR(g.valor)}</span>` : ""}</p>
      <p class="res-enun">${esc(g.enun)}</p>${corpo}</li>`;
  }).join("");
  return `${topo}
  <h1>${esc(r.ap || env.apelido || "Aluno")}</h1>
  <p class="dica">${esc(env.nome)} · recebida ${dataHora(res.recebido)}</p>
  <section class="cartao res-resumo">
    ${c.nota != null ? `<p class="res-nota">Nota${c.pendentes ? " até agora" : " sugerida"} <b>${numBR(c.nota)}</b> de ${numBR(c.max)}</p>` : ""}
    ${c.objetivas ? `<p>Acertou ${numBR(c.acertos)} de ${c.objetivas} quest${c.objetivas > 1 ? "ões" : "ão"} de marcar.</p>` : ""}
    ${c.pendentes ? `<p class="adulto-alerta">${c.pendentes} quest${c.pendentes > 1 ? "ões" : "ão"} para você corrigir: marque Certa, Meio certo ou Errada embaixo de cada uma e a nota se completa.</p>` : ""}
    ${r.fim ? "" : `<p class="adulto-alerta">O aluno não chegou a tocar em "Terminei".</p>`}
    <p>${r.s.length ? `Saiu da prova ${r.s.length}x: ${r.s.map((x) => `${hora(x.q)} (${esc(x.c)})`).join("; ")}.` : "Não saiu da prova."}</p>
    ${r.p.length ? `<p>Pediu pausa ${r.p.length}x${pausaMin ? ` (uns ${pausaMin} min no total)` : ""}.</p>` : ""}
    <p class="dica">A nota é uma sugestão. Confira antes de lançar.</p>
  </section>
  <ol class="lista-res">${itens}</ol>`;
}

// ---------- Aprovações (lado da direção) ----------
const SIT_DIR = { pendente: "Para ler", aprovada: "Aprovada", alterar: "Pediu alterações" };
const negrito = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");

export function telaAprovacoes(E) {
  const porProf = {};
  for (const ped of E.aprovacoes) (porProf[ped.prof] ||= []).push(ped);
  const profs = Object.keys(porProf).sort((a, b) => a.localeCompare(b, "pt-BR"));
  return `
  <h1>Aprovações</h1>
  <p class="dica">Os pedidos que as professoras mandaram para você aprovar. Ficam guardados só neste navegador.</p>
  ${profs.length ? profs.map((prof) => {
    const peds = porProf[prof];
    const ultimas = Object.values(peds.reduce((m, x) => { if (!m[x.pid] || m[x.pid].ver < x.ver) m[x.pid] = x; return m; }, {})).sort((a, b) => b.quando - a.quando);
    const pend = ultimas.filter((x) => x.status === "pendente").length;
    return `<section class="cartao">
      <h3>${esc(prof)} <small class="dica">${ultimas.length} prova${ultimas.length > 1 ? "s" : ""}${pend ? ` · ${pend} para ler` : ""}</small></h3>
      <ul class="lista-aprov">${ultimas.map((x) => `<li><a href="#prova-pedido/${x.id}">${esc(x.prova.nome || x.prova.titulo || "Prova")}${x.prova.adaptacao ? ` · adaptada${x.rot ? ` para ${esc(x.rot)}` : ""}` : ""}</a>
        <span class="selo-aprov selo-${x.status}">${SIT_DIR[x.status]}</span>
        <span class="dica">${x.ver > 1 ? `versão ${x.ver} · ` : ""}${dataHora(x.quando)}</span></li>`).join("")}</ul>
    </section>`;
  }).join("") : `<p class="vazio">Nenhum pedido ainda. Eles aparecem aqui quando você abre um link de aprovação.</p>`}
  <p class="dica sair-direcao"><a href="#inicio">Sou professora: abrir o app completo</a></p>`;
}

function provaLeitura(p) {
  const L = "abcdefghij";
  return `<article class="leitura">
    <h2>${esc(p.titulo || p.nome || "Prova")}</h2>
    <p class="dica">${[p.meta.disciplina, p.meta.serie, p.meta.periodo].filter(Boolean).map(esc).join(" · ")}</p>
    ${p.instrucoes.length ? `<ul>${p.instrucoes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <ol class="leitura-q">${p.questoes.map((q) => `<li>
      ${q.valor ? `<span class="dica">vale ${esc(q.valor)}</span>` : ""}
      <p>${negrito(q.enunciado).replace(/\n/g, "<br>")}</p>
      ${q.imagens.map((i) => `<figure><img src="${esc(i.src)}" alt="${esc(i.desc)}">${i.desc ? `<figcaption class="dica">${esc(i.desc)}</figcaption>` : ""}</figure>`).join("")}
      ${q.alternativas.length ? `<ol class="leitura-alts">${q.alternativas.map((a, k) => `<li${a.correta ? ' class="correta"' : ""}>${L[k]}) ${esc(a.texto)}${a.correta ? " <b>(correta)</b>" : ""}</li>`).join("")}</ol>${q.alternativas.some((a) => a.correta) ? "" : `<p class="adulto-alerta">Sem alternativa correta marcada.</p>`}` : ""}
      ${q.itensVF.length ? `<ul class="leitura-vf">${q.itensVF.map((v) => `<li>( ${v.certa || " "} ) ${esc(v.texto)}</li>`).join("")}</ul>` : ""}
      ${q.itens.length ? `<ol class="leitura-alts">${q.itens.map((it, k) => `<li>${L[k]}) ${esc(it.texto)} <span class="dica">(${it.linhas} linhas)</span></li>`).join("")}</ol>` : ""}
      ${q.tipo === "aberta" ? `<p class="dica">${q.linhas} linhas para responder.</p>` : ""}
    </li>`).join("")}</ol>
  </article>`;
}

export function telaPedido(E, ped) {
  const anteriores = E.aprovacoes.filter((x) => x.pid === ped.pid && x.ver < ped.ver && x.comentario).sort((a, b) => b.ver - a.ver);
  const nova = E.aprovacoes.find((x) => x.pid === ped.pid && x.ver > ped.ver);
  return `
  <div class="topo-tela"><a class="voltar" href="#provas-aprovacoes">${icone("esq")} Aprovações</a>
    <button class="botao icone-so claro" data-acao="pedido-apagar" data-id="${ped.id}" aria-label="Tirar pedido">${icone("lixo")}</button></div>
  <h1>${esc(ped.prova.nome || ped.prova.titulo || "Prova")}${ped.prova.adaptacao ? `<small class="sub-h1">Adaptada${ped.rot ? ` para ${esc(ped.rot)}` : ""}</small>` : ""}</h1>
  <p class="dica">${esc(ped.prof)} · ${ped.ver > 1 ? `versão ${ped.ver} · ` : ""}enviada ${dataHora(ped.quando)}</p>
  ${nova ? `<p class="adulto-alerta">Já existe uma versão mais nova desta prova. <a href="#prova-pedido/${nova.id}">Ver a versão ${nova.ver}</a></p>` : ""}
  ${anteriores.map((x) => `<p class="comentario"><b>Na versão ${x.ver} você pediu:</b> ${esc(x.comentario)}</p>`).join("")}
  ${ped.prova.adaptacao ? `<section class="cartao"><h3>Adaptações</h3><p>${esc(resumoAj(ped.prova.adaptacao.aj))}</p>
    ${ped.prova.adaptacao.aj.orientacoes.length ? `<p class="dica">Orientações para quem aplica: ${ped.prova.adaptacao.aj.orientacoes.map((k) => esc(ORIENTACOES[k])).join(" ")}</p>` : ""}
    <p class="dica">Abaixo, a prova como o aluno recebe. Depois, as questões com o gabarito.</p></section>
    <div class="previa-col"><div class="previa" id="previaPedido"></div></div>` : ""}
  ${provaLeitura(ped.prova)}
  <section class="cartao decisao">
    ${ped.status === "pendente" ? `<h3>Sua resposta</h3>
      <label class="campo largo">O que precisa mudar <span class="dica">(obrigatório para pedir alterações)</span><textarea id="comentarioDirecao" rows="3"></textarea></label>
      <div class="linha-bts"><button class="botao" data-acao="aprovar">${icone("check")} Aprovar</button><button class="botao claro" data-acao="pedir-alteracao">${icone("editar")} Pedir alterações</button></div>
      <p class="dica">${ped.email ? `A resposta vai por e-mail para ${esc(ped.email)}.` : "A resposta vai por WhatsApp (ou copiada) para a professora."}</p>`
    : `<h3>${SIT_DIR[ped.status]}</h3>${ped.comentario ? `<p class="comentario">${esc(ped.comentario)}</p>` : ""}
      <p class="dica">Respondida ${dataHora(ped.respondido)}.</p>
      <div class="linha-bts"><button class="botao claro" data-acao="reenviar-resposta">${icone("copia")} Mandar a resposta de novo</button><button class="botao claro" data-acao="mudar-decisao">Mudar a decisão</button></div>`}
  </section>`;
}
