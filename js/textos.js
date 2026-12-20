// textos.js — monta as mensagens a partir da chamada.
// É "puro": recebe dados e devolve texto, sem mexer na tela nem no armazenamento.
// Por isso dá para testar sozinho (veja testes/textos.test.js).

export const OUTRA = "__outra"; // valor do item "Outra (escrever)" no menu de observações
export const NAO_FEZ = "Não fez a lição de casa";
export const INCOMPLETO = "Caderno incompleto";
// Observações que já vêm prontas no primeiro acesso (a professora muda na aba Turma).
export const OBS_INICIAIS = [NAO_FEZ, INCOMPLETO, "Esqueceu o material", "Não trouxe a apostila"];
// Estas duas mexem no "fez o dever" automaticamente, por isso não podem ser apagadas.
export const OBS_FIXAS = [NAO_FEZ, INCOMPLETO];

// Textos que a professora pode mudar em Ajustes. {aluno} = nome completo, {primeiro} = primeiro nome.
export const MODELO_PADRAO = {
  familia: {
    saudacao: "Olá, família de {aluno}! Tudo bem?",
    fecho: "Peço, por favor, que acompanhem em casa. Qualquer dúvida, estou à disposição.",
    fechoFalta: "Quando {primeiro} voltar, vale conferir com um colega o que foi passado na aula.",
    nomeNaFrase: "primeiro", // "primeiro" | "completo"
  },
  direcao: { saudacao: "Olá, direção!", despedida: "Atenciosamente,", placar: true, faltas: true },
};

// Mensagens prontas (Ajustes > Mensagens prontas). Servem para um aluno, cada família ou a turma toda.
export const MODELOS_INICIAIS = [
  { titulo: "Prova marcada", texto: "Olá, família! Nesta semana teremos prova. Peço que ajudem {primeiro} a revisar o conteúdo em casa." },
  { titulo: "Trazer material", texto: "Olá, família! Na próxima aula vamos precisar de material extra. Peço, por favor, que mandem na mochila de {primeiro}." },
];
export const SEM_NOME = "seu filho(a)"; // {aluno}/{primeiro} quando o texto vai para a turma toda

// Texto de uma mensagem pronta: com o nome do aluno (ou "seu filho(a)" para a turma) e a assinatura no fim.
export function mensagemPronta({ texto, nome = "", assinatura }) {
  const corpo = nome ? preencher(texto, nome) : String(texto || "").replaceAll("{aluno}", SEM_NOME).replaceAll("{primeiro}", SEM_NOME);
  return [corpo.trim(), String(assinatura || "").trim() || "A professora"].filter(Boolean).join("\n\n");
}

const preencher = (modelo, nome) => String(modelo || "").replaceAll("{aluno}", String(nome).trim()).replaceAll("{primeiro}", primeiroNome(nome));

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function dataBR(iso) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function diaSemana(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return DIAS[new Date(a, m - 1, d).getDay()]; // data local (não UTC), senão volta um dia
}

export function primeiroNome(nome) {
  return String(nome || "").trim().split(/\s+/)[0] || "";
}

const semPonto = (s) => String(s || "").trim().replace(/[.!;,\s]+$/, "");
const comPonto = (s) => {
  let t = String(s || "").trim();
  if (!t) return "";
  t = t.charAt(0).toUpperCase() + t.slice(1); // vem depois de um ponto: começa maiúscula
  return /[.!?]$/.test(t) ? t : t + ".";
};
const inicioMinusculo = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// O que aconteceu com um aluno no dia, a partir do registro da chamada.
// r = { p: presente, f: fez o dever, o: observação escolhida, n: texto escrito }
// Devolve { tipo: "falta" | "ok" | "obs", obs, nota, outra }
export function situacao(r) {  // usada também no Histórico
  if (!r || !r.p) return { tipo: "falta" };
  const nota = String(r.n || "").trim();
  if (r.o === OUTRA) {
    if (nota) return { tipo: "obs", obs: nota, nota: "", outra: true };
    return r.f ? { tipo: "ok" } : { tipo: "obs", obs: NAO_FEZ, nota: "" };
  }
  if (r.o) return { tipo: "obs", obs: r.o, nota };
  if (!r.f) return { tipo: "obs", obs: NAO_FEZ, nota }; // não marcou "fez" = não fez
  if (nota) return { tipo: "obs", obs: nota, nota: "", outra: true }; // fez, mas deixou um recado
  return { tipo: "ok" };
}

