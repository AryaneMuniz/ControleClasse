// Rodar: node --test testes/   (nomes inventados: o repositório é público)
import { test } from "node:test";
import assert from "node:assert/strict";
import { relatorio } from "../js/relatorio.js";
import { periodo } from "../js/resumo.js";

const E = {
  professora: "Prof. Teste",
  turmas: [
    { id: "t1", nome: "3º ano B", alunos: [{ id: "a1", nome: "Zé <Teste>", ativo: true }, { id: "a2", nome: "Ana Exemplo", ativo: true }] },
    { id: "t2", nome: "5º ano C", alunos: [{ id: "b1", nome: "Caio Modelo", ativo: true }] },
  ],
  chamadas: {
    t1: {
      "2026-03-02": { r: { a1: { p: true, f: false, o: "Não fez a lição de casa", n: "" }, a2: { p: true, f: true, o: "", n: "" } } },
      "2026-04-06": { r: { a1: { p: false, f: false, o: "", n: "" }, a2: { p: true, f: true, o: "", n: "" } } },
    },
    t2: {},
  },
};
const bim = periodo("bimestre", "2026-03-10", 2);

test("relatório da turma", () => {
  const r = relatorio({ E, alcance: "turma", turmaId: "t1", p: bim, hoje: "2026-04-10" });
  assert.equal(r.nome, "relatorio-3-ano-b-1-bimestre-de-2026-fev-mar.html");
  assert.match(r.html, /^<!DOCTYPE html>/);
  assert.match(r.html, /Zé &lt;Teste&gt;/);       // nome escapado
  assert.doesNotMatch(r.html, /<Teste>/);
  assert.match(r.html, /Não fez a lição de casa/);
  assert.doesNotMatch(r.html, /06\/04/);           // abril fica fora do 1º bimestre (fev–mar)
});

test("relatório do aluno e geral", () => {
  const sem = periodo("semestre", "2026-03-10", 2);
  const a = relatorio({ E, alcance: "aluno", turmaId: "t1", alunoId: "a1", p: sem, hoje: "2026-04-10" });
  assert.match(a.html, /Faltou/);
  assert.match(a.html, /02\/03\/2026/);
  assert.match(a.nome, /^relatorio-ze-teste-1-semestre/);
  const g = relatorio({ E, alcance: "geral", p: sem, hoje: "2026-04-10" });
  assert.match(g.html, /Todas as turmas/);
  assert.match(g.html, /5º ano C/);
  assert.match(g.html, /Nenhuma chamada neste período/);
  assert.throws(() => relatorio({ E, alcance: "aluno", turmaId: "t1", alunoId: "x", p: sem, hoje: "2026-04-10" }));
});

import { diarioDia, diarioMes } from "../js/relatorio.js";
test("diário do dia: todos os alunos com P/F, dever e observação", () => {
  const r = diarioDia({ E, turmaId: "t1", dia: "2026-03-02", escola: "Escola Modelo", hoje: "2026-03-03" });
  assert.match(r.nome, /^diario-3-ano-b-2026-03-02\.html$/);
  assert.match(r.html, /Diário de classe/);
  assert.match(r.html, /Escola Modelo/);
  assert.match(r.html, /Zé &lt;Teste&gt;/);
  assert.match(r.html, /Não fez a lição de casa/);
  assert.match(r.html, /2\/2/);
});
test("diário do mês: grade com F para quem faltou", () => {
  const r = diarioMes({ E, turmaId: "t1", mes: "2026-04", hoje: "2026-05-01" });
  assert.match(r.html, /Abril de 2026/);
  assert.match(r.html, /class="F">F</);
  assert.equal(diarioMes({ E, turmaId: "t1", mes: "2026-07", hoje: "2026-08-01" }).html.includes("Nenhuma chamada neste mês"), true);
});

test("fichas do conselho: uma por aluno ativo, com observações e espaço para anotações", () => {
  const r = relatorio({ E, alcance: "fichas", turmaId: "t1", p: bim, hoje: "2026-04-10" });
  assert.equal((r.html.match(/<section class="ficha">/g) || []).length, 2);
  assert.match(r.html, /Conselho de classe · 3º ano B/);
  assert.match(r.html, /<b>02\/03<\/b> Não fez a lição de casa/);
  assert.match(r.html, /Anotações do conselho/);
  assert.match(r.html, /section\.ficha \+ section\.ficha \{ break-before: page; \}/);
  assert.doesNotMatch(r.html, /<Teste>/);
});
