// questoes.js — separa os blocos do Word em: título, instruções e questões
// (enunciado, valor, imagens, alternativas, itens com resposta, verdadeiro/falso, linhas).
// O cabeçalho da escola (tabela antes da 1ª questão, ou linhas "Nome:", "Data:"...) não
// entra nas questões: dele só aproveito disciplina, série/ano e bimestre, e o app monta
// um cabeçalho próprio. A professora revisa tudo depois na tela.
// Negrito do Word vira **texto** (o mesmo jeito que ela usa para destacar no app).
// Enunciado TODO em negrito (formatação comum de prova) vira texto normal, para o
// destaque das palavras importantes voltar a fazer diferença.

const RE_QUESTAO = /^\s*(?:quest[aã]o\s*)?(\d{1,2})\s*(?:[).:\-–—]|\s-)\s*/i;
const RE_QUESTAO_SO = /^\s*quest[aã]o\s*(\d{1,2})\s*[:.]?\s*$/i;      // "Questão 4" sozinha na linha
const RE_ALTERNATIVA = /^\s*(?:\(\s*([a-eA-E])\s*\)|([a-eA-E])\s*[).\-–])\s*/;
const RE_VF = /^\s*\(\s{0,3}\)\s*/;
const RE_LINHA = /^[\s_.\-–—]{6,}$/;
const RE_VALOR = /\s*\(\s*(\d{1,2}(?:[,.]\d{1,2})?)\s*(?:pts?|pontos?)?\s*\)\s*$/i;
const RE_CABECALHO = /^\s*(nome|aluno\(a\)|aluno|aluna|data|turma|s[eé]rie|ano\s*:|escola|col[eé]gio|professor|professora|prof\.|nota|valor|disciplina|componente|bimestre|trimestre|n[ºo°]\.?)\b.*$/i;
const RE_TITULO = /avalia[cç][aã]o|prova|atividade|exerc[ií]cios?|simulado|recupera[cç][aã]o|teste|trabalho/i;

let seq = 0;
export const novoId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);

// Tira os primeiros n caracteres dos pedaços e devolve o texto com **negrito**.
function marcado(pedacos, cortar = 0) {
  let resto = cortar, out = "", aberto = false;
  const fechar = () => { const fim = out.match(/\s*$/)[0]; out = out.slice(0, out.length - fim.length) + "**" + fim; aberto = false; };
  for (const p of pedacos) {
    let t = p.t;
    if (resto > 0) { const k = Math.min(resto, t.length); t = t.slice(k); resto -= k; }
    if (!t) continue;
    if (p.b && t.trim()) {
      if (!aberto) { const esp = t.match(/^\s*/)[0]; out += esp + "**"; t = t.slice(esp.length); aberto = true; }
      out += t;
    } else {
      if (aberto && t.trim()) fechar();
      out += t;
    }
  }
  if (aberto) fechar();
  return out.replace(/\*\*\s*\*\*/g, " ").replace(/[ \t]+/g, " ").trim();
}

// "**tudo em negrito**" -> "tudo em negrito" (só quando o texto inteiro está em negrito)
const tirarNegritoGeral = (t) => (/^\*\*[^*]+\*\*([\s.:?!]*)$/.test(t) ? t.replace(/\*\*/g, "") : t);

const novaQuestao = () => ({ id: novoId(), enunciado: "", valor: "", imagens: [], alternativas: [], itensVF: [], linhas: 0 });

// Do cabeçalho da escola só tiro o que dá para reconhecer com segurança:
// a matéria (pelo nome), o ano/série ("7º ANO") e o bimestre/trimestre ("4° BIM").
const MATERIAS = ["Língua Portuguesa", "Português", "Matemática", "Ciências", "História", "Geografia", "Inglês", "Espanhol", "Arte", "Artes",
  "Educação Física", "Ensino Religioso", "Física", "Química", "Biologia", "Redação", "Literatura", "Filosofia", "Sociologia"];
const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function lerCabecalho(textos) {
  const meta = {};
  const tudo = textos.join(" | ");
  const mat = MATERIAS.find((m) => new RegExp(`(^|[^a-z])${semAcento(m)}([^a-z]|$)`).test(semAcento(tudo)));
  if (mat) meta.disciplina = mat;
  const serie = tudo.match(/(\d{1,2})\s*[ºo°]\s*ano/i);
  if (serie) meta.serie = `${serie[1]}º ano`;
  const per = tudo.match(/(\d)\s*[ºo°]\s*(bim|trim)/i);
  if (per) meta.periodo = `${per[1]}º ${/bim/i.test(per[2]) ? "bimestre" : "trimestre"}`;
  return meta;
}

