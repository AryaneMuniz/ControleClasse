// adaptacoes.js — o que dá para adaptar, os atalhos por CID e a montagem da prova adaptada.
// Puro (sem tela). Testado em testes/adaptacoes.test.js.
//
// Os atalhos por CID só PRÉ-MARCAM adaptações que costumam ajudar; a professora ajusta
// para o aluno. O CID não fica salvo: fica só a lista de adaptações escolhidas.
// Base: relatório "Jogos digitais para inclusão escolar" (20/12/2026) — ajustar pela
// necessidade, não pelo rótulo; espaçamento ajuda na dislexia (fonte "especial" não);
// apoios visuais e rotina previsível no TEA; menos opções e ajuda graduada na DI.

export const PADRAO = {
  letra: 14,             // tamanho da letra (pt)
  entrelinhas: 1.15,
  espacoLetras: false,   // espaço maior entre as letras
  caixaAlta: false,      // tudo em letra de forma maiúscula
  porPagina: 0,          // não usado: as questões seguem uma depois da outra, sem folha só para uma (economiza papel)
  bordaQuestao: false,   // cada questão numa caixa
  destacarComandos: false, // negrito nos verbos de comando (leia, marque, circule...)
  frasesSeparadas: false,  // uma frase por linha
  alternativasMax: 0,    // 0 = todas; 3 ou 2 (fica a correta + as primeiras erradas)
  caixasMarcar: false,   // alternativas com quadradinho grande para marcar
  coresOpcoes: false,    // cada alternativa com uma cor + forma (azul, amarelo...): o aluno aponta/toca na cor
  vfCircular: false,     // V/F: circular V ou F em vez de escrever
  linhasExtra: 0,        // linhas a mais nas respostas abertas
  imagensMaiores: false,
  checkFeito: false,     // quadradinho "Terminei" em cada questão
  mensagemInicio: false, // mensagem acolhedora no começo
  soObjetivas: false,    // só questões de marcar (múltipla escolha e V/F): sem dissertativas
  som: false,            // prova com som: o aluno faz no tablet, ouvindo as questões (só esta vai por link)
  vozVel: 0.9,           // velocidade da voz na tela do aluno (link): 0.7 devagar · 0.9 normal · 1.05 mais rápida
  questoes: null,        // null = todas; ou lista de ids escolhidos
  orientacoes: [],       // orientações para quem aplica (folha à parte)
};

// A prova original (sem adaptação), do jeito mais econômico: letra 12 e entrelinha simples.
export const AJ_ORIGINAL = { ...structuredClone(PADRAO), letra: 12, entrelinhas: 1 };

export const ORIENTACOES = {
  ledor: "Ler as questões em voz alta para o aluno (ledor), quantas vezes ele pedir.",
  escriba: "Se precisar, o aplicador escreve o que o aluno responder oralmente (escriba).",
  tempoExtra: "Dar tempo extra; não apressar nem mostrar quanto tempo falta.",
  pausas: "Permitir pausas curtas entre as questões.",
  salaSeparada: "Aplicar em local tranquilo, com poucos estímulos (sala separada, se possível).",
  antecipar: "Avisar antes como vai ser a prova (quantas questões, quanto tempo, o que fazer ao terminar).",
  retomarInstrucoes: "Retomar a instrução de cada questão e conferir se o aluno entendeu o que é pedido.",
  sentarFrente: "Sentar perto do aplicador e longe de portas e janelas.",
  materialConcreto: "Permitir material concreto (palitos, material dourado, ábaco).",
  tabuada: "Permitir consultar a tabuada ou uma tabela de apoio.",
  naoDescontarOrtografia: "Na correção, não descontar erros de ortografia quando a questão não avalia ortografia.",
};

// Cores das alternativas: sempre com uma FORMA junto (para quem não distingue cores).
export const CORES = [
  { nome: "azul", hex: "1f6fd1", sobre: "fff", forma: "círculo", simbolo: "●" },
  { nome: "amarelo", hex: "e0a800", sobre: "1b1b1b", forma: "estrela", simbolo: "★" },
  { nome: "vermelho", hex: "d64545", sobre: "fff", forma: "quadrado", simbolo: "■" },
  { nome: "roxo", hex: "7b4fc9", sobre: "fff", forma: "triângulo", simbolo: "▲" },
  { nome: "laranja", hex: "e8761a", sobre: "1b1b1b", forma: "losango", simbolo: "◆" },
];

