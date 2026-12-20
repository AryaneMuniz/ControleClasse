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

import { alvoAprov, assinatura, aplicarDevolutiva, situacao, provaParaPedido, limparPedido } from "../../js/provas/aprovacao.js";

const q = (id, e) => ({ id, tipo: "aberta", enunciado: e, imagens: [], linhas: 3 });
const prova = () => ({ id: "p9", nome: "Prova Teste", questoes: [q("q1", "Um"), q("q2", "Dois"), q("q3", "Três")], meta: {}, instrucoes: [] });

test("cada adaptada tem aprovação própria, separada da original", () => {
  const p = prova();
  const ad = { id: "a9", aj: { letra: 18, questoes: ["q1", "q3"] } };
  const alvo = alvoAprov(p, ad);
  assert.equal(alvo.id, "a9");
  assert.deepEqual(alvo.questoes.map((x) => x.id), ["q1", "q3"]);
  alvo.aprovacao ||= { historico: [{ id: "x1", status: "aguardando" }], pedidoId: "x1", status: "aguardando" };
  assert.equal(ad.aprovacao.status, "aguardando");
  assert.equal(p.aprovacao, undefined);
  assert.equal(aplicarDevolutiva(alvo, { id: "x1", st: "aprovada", c: "" }), "aprovada");
  assert.equal(ad.aprovacao.status, "aprovada");
});

test("mudar a adaptação ou a prova muda a assinatura da adaptada", () => {
  const p = prova();
  const ad = { id: "a9", aj: { letra: 18 } };
  const a1 = assinatura(alvoAprov(p, ad));
  ad.aj.letra = 20;
  const a2 = assinatura(alvoAprov(p, ad));
  assert.notEqual(a1, a2);
  p.questoes[0].enunciado = "Um corrigido";
  assert.notEqual(assinatura(alvoAprov(p, ad)), a2);
  assert.notEqual(assinatura(p), assinatura(alvoAprov(p, ad)));
});

test("o pedido da adaptada leva só adaptações conhecidas", () => {
  const p = prova();
  const alvo = alvoAprov(p, { id: "a9", aj: { letra: 18, invasor: "<x>", orientacoes: ["ledor", "nada"] } });
  const ped = limparPedido({ t: "aprov", id: "pd1", pid: "a9", ver: 1, rot: "Ana", prova: provaParaPedido(alvo) });
  assert.equal(ped.rot, "Ana");
  assert.equal(ped.prova.adaptacao.aj.letra, 18);
  assert.equal(ped.prova.adaptacao.aj.invasor, undefined);
  assert.deepEqual(ped.prova.adaptacao.aj.orientacoes, ["ledor"]);
  assert.equal(situacao(alvo), null);
});

test("prova com som: só ela vai por link; as antigas que já foram por link continuam com som", () => {
  const E = normalizar({
    provas: [{ id: "p1", questoes: [], adaptadas: [
      { id: "a1", aj: { letra: 18 } },                       // só Word/PDF
      { id: "a2", aj: { letra: 14 } },                       // já foi por link
      { id: "a3", aj: { orientacoes: ["ledor"] } },          // pedia ledor
      { id: "a4", aj: { som: false, vozVel: 0.7 } },         // já decidido: respeita
    ] }],
    alunos: [{ id: "x", aj: { vozVel: 0.7 } }],
    envios: [{ id: "e1", adId: "a2" }],
  });
  assert.deepEqual(E.provas[0].adaptadas.map((a) => a.aj.som), [false, true, true, false]);
  assert.equal(E.alunos[0].aj.som, true);
});

test("marcar 'Prova com som' não tira a aprovação da adaptada", () => {
  const p = { id: "p1", nome: "Prova Teste", questoes: [], adaptadas: [{ id: "a1", aj: { letra: 18 } }] };
  const antes = assinatura(alvoAprov(p, p.adaptadas[0]));
  p.adaptadas[0].aj = { ...p.adaptadas[0].aj, som: true };
  assert.equal(assinatura(alvoAprov(p, p.adaptadas[0])), antes);
});
