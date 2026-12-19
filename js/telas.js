// telas.js — devolve o HTML de cada tela (só desenha; quem reage aos toques é o app.js).
// Todo texto digitado (nomes, observações) passa pelo esc() antes de virar HTML,
// assim um nome com "<" não quebra a página.

import { chamadaDe, diasComChamada } from "./dados.js";
import { OUTRA, OBS_FIXAS, dataBR, diaSemana, resumo, paraMandar, mensagemAluno, mensagemGeral } from "./textos.js";
import { icone } from "./icones.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Sempre em ordem alfabética (ignora acento e maiúscula: "Ágata" fica junto de "Ana").
const porNome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
const ativos = (t) => t.alunos.filter((a) => a.ativo !== false).sort(porNome);

// ---------- Primeiro acesso ----------
export function telaConfig(E) {
  return `
  <section class="folha intro">
    <h1>Vamos montar a sua turma</h1>
    <p>Leva um minuto. Depois dá para mudar tudo na aba Turma.</p>
    <label for="cfgProfessora">Como você assina as mensagens</label>
    <input id="cfgProfessora" autocomplete="off" placeholder="Ex.: Professora Ana" value="${esc(E.professora)}">
    <label for="cfgTurma">Nome da turma</label>
    <input id="cfgTurma" autocomplete="off" placeholder="Ex.: 4º ano A">
    <label for="cfgAlunos">Alunos, um por linha</label>
    <textarea id="cfgAlunos" rows="8" placeholder="Ana Clara Souza&#10;Bernardo Lima&#10;Davi Oliveira"></textarea>
    <p class="dica">Dá para colar a lista inteira de uma vez (da planilha ou do diário).</p>
    <button class="botao grande" data-acao="comecar">Pronto, ir para a chamada</button>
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

export function telaChamada(E, t, dia, hoje) {
  const c = chamadaDe(E, t.id, dia);
  const lista = ativos(t);
  const anteriores = diasComChamada(E, t.id).filter((d) => d !== dia).slice(0, 5);
  const topo = `
    <div class="dia">
      <label for="data" class="oculto">Dia da chamada</label>
      <input type="date" id="data" value="${dia}" max="${hoje}">
      <span class="semana">${diaSemana(dia)}</span>
      ${dia !== hoje ? `<button class="chip" data-acao="irDia" data-dia="${hoje}">Voltar para hoje</button>` : ""}
    </div>
    ${anteriores.length ? `<div class="anteriores"><span>Chamadas anteriores:</span>${anteriores.map((d) => `<button class="chip" data-acao="irDia" data-dia="${d}">${dataBR(d).slice(0, 5)}</button>`).join("")}</div>` : ""}`;

  if (!lista.length) return `<section class="folha">${topo}<div class="vazio"><h2>A turma ${esc(t.nome)} ainda não tem alunos</h2><a class="botao" href="#turma">Adicionar alunos</a></div></section>`;

  const rs = resumo(lista, c.r);
  const linhas = lista.map((a, i) => {
    const r = c.r[a.id] || {};
    const fora = !r.p;
    return `
    <div class="linha${fora ? " ausente" : ""}${r.o || (r.p && !r.f) ? " marcada" : ""}" data-id="${a.id}">
      <span class="num">${i + 1}</span>
      <span class="nome">${esc(a.nome)}</span>
      <label class="ck" for="p-${a.id}"><input type="checkbox" id="p-${a.id}" data-campo="p"${r.p ? " checked" : ""}><span>Presente</span></label>
      <label class="ck" for="f-${a.id}"><input type="checkbox" id="f-${a.id}" data-campo="f"${r.f ? " checked" : ""}${fora ? " disabled" : ""}><span>Fez o dever</span></label>
      <select id="o-${a.id}" data-campo="o" aria-label="Observação de ${esc(a.nome)}"${fora ? " disabled" : ""}>${opcoesObs(E, r.o || "")}</select>
      <input id="n-${a.id}" data-campo="n" autocomplete="off" aria-label="Texto da observação de ${esc(a.nome)}"
        placeholder="${r.o === OUTRA ? "Escreva a observação" : "Complemento (opcional)"}" value="${esc(r.n || "")}"${fora ? " disabled" : ""}>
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
      <button class="chip" data-acao="todosFizeram">${icone("check")} Todos os presentes fizeram</button>
    </div>
    <div id="lista" class="lista">${linhas}</div>
  </section>
  <div class="rodape"><button class="botao grande" data-acao="fechar">Fechar chamada e montar mensagens</button></div>`;
}

// ---------- Mensagens ----------
export function telaMensagens(E, t, dia, hoje) {
  const c = chamadaDe(E, t.id, dia);
  const lista = ativos(t);
  const envios = paraMandar(lista, c.r, c.faltas);
  const feitas = envios.filter((x) => c.m[x.aluno.id]?.env).length;
  const assinatura = E.professora;

  const cards = envios.map(({ aluno, s }) => {
    const m = c.m[aluno.id] || {};
    const texto = m.t ?? mensagemAluno({ nome: aluno.nome, data: dia, hoje, s, assinatura });
    const rotulo = s.tipo === "falta" ? "Faltou" : s.obs;
    return `
    <article class="msg${m.env ? " enviada" : ""}" data-id="${aluno.id}">
      <header><h3>${esc(aluno.nome)}</h3><span class="etiqueta${s.tipo === "falta" ? " falta" : ""}">${esc(rotulo)}</span></header>
      <label for="msg-${aluno.id}" class="oculto">Mensagem para a família de ${esc(aluno.nome)}</label>
      <textarea id="msg-${aluno.id}" data-msg="${aluno.id}" rows="7">${esc(texto)}</textarea>
      <div class="acoes">
        <button class="botao" data-acao="copiar" data-alvo="msg-${aluno.id}">${icone("copiar")} Copiar</button>
        <button class="botao claro so-compartilhar" data-acao="compartilhar" data-alvo="msg-${aluno.id}">${icone("compartilhar")} Enviar</button>
        ${m.t != null ? `<button class="botao claro" data-acao="refazer" data-id="${aluno.id}">${icone("refazer")} Refazer texto</button>` : ""}
        <label class="ck fim" for="env-${aluno.id}"><input type="checkbox" id="env-${aluno.id}" data-env="${aluno.id}"${m.env ? " checked" : ""}><span>Já mandei</span></label>
      </div>
    </article>`;
  }).join("");

  const geral = c.g ?? mensagemGeral({ turma: t.nome, data: dia, alunos: lista, regs: c.r, assinatura });

  return `
  <section class="folha">
    <div class="titulo-msg">
      <h1>Mensagens de ${dataBR(dia).slice(0, 5)}</h1>
      <p>${envios.length ? `${feitas} de ${envios.length} mandadas. Copie e cole no ClassApp, na conversa com a família.` : "Ninguém com observação nesse dia."}</p>
      <label class="ck" for="incluirFaltas"><input type="checkbox" id="incluirFaltas"${c.faltas ? " checked" : ""}><span>Avisar também quem faltou</span></label>
    </div>
    <div class="msgs">${cards}</div>
  </section>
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
    <h2>Observações do menu</h2>
    <p class="dica">Aparecem na chamada. As duas primeiras desmarcam "fez o dever" sozinhas.</p>
    <div class="obs">
      ${E.obs.map((o, i) => OBS_FIXAS.includes(o)
        ? `<div class="aluno"><span class="nome fixa">${esc(o)}</span></div>`
        : `<div class="aluno"><label for="ob-${i}" class="oculto">Observação ${i + 1}</label><input id="ob-${i}" data-obs="${i}" autocomplete="off" value="${esc(o)}">
           <button class="icone-bt" data-acao="tirarObs" data-i="${i}" aria-label="Apagar ${esc(o)}">${icone("lixo")}</button></div>`).join("")}
    </div>
    <button class="chip" data-acao="novaObs">${icone("mais")} Nova observação</button>

    <h2>Assinatura</h2>
    <label for="professora">Como você assina as mensagens</label>
    <input id="professora" autocomplete="off" placeholder="Ex.: Professora Ana" value="${esc(E.professora)}">
  </section>

  <section class="folha">
    <h2>Turmas</h2>
    <div class="atalhos">
      <button class="chip" data-acao="novaTurma">${icone("mais")} Nova turma</button>
      ${E.turmas.length > 1 ? `<button class="chip perigo" data-acao="excluirTurma">${icone("lixo")} Excluir a turma ${esc(t.nome)}</button>` : ""}
    </div>
    <h2>Cópia de segurança</h2>
    <p class="dica">Os dados ficam só neste aparelho. Baixe uma cópia de vez em quando e guarde no Drive ou no e-mail.</p>
    <div class="atalhos">
      <button class="botao" data-acao="baixar">${icone("baixar")} Baixar cópia</button>
      <label class="botao claro" for="arquivoBackup">${icone("refazer")} Restaurar de um arquivo</label>
    </div>
  </section>`;
}