export const ATALHOS = {
  tea: {
    nome: "TEA", cid: "F84 · 6A02",
    aj: { letra: 16, bordaQuestao: true, destacarComandos: true, frasesSeparadas: true, alternativasMax: 3, caixasMarcar: true,
      orientacoes: ["antecipar", "salaSeparada", "tempoExtra", "retomarInstrucoes"] },
  },
  tdah: {
    nome: "TDAH", cid: "F90 · 6A05",
    aj: { bordaQuestao: true, destacarComandos: true, checkFeito: true,
      orientacoes: ["tempoExtra", "pausas", "sentarFrente", "retomarInstrucoes"] },
  },
  dislexia: {
    nome: "Dislexia", cid: "F81.0 · 6A03.0",
    aj: { letra: 16, entrelinhas: 1.5, espacoLetras: true, destacarComandos: true, frasesSeparadas: true, linhasExtra: 2, vfCircular: true,
      orientacoes: ["ledor", "tempoExtra", "naoDescontarOrtografia"] },
  },
  discalculia: {
    nome: "Discalculia", cid: "F81.2 · 6A03.2",
    aj: { letra: 16, bordaQuestao: true, destacarComandos: true, linhasExtra: 2,
      orientacoes: ["materialConcreto", "tabuada", "tempoExtra", "ledor"] },
  },
  di: {
    nome: "Deficiência intelectual", cid: "F70–F79 · 6A00",
    aj: { letra: 18, caixaAlta: true, bordaQuestao: true, destacarComandos: true, frasesSeparadas: true, alternativasMax: 2,
      caixasMarcar: true, vfCircular: true, imagensMaiores: true,
      orientacoes: ["ledor", "escriba", "tempoExtra", "materialConcreto", "retomarInstrucoes"] },
  },
  ansiedade: {
    nome: "Ansiedade", cid: "F41 · 6B00",
    aj: { bordaQuestao: true, mensagemInicio: true,
      orientacoes: ["salaSeparada", "pausas", "tempoExtra", "antecipar"] },
  },
  naoEscreve: {
    nome: "Não consegue escrever", cid: "sem CID",
    aj: { letra: 16, caixasMarcar: true, coresOpcoes: true, vfCircular: true, alternativasMax: 3, soObjetivas: true,
      orientacoes: ["ledor", "escriba", "tempoExtra"] },
  },
  alfabetizacao: {
    nome: "Ainda se alfabetizando", cid: "sem CID",
    aj: { letra: 18, caixaAlta: true, entrelinhas: 1.5, vfCircular: true, orientacoes: ["ledor", "escriba"] },
  },
};

// Junta atalhos: vale sempre o MAIS apoio (letra maior, menos por página, menos alternativas...).
export function juntarAtalhos(ids) {
  const aj = structuredClone(PADRAO);
  for (const id of ids) {
    const a = ATALHOS[id]?.aj;
    if (!a) continue;
    for (const [k, v] of Object.entries(a)) {
      if (k === "orientacoes") aj.orientacoes = [...new Set([...aj.orientacoes, ...v])];
      else if (k === "porPagina" || k === "alternativasMax") aj[k] = aj[k] ? Math.min(aj[k], v) : v;
      else if (typeof v === "number") aj[k] = Math.max(aj[k], v);
      else if (v === true) aj[k] = true;
    }
  }
  return aj;
}

// ---------- Texto ----------
const COMANDOS = ["leia", "releia", "observe", "marque", "circule", "complete", "escreva", "responda", "desenhe", "ligue", "pinte",
  "numere", "sublinhe", "calcule", "resolva", "explique", "copie", "recorte", "cole", "pinte", "identifique", "assinale", "relacione",
  "organize", "ordene", "separe", "conte", "compare", "encontre", "localize", "nomeie", "cite", "dê", "faça", "arme", "efetue", "não", "nao", "exceto", "incorreta", "incorretas", "errada", "erradas", "falsa", "falsas"];
const RE_COMANDOS = new RegExp(`(^|[^\\p{L}*])(${COMANDOS.join("|")})(?=[^\\p{L}]|$)`, "giu");

// Negrito nos comandos (fora de trechos que já estão em negrito).
export function destacarComandos(texto) {
  return texto.split(/(\*\*[^*]+\*\*)/).map((parte) => parte.startsWith("**") ? parte : parte.replace(RE_COMANDOS, "$1**$2**")).join("");
}

