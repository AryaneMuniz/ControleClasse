// Nomes inventados (o repositório é público).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resumoMes, resumoPeriodo, periodo, moverPeriodo, fichaAluno, textoFicha } from "../js/resumo.js";
import { NAO_FEZ, INCOMPLETO, OUTRA } from "../js/textos.js";

const alunos = [{ id: "a", nome: "Ana" }, { id: "b", nome: "Bruno" }, { id: "c", nome: "Caio" }];
const chamadas = {
  "2026-12-01": { r: { a: { p: true, f: true }, b: { p: true, f: false, o: NAO_FEZ }, c: { p: false } } },
  "2026-12-02": { r: { a: { p: true, f: true }, b: { p: true, f: false, o: INCOMPLETO, n: "faltou a pág. 3" }, c: { p: true, f: true, o: OUTRA, n: "Esqueceu a apostila" } } },
  "2026-12-03": { r: { a: { p: false } } },            // ninguém presente: não conta como dia de aula
  "2026-11-30": { r: { a: { p: true, f: false }, b: { p: true, f: true }, c: { p: true, f: true } } },
};

test("resumo do mês da turma", () => {
  const r = resumoMes(chamadas, alunos, "2026-12");
  assert.equal(r.dias, 2);
  assert.equal(r.presenca, 5 / 6);
  assert.equal(r.dever, 3 / 5);         // Ana 2x + Caio (fez, com recado)
  assert.equal(r.observacoes, 3);
  assert.deepEqual(r.porObs.map(([n]) => n).sort(), [INCOMPLETO, NAO_FEZ, "Outras"].sort());
  assert.deepEqual(r.atencao.map((x) => x.aluno.id), ["b", "c"]);
  const bruno = r.alunos.find((x) => x.aluno.id === "b");
  assert.deepEqual([bruno.naoFez, bruno.incompleto, bruno.faltas], [1, 1, 0]);
});

test("mês sem chamada", () => {
  const r = resumoMes(chamadas, alunos, "2027-01");
  assert.equal(r.dias, 0);
  assert.equal(r.presenca, 0);
  assert.equal(r.atencao.length, 0);
});

test("períodos (ano letivo começando em fevereiro)", () => {
  assert.deepEqual(periodo("mes", "2026-12-19"), { tipo: "mes", de: "2026-12-01", ate: "2026-12-31", rotulo: "Dezembro de 2026" });
  const b = periodo("bimestre", "2026-12-19", 2);   // fev-mar, abr-mai, jun-jul, ago-set, out-nov, dez-jan
  assert.equal(b.de, "2026-12-01");
  assert.equal(b.ate, "2027-01-31");
  assert.equal(b.rotulo, "6º bimestre de 2026 (dez–jan)");
  assert.equal(periodo("bimestre", "2026-04-10", 2).rotulo, "2º bimestre de 2026 (abr–mai)");
  const s = periodo("semestre", "2026-09-01", 2);
  assert.deepEqual([s.de, s.ate, s.rotulo], ["2026-08-01", "2027-01-31", "2º semestre de 2026 (ago–jan)"]);
  const a = periodo("ano", "2027-01-15", 2);
  assert.deepEqual([a.de, a.ate, a.rotulo], ["2026-02-01", "2027-01-31", "Ano letivo 2026/27"]);
  assert.equal(periodo("ano", "2026-05-01", 1).rotulo, "Ano letivo 2026");
  assert.equal(periodo("outro", "2026-12-19", 2, { de: "2026-11-01", ate: "2026-12-02" }).rotulo, "01/11/2026 a 02/12/2026");
  assert.equal(moverPeriodo("bimestre", "2026-12-19", -1), "2026-10-01");
  assert.equal(moverPeriodo("semestre", "2026-12-19", 1), "2027-06-01");
});

test("período com dois meses: evolução mês a mês", () => {
  const r = resumoPeriodo(chamadas, alunos, "2026-11-01", "2026-12-31");
  assert.equal(r.aulas, 3);
  assert.deepEqual(r.porMes.map((m) => [m.mes, m.aulas]), [["2026-11", 1], ["2026-12", 2]]);
  assert.equal(r.porMes[0].dever, 2 / 3);
});

test("ficha do aluno e texto para copiar", () => {
  const f = fichaAluno(chamadas, alunos[1], "2026-11-01", "2026-12-31");
  assert.deepEqual([f.dias, f.faltas, f.naoFez, f.incompleto, f.fez], [3, 0, 1, 1, 1]);
  assert.deepEqual(f.registros.map((r) => r.data), ["2026-11-30", "2026-12-01", "2026-12-02"]);
  const txt = textoFicha({ aluno: alunos[1], turma: "4º ano A", periodo: { rotulo: "Bimestre teste" }, ficha: f });
  assert.match(txt, /^Bruno · 4º ano A\nBimestre teste/);
  assert.match(txt, /Presença: 100% \(0 faltas\)/);
  assert.match(txt, /- 02\/12: Caderno incompleto \(faltou a pág\. 3\)/);
});

test("avisos de sequência", async () => {
  const { sequencias } = await import("../js/resumo.js");
  const nf = { p: true, f: false, o: "Não fez a lição de casa", n: "" };
  const inc = { p: true, f: false, o: "Caderno incompleto", n: "" };
  const ok = { p: true, f: true, o: "", n: "" };
  const fal = { p: false, f: false, o: "", n: "" };
  const ch = {
    "2026-03-02": { r: { a: ok, b: nf, c: ok } },
    "2026-03-03": { r: { a: nf, b: ok, c: fal } },
    "2026-03-04": { r: { a: inc, b: fal, c: fal } },
    "2026-03-05": { r: { a: fal, b: nf, c: fal } },
    "2026-03-06": { r: { a: nf, b: nf, c: fal } },
  };
  const al = [{ id: "a", nome: "Ana" }, { id: "b", nome: "Bia" }, { id: "c", nome: "Caio" }];
  const v = sequencias(ch, al, "2026-03-06", 3);
  assert.deepEqual(v.map((x) => `${x.aluno.nome}:${x.tipo}:${x.n}`), ["Caio:falta:4", "Ana:dever:3"]);
  assert.equal(sequencias(ch, al, "2026-03-06", 0).length, 0);
  assert.equal(sequencias(ch, al, "2026-03-04", 3).length, 0);
});
