// Várias adaptações da mesma prova: a adaptação antiga (p.aj / p.alunoId) vira um item da lista.
import { test } from "node:test";
import assert from "node:assert/strict";
import { comAdaptadas, normalizar } from "../../js/provas/dados.js";

test("prova antiga com uma adaptação vira a primeira da lista", () => {
  const p = comAdaptadas({ id: "p1", nome: "Prova Teste", questoes: [], aj: { letra: 18 }, alunoId: "al1" });
  assert.equal(p.adaptadas.length, 1);
  assert.deepEqual(p.adaptadas[0].aj, { letra: 18 });
  assert.equal(p.adaptadas[0].alunoId, "al1");
  assert.equal(p.aj, undefined);
  assert.equal(p.alunoId, undefined);
});

test("prova sem adaptação fica com a lista vazia", () => {
  assert.deepEqual(comAdaptadas({ id: "p2", questoes: [] }).adaptadas, []);
});

test("lista que já existe não muda (várias adaptações da mesma prova)", () => {
  const ads = [{ id: "a1", nome: "Grupo leitura", alunoId: "", aj: {} }, { id: "a2", nome: "", alunoId: "b", aj: { letra: 18 } }];
  const E = normalizar({ provas: [{ id: "p3", questoes: [], adaptadas: ads }] });
  assert.equal(E.provas[0].adaptadas.length, 2);
  assert.equal(E.provas[0].adaptadas[1].alunoId, "b");
});