// Uma frase por linha (quebra depois de . ? ! seguido de espaço e letra maiúscula, número ou aspas).
export function separarFrases(texto) {
  return texto.replace(/([.?!:])(\*\*)?\s+(?=(\*\*)?["“(]?[\p{Lu}\d])/gu, "$1$2\n");
}

// "texto com **negrito**" -> [{ t, b }]
export function pedacos(texto) {
  return texto.split(/(\*\*[^*\n]+\*\*)/).filter(Boolean).map((p) => p.startsWith("**") && p.endsWith("**") && p.length > 4 ? { t: p.slice(2, -2), b: true } : { t: p.replace(/\*\*/g, ""), b: false });
}

const maiusc = (t) => t.toLocaleUpperCase("pt-BR");

function tratarTexto(texto, aj) {
  let t = String(texto || "");
  if (aj.destacarComandos) t = destacarComandos(t);
  if (aj.frasesSeparadas) t = separarFrases(t);
  if (aj.caixaAlta) t = maiusc(t);
  return t.split("\n").map((l) => l.trim()).filter(Boolean).map(pedacos);
}

// ---------- Montagem ----------
// Devolve a prova pronta para desenhar (papel, Word ou tela):
// { titulo, mensagem, avisos, paginas: [[questão]], orientacoes: [texto], estilo }
export function montar(prova, ajParcial = {}) {
  const aj = { ...PADRAO, ...ajParcial };
  const avisos = [];
  const tipoDe = (q) => q.tipo || (q.alternativas?.length ? "multipla" : q.itensVF?.length ? "vf" : "aberta");
  let escolhidas = prova.questoes.filter((q) => !aj.questoes || aj.questoes.includes(q.id));
  if (aj.soObjetivas) {
    const fora = escolhidas.filter((q) => !["multipla", "vf"].includes(tipoDe(q)));
    if (fora.length) avisos.push(`${fora.length} quest${fora.length > 1 ? "ões dissertativas ficaram" : "ão dissertativa ficou"} de fora (opção "Só questões de marcar").`);
    escolhidas = escolhidas.filter((q) => !fora.includes(q));
  }
  const questoes = escolhidas.map((q, i) => {
    let alternativas = q.alternativas.map((a, k) => ({ ...a, letra: "abcdefghij"[k] }));
    if (aj.alternativasMax && alternativas.length > aj.alternativasMax) {
      const certas = alternativas.filter((a) => a.correta);
      if (!certas.length) avisos.push(`Questão ${i + 1}: marque a alternativa correta para o app poder tirar alternativas.`);
      else {
        const erradas = alternativas.filter((a) => !a.correta).slice(0, Math.max(0, aj.alternativasMax - certas.length));
        const ficam = new Set([...certas, ...erradas]);
        alternativas = alternativas.filter((a) => ficam.has(a));
      }
    }
    alternativas = alternativas.map((a, k) => ({ ...a, letra: "abcdefghij"[k], cor: aj.coresOpcoes ? CORES[k % CORES.length] : null, linhas: tratarTexto(a.texto, { ...aj, frasesSeparadas: false }) }));
    const tipo = q.tipo || (q.alternativas.length ? "multipla" : q.itensVF?.length ? "vf" : "aberta");
    const extra = Number(aj.linhasExtra || 0);
    return {
      id: q.id,
      numero: i + 1,
      tipo,
      linhas: tratarTexto(q.enunciado, aj),
      imagens: q.imagens || [],
      alternativas,
      itensVF: (q.itensVF || []).map((v) => ({ ...v, linhas: tratarTexto(v.texto, { ...aj, frasesSeparadas: false }) })),
      itens: (q.itens || []).map((it, k) => ({ letra: "abcdefghij"[k], linhas: tratarTexto(it.texto, aj), linhasResposta: (it.linhas ?? 2) + extra })),
      valor: q.valor || "",
      linhasResposta: tipo === "aberta" ? (q.linhas ?? 3) + (q.linhas === 0 ? 0 : extra) : 0,
    };
  });

  const paginas = [];
  paginas.push(questoes);           // sempre corrido: nada de uma questão por folha (economiza papel)

  const titulo = aj.caixaAlta ? maiusc(prova.titulo || "") : prova.titulo || "";
  const instrucoes = (prova.instrucoes || []).flatMap((x) => tratarTexto(x, aj));
  const msg = "Respire fundo. Faça uma questão de cada vez. Se precisar, você pode pedir ajuda.";
  return {
    titulo,
    instrucoes,
    mensagem: aj.mensagemInicio ? (aj.caixaAlta ? maiusc(msg) : msg) : "",
    avisos,
    paginas,
    total: questoes.length,
    orientacoes: aj.orientacoes.map((k) => ORIENTACOES[k]).filter(Boolean),
    aj,
  };
}

// Prova de treino: perguntas bobas para o aluno aprender a usar (ouvir, tocar na cor,
// avançar, terminar) e para o adulto testar o som ANTES do dia da prova. Não vale nota.
export const PROVA_TREINO = {
  titulo: "Treino",
  instrucoes: [],
  questoes: [
    { id: "t1", tipo: "multipla", enunciado: "Qual destes é uma **fruta**?", imagens: [], itensVF: [], itens: [],
      alternativas: [{ texto: "Banana", correta: true }, { texto: "Cadeira" }, { texto: "Sapato" }] },
    { id: "t2", tipo: "multipla", enunciado: "Qual animal faz **au au**?", imagens: [], itensVF: [], itens: [],
      alternativas: [{ texto: "Gato" }, { texto: "Cachorro", correta: true }, { texto: "Peixe" }] },
    { id: "t3", tipo: "vf", enunciado: "Responda verdadeiro ou falso.", imagens: [], alternativas: [], itens: [],
      itensVF: [{ texto: "O céu de dia é azul.", certa: "V" }] },
  ],
};