export function resumo(alunos, regs) {
  let presentes = 0, fizeram = 0, comObs = 0;
  for (const a of alunos) {
    const r = regs[a.id];
    const s = situacao(r);
    if (s.tipo !== "falta") presentes++;
    if (r?.p && r?.f && !OBS_FIXAS.includes(r.o)) fizeram++;
    if (s.tipo === "obs") comObs++;
  }
  return { total: alunos.length, presentes, fizeram, comObs, faltas: alunos.length - presentes };
}

// Quem recebe mensagem individual: quem tem observação (e quem faltou, se pedir).
export function paraMandar(alunos, regs, incluirFaltas) {
  return alunos
    .map((aluno) => ({ aluno, s: situacao(regs[aluno.id]) }))
    .filter((x) => x.s.tipo === "obs" || (incluirFaltas && x.s.tipo === "falta"));
}

function frase(nome, s, completo) {
  const p = completo ? String(nome).trim() : primeiroNome(nome);
  if (s.tipo === "falta") return `${p} faltou à aula`;
  if (s.obs === NAO_FEZ) return `${p} não fez a lição de casa`;
  if (s.obs === INCOMPLETO) return `o caderno de ${p} estava incompleto`;
  return `anotei sobre ${p}: ${inicioMinusculo(semPonto(s.obs))}`;
}

// Mensagem para a família de um aluno (rascunho: a professora pode editar).
// Fim próprio de uma observação (Ajustes › "Fim diferente para cada observação"); vazio = fim padrão.
const fechoDaObs = (m, s) => (s.tipo === "obs" && !s.outra ? String(m.porObs?.[s.obs] || "").trim() : "");

export function mensagemAluno({ nome, data, hoje, s, assinatura, modelo = MODELO_PADRAO.familia }) {
  const m = { ...MODELO_PADRAO.familia, ...modelo };
  const quando = data === hoje ? `Hoje (${dataBR(data).slice(0, 5)})` : `Na aula do dia ${dataBR(data)}`;
  const partes = [
    preencher(m.saudacao, nome),
    `${quando}, ${frase(nome, s, m.nomeNaFrase === "completo")}.` + (s.nota ? " " + comPonto(s.nota) : ""),
    preencher(s.tipo === "falta" ? m.fechoFalta : fechoDaObs(m, s) || m.fecho, nome),
    String(assinatura || "").trim() || "A professora",
  ];
  return partes.filter((x) => x.trim()).join("\n\n"); // texto apagado nos Ajustes = parte some
}

// Mensagem geral do dia, para a direção.
export function mensagemGeral({ turma, data, alunos, regs, assinatura, modelo = MODELO_PADRAO.direcao }) {
  const md = { ...MODELO_PADRAO.direcao, ...modelo };
  const rs = resumo(alunos, regs);
  const grupos = new Map([[NAO_FEZ, []], [INCOMPLETO, []]]);
  const outras = [], faltas = [];
  for (const a of alunos) {
    const nome = String(a.nome).trim();
    const s = situacao(regs[a.id]);
    if (s.tipo === "falta") faltas.push(nome);
    else if (s.tipo === "obs" && s.outra) outras.push(`${nome} (${semPonto(s.obs)})`);
    else if (s.tipo === "obs") {
      if (!grupos.has(s.obs)) grupos.set(s.obs, []);
      grupos.get(s.obs).push(nome + (s.nota ? ` (${semPonto(s.nota)})` : ""));
    }
  }
  const linhas = [
    ...(md.saudacao.trim() ? [md.saudacao.trim(), ""] : []),
    `Segue o registro do dever de casa da turma ${String(turma).trim()}, ${diaSemana(data)}, ${dataBR(data)}.`,
    "",
    ...(md.placar ? [`Alunos: ${rs.total} · Presentes: ${rs.presentes} · Fizeram o dever: ${rs.fizeram}`, ""] : []),
  ];
  let algo = false;
  for (const [obs, nomes] of grupos) {
    if (!nomes.length) continue;
    linhas.push(`${obs} (${nomes.length}): ${nomes.join(", ")}`);
    algo = true;
  }
  if (outras.length) { linhas.push(`Outras observações (${outras.length}): ${outras.join("; ")}`); algo = true; }
  if (md.faltas && faltas.length) { linhas.push(`Faltaram (${faltas.length}): ${faltas.join(", ")}`); algo = true; }
  if (!algo) linhas.push("Todos os presentes fizeram o dever, sem observações.");
  linhas.push("", ...(md.despedida.trim() ? [md.despedida.trim()] : []), String(assinatura || "").trim() || "A professora");
  return linhas.join("\n");
}
