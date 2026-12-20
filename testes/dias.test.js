// Fim de semana sem chamada, dia "não teve chamada" e mensagens de dias anteriores.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fimDeSemana, teveChamada, diasComPendentes } from "../js/dados.js";

test("sábado e domingo são fim de semana; sexta e segunda não", () => {
  assert.equal(fimDeSemana("2026-12-19"), true);   // sábado
  assert.equal(fimDeSemana("2026-12-20"), true);   // domingo
  assert.equal(fimDeSemana("2026-12-18"), false);  // sexta
  assert.equal(fimDeSemana("2026-12-21"), false);  // segunda
});

test("dia marcado como sem chamada não conta como chamada", () => {
  assert.equal(teveChamada({ r: {}, semAula: true }), false);
  assert.equal(teveChamada({ r: { a: { p: true } } }), true);
});

test("dias anteriores com mensagens pendentes: tira o dia aberto, os apagados e os sem chamada", () => {
  const t = { id: "t1" };
  const e = { chamadas: { t1: {
    "2026-12-18": { r: { a: { p: true } }, m: {} },
    "2026-12-17": { r: { a: { p: true } }, m: {}, mApagadas: true },
    "2026-12-16": { r: {}, semAula: true, m: {} },
    "2026-12-15": { r: { a: { p: true } }, m: {} },
    "2026-12-14": { r: { a: { p: true } }, m: {} },
  } } };
  const contar = (d) => (d === "2026-12-14" ? 0 : 2);
  const r = diasComPendentes(e, t, "2026-12-15", "2026-12-20", contar);
  assert.deepEqual(r, [{ dia: "2026-12-18", pendentes: 2 }]);
});

test("lista de alunos: aceita linha, vírgula, ponto e vírgula e numeração", async () => {
  const { nomesDaLista } = await import("../js/dados.js");
  assert.deepEqual(nomesDaLista("1. Ana Exemplo, 2. Bruno Teste; 3) Carla Modelo\n4- Daniel Ficticio\n\n5\tEva Teste\n12"),
    ["Ana Exemplo", "Bruno Teste", "Carla Modelo", "Daniel Ficticio", "Eva Teste"]);
});
