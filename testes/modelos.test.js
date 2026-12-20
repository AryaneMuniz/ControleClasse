// Mensagens prontas. Nomes inventados (o repositório é público).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mensagemPronta, MODELOS_INICIAIS, SEM_NOME } from "../js/textos.js";

test("mensagem pronta para um aluno: preenche o nome e assina", () => {
  const t = mensagemPronta({ texto: "Olá, família de {aluno}! Ajudem {primeiro} a revisar.", nome: "Bruno Teste", assinatura: "Prof. Exemplo" });
  assert.equal(t, "Olá, família de Bruno Teste! Ajudem Bruno a revisar.\n\nProf. Exemplo");
});

test("mensagem pronta para a turma toda: o nome vira 'seu filho(a)'", () => {
  const t = mensagemPronta({ texto: "Ajudem {primeiro} a revisar.", assinatura: "" });
  assert.equal(t, `Ajudem ${SEM_NOME} a revisar.\n\nA professora`);
});

test("modelos iniciais têm nome e texto", () => {
  assert.ok(MODELOS_INICIAIS.length >= 1);
  for (const m of MODELOS_INICIAIS) { assert.ok(m.titulo.trim()); assert.ok(m.texto.trim()); }
});

test("dados: backup antigo ganha os modelos iniciais; backup com modelos mantém os dele", async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {} };
  const { normalizar } = await import("../js/dados.js");
  const antigo = normalizar({ turmas: [] });
  assert.equal(antigo.modelos.length, MODELOS_INICIAIS.length);
  assert.ok(antigo.modelos.every((m) => m.id));
  const meu = normalizar({ turmas: [], modelos: [{ id: "a1", titulo: "Passeio", texto: "Amanhã tem passeio." }, null, "x"] });
  assert.deepEqual(meu.modelos, [{ id: "a1", titulo: "Passeio", texto: "Amanhã tem passeio." }]);
  assert.equal(normalizar({ turmas: [], modelos: [] }).modelos.length, 0); // apagou todas: fica sem
});