export function separarQuestoes(blocos) {
  const prova = { titulo: "", instrucoes: [], imagensInicio: [], questoes: [], meta: {} };
  const cabecalho = [];
  let q = null;
  let ultimo = null;          // "enunciado" | "alternativa" | "vf"

  for (const b of blocos) {
    const texto = b.texto.replace(/\s+/g, " ").trim();
    const rotulo = b.rotulo || "";
    const ehLetraAuto = /^\(?[a-e][).]?\)?$/i.test(rotulo);
    const ehNumeroAuto = /^\d+[.)]?$/.test(rotulo);

    if (!texto) {                                              // imagem sozinha (ou linha vazia)
      if (b.imagens.length) (q ? q.imagens : prova.imagensInicio).push(...b.imagens);
      continue;
    }
    if (!q && b.naTabela) { cabecalho.push(texto); continue; } // cabeçalho da escola em tabela

    if (RE_LINHA.test(texto)) {                                // linha de resposta
      if (!q) continue;
      if (ultimo === "alternativa") q.alternativas[q.alternativas.length - 1].linhas++;
      else q.linhas++;
      continue;
    }

    // nova questão
    const mq = texto.match(RE_QUESTAO);
    const soNumero = RE_QUESTAO_SO.test(texto);
    const autoQ = ehNumeroAuto && b.nivel === 0;
    if ((mq && !RE_CABECALHO.test(texto)) || soNumero || autoQ) {
      q = novaQuestao();
      prova.questoes.push(q);
      ultimo = "enunciado";
      const corte = soNumero ? b.texto.length : mq && !autoQ ? b.texto.indexOf(mq[0].trim()) + mq[0].trimEnd().length : 0;
      let en = marcado(b.pedacos, Math.max(0, corte));
      const v = en.replace(/\*\*/g, "").match(RE_VALOR);
      if (v) { q.valor = v[1]; en = en.replace(/\s*\(\s*\d{1,2}(?:[,.]\d{1,2})?\s*(?:pts?|pontos?)?\s*\)\s*(\*\*)?\s*$/i, (_, fecha) => fecha || "").trim(); }
      q.enunciado = tirarNegritoGeral(en);
      q.imagens.push(...b.imagens);
      continue;
    }

    if (!q) {                                                  // antes da 1ª questão
      cabecalho.push(texto);
      if (RE_CABECALHO.test(texto) || /_{4,}/.test(texto)) continue;
      if (!prova.titulo && RE_TITULO.test(texto)) { prova.titulo = texto.replace(/\*\*/g, ""); continue; }
      if (!prova.titulo && b.pedacos.some((p) => p.b) && !/^[A-ZÀ-Ú0-9\s\-–.]{8,}$/.test(texto)) { prova.titulo = texto; continue; }
      if (/^[A-ZÀ-Ú0-9\s\-–.ºª°]{4,}$/.test(texto)) continue;  // nome da escola, "7º ANO"...
      prova.instrucoes.push(marcado(b.pedacos));
      prova.imagensInicio.push(...b.imagens);
      continue;
    }

    const ma = texto.match(RE_ALTERNATIVA);                    // alternativa ou item a), b)
    if (ma || ehLetraAuto) {
      const corte = ma && !ehLetraAuto ? b.texto.indexOf(ma[0].trim()) + ma[0].trimEnd().length : 0;
      q.alternativas.push({ texto: tirarNegritoGeral(marcado(b.pedacos, corte)), correta: false, linhas: 0 });
      q.imagens.push(...b.imagens);
      ultimo = "alternativa";
      continue;
    }

    const mv = texto.match(RE_VF);                             // verdadeiro/falso
    if (mv) {
      const fecha = b.texto.indexOf(")", b.texto.indexOf("(")) + 1;
      q.itensVF.push({ texto: marcado(b.pedacos, fecha) });
      ultimo = "vf";
      continue;
    }

    // continuação: do enunciado (texto de apoio) ou da última alternativa/item
    let mais = marcado(b.pedacos);
    const v = mais.replace(/\*\*/g, "").match(RE_VALOR);
    if (v && !q.valor) { q.valor = v[1]; mais = mais.replace(RE_VALOR, "").trim(); }
    if (ultimo === "alternativa") q.alternativas[q.alternativas.length - 1].texto += " " + mais;
    else if (ultimo === "vf") q.itensVF[q.itensVF.length - 1].texto += " " + mais;
    else q.enunciado += (q.enunciado ? "\n" : "") + mais;
    q.imagens.push(...b.imagens);
  }

  for (const x of prova.questoes) {
    if (x.alternativas.some((a) => a.linhas)) {               // a), b) com linhas = itens com resposta
      x.tipo = "itens";
      x.itens = x.alternativas.map((a) => ({ texto: a.texto, linhas: a.linhas || 2 }));
      x.alternativas = [];
    } else {
      x.tipo = x.alternativas.length ? "multipla" : x.itensVF.length ? "vf" : "aberta";
      x.alternativas = x.alternativas.map(({ texto, correta }) => ({ texto, correta }));
    }
    if (x.tipo === "aberta" && !x.linhas) x.linhas = /_{3,}/.test(x.enunciado) ? 0 : 3; // "complete: ____" responde na linha
  }
  prova.meta = lerCabecalho(cabecalho);
  return prova;
}
