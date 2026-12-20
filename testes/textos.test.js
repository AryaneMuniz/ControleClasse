// Testes das mensagens. Rodar: node --test testes/
// Nomes inventados (o repositório é público: nunca usar alunos de verdade aqui).
import { test } from "node:test";
import assert from "node:assert/strict";
import { situacao, resumo, paraMandar, mensagemAluno, mensagemGeral, diaSemana, OUTRA, NAO_FEZ, INCOMPLETO } from "../js/textos.js";

const alunos = [
  { id: "a", nome: "Ana Clara Souza" },
  { id: "b", nome: "Bruno Lima" },
  { id: "c", nome: "Caio Rocha" },
  { id: "d", nome: "Duda Alves" },
  { id: "e", nome: "Elisa Prado" },
];
const regs = {
  a: { p: true, f: true, o: "", n: "" },                       // tudo certo
  b: { p: true, f: false, o: NAO_FEZ, n: "" },                 // não fez
  c: { p: true, f: false, o: INCOMPLETO, n: "faltou a página 42" },
  d: { p: true, f: true, o: OUTRA, n: "Fez na apostila errada" },
  // e: sem registro = faltou
};

test("situação de cada aluno", () => {
  assert.equal(situacao(regs.a).tipo, "ok");
  assert.deepEqual(situacao(regs.b), { tipo: "obs", obs: NAO_FEZ, nota: "" });
  assert.equal(situacao(regs.c).nota, "faltou a página 42");
  assert.deepEqual(situacao(regs.d), { tipo: "obs", obs: "Fez na apostila errada", nota: "", outra: true });
  assert.equal(situacao(undefined).tipo, "falta");
  // presente, não marcou "fez" e não escolheu nada = não fez
  assert.equal(situacao({ p: true, f: false, o: "", n: "" }).obs, NAO_FEZ);
  // "Outra" sem texto e com "fez" marcado = nada a avisar
  assert.equal(situacao({ p: true, f: true, o: OUTRA, n: " " }).tipo, "ok");
});

test("placar do dia", () => {
  assert.deepEqual(resumo(alunos, regs), { total: 5, presentes: 4, fizeram: 2, comObs: 3, faltas: 1 });
});

test("quem recebe mensagem", () => {
  assert.deepEqual(paraMandar(alunos, regs, false).map((x) => x.aluno.id), ["b", "c", "d"]);
  assert.deepEqual(paraMandar(alunos, regs, true).map((x) => x.aluno.id), ["b", "c", "d", "e"]);
});

test("mensagem para a família (hoje)", () => {
  const txt = mensagemAluno({ nome: "Bruno Lima", data: "2026-12-18", hoje: "2026-12-18", s: situacao(regs.b), assinatura: "Prof. Rita" });
  assert.equal(txt, [
    "Olá, família de Bruno Lima! Tudo bem?",
    "",
    "Hoje (18/12), Bruno não fez a lição de casa.",
    "",
    "Peço, por favor, que acompanhem em casa. Qualquer dúvida, estou à disposição.",
    "",
    "Prof. Rita",
  ].join("\n"));
});

test("mensagem com complemento e de outro dia", () => {
  const txt = mensagemAluno({ nome: "Caio Rocha", data: "2026-12-17", hoje: "2026-12-18", s: situacao(regs.c), assinatura: "" });
  assert.match(txt, /^Olá, família de Caio Rocha!/);
  assert.match(txt, /Na aula do dia 17\/12\/2026, o caderno de Caio estava incompleto\. Faltou a página 42\./);
  assert.match(txt, /A professora$/);
});

test("observação escrita e falta", () => {
  const d = mensagemAluno({ nome: "Duda Alves", data: "2026-12-18", hoje: "2026-12-18", s: situacao(regs.d), assinatura: "X" });
  assert.match(d, /Hoje \(18\/12\), anotei sobre Duda: fez na apostila errada\./);
  const e = mensagemAluno({ nome: "Elisa Prado", data: "2026-12-18", hoje: "2026-12-18", s: { tipo: "falta" }, assinatura: "X" });
  assert.match(e, /Elisa faltou à aula\./);
  assert.match(e, /Quando Elisa voltar/);
});

test("mensagem geral para a direção", () => {
  const txt = mensagemGeral({ turma: "4º ano A", data: "2026-12-18", alunos, regs, assinatura: "Prof. Rita" });
  assert.equal(txt, [
    "Olá, direção!",
    "",
    "Segue o registro do dever de casa da turma 4º ano A, sexta-feira, 18/12/2026.",
    "",
    "Alunos: 5 · Presentes: 4 · Fizeram o dever: 2",
    "",
    "Não fez a lição de casa (1): Bruno Lima",
    "Caderno incompleto (1): Caio Rocha (faltou a página 42)",
    "Outras observações (1): Duda Alves (Fez na apostila errada)",
    "Faltaram (1): Elisa Prado",
    "",
    "Atenciosamente,",
    "Prof. Rita",
  ].join("\n"));
});

test("dia sem observações", () => {
  const txt = mensagemGeral({ turma: "T", data: "2026-12-18", alunos: [alunos[0]], regs, assinatura: "" });
  assert.match(txt, /Todos os presentes fizeram o dever, sem observações\./);
});

test("dia da semana usa a data local", () => {
  assert.equal(diaSemana("2026-12-19"), "sábado");
  assert.equal(diaSemana("2027-01-01"), "sexta-feira");
});

test("textos personalizados nos Ajustes", () => {
  const modelo = { saudacao: "Bom dia, responsáveis pelo(a) {primeiro}!", fecho: "", fechoFalta: "", nomeNaFrase: "completo" };
  const txt = mensagemAluno({ nome: "Bruno Lima", data: "2026-12-18", hoje: "2026-12-18", s: situacao(regs.b), assinatura: "Prof. Rita", modelo });
  assert.equal(txt, "Bom dia, responsáveis pelo(a) Bruno!\n\nHoje (18/12), Bruno Lima não fez a lição de casa.\n\nProf. Rita");
  const g = mensagemGeral({ turma: "T", data: "2026-12-18", alunos, regs, assinatura: "X", modelo: { saudacao: "", despedida: "Abraços,", placar: false, faltas: false } });
  assert.doesNotMatch(g, /Olá, direção|Alunos: |Faltaram/);
  assert.match(g, /^Segue o registro/);
  assert.match(g, /Abraços,\nX$/);
});

test("fim próprio por observação", async () => {
  const { mensagemAluno, MODELO_PADRAO } = await import("../js/textos.js");
  const modelo = { ...MODELO_PADRAO.familia, porObs: { "Caderno incompleto": "Peço que {primeiro} complete o caderno." } };
  const inc = mensagemAluno({ nome: "Ana Exemplo", data: "2026-03-02", hoje: "2026-03-02", s: { tipo: "obs", obs: "Caderno incompleto", nota: "" }, assinatura: "Prof. X", modelo });
  assert.match(inc, /Peço que Ana complete o caderno\./);
  assert.doesNotMatch(inc, /acompanhem em casa/);
  const nf = mensagemAluno({ nome: "Ana Exemplo", data: "2026-03-02", hoje: "2026-03-02", s: { tipo: "obs", obs: "Não fez a lição de casa", nota: "" }, assinatura: "Prof. X", modelo });
  assert.match(nf, /acompanhem em casa/);
});
