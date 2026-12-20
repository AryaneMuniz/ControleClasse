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

import { diasSemChamada } from "../js/dados.js";
test("diasSemChamada: dias úteis recentes sem chamada, sem fim de semana nem dia marcado", () => {
  const e = { chamadas: { t: {
    "2026-12-07": { r: { a: { p: true } } },          // seg: primeira chamada
    "2026-12-08": { r: { a: { p: true } } },
    "2026-12-09": { r: {}, semAula: true },           // marcado sem chamada
    "2026-12-10": { r: { a: { p: false } } },         // aberto, ninguém presente: conta como não feito
    "2026-12-15": { r: { a: { p: true } } },
  } } };
  // hoje = sex 18/12: 17, 16 (úteis sem chamada), 14, 11, 10 sem; 12-13 fim de semana; 09 marcado; antes de 07 não conta
  assert.deepEqual(diasSemChamada(e, "t", "2026-12-18"), ["2026-12-17", "2026-12-16", "2026-12-14", "2026-12-11", "2026-12-10"]);
  assert.deepEqual(diasSemChamada({ chamadas: {} }, "t", "2026-12-18"), []);
  assert.deepEqual(diasSemChamada(e, "t", "2026-12-18", 3), ["2026-12-17", "2026-12-16"]);
});
