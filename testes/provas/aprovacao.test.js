// Rodar: node --test testes/
// Aprovação da prova pela direção (por link/e-mail). Só provas INVENTADAS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { provaParaPedido, assinatura, limparPedido, limparDevolutiva, aplicarDevolutiva, situacao, emailValido } from "../../js/provas/aprovacao.js";
import { codificar, decodificar } from "../../js/provas/link.js";

const prova = () => ({
  id: "p1", nome: "Ciências 7º ano (inventada)", titulo: "Avaliação", instrucoes: ["Leia com atenção."], meta: { disciplina: "Ciências" },
  alunoId: "x", aj: { letra: 18 },
  questoes: [
    { id: "a", tipo: "multipla", enunciado: "Qual é o **maior** planeta?", valor: "2", imagens: [], itensVF: [], itens: [],
      alternativas: [{ texto: "Terra" }, { texto: "Júpiter", correta: true }] },
    { id: "b", tipo: "vf", enunciado: "Marque.", imagens: [], alternativas: [], itens: [], itensVF: [{ texto: "O Sol é uma estrela.", certa: "V" }] },
  ],
});

test("pedido leva a prova com gabarito e nada de aluno/adaptação", async () => {
  const p = prova();
  const ped = { v: 1, t: "aprov", id: "ped1", pid: p.id, ver: 1, prof: "Prof. Exemplo", email: "prof@exemplo.com", quando: 1, prova: provaParaPedido(p) };
  const json = JSON.stringify(ped);
  assert.ok(!json.includes("alunoId") && !json.includes('"aj"'));
  const d = limparPedido(await decodificar(await codificar(ped)));
  assert.equal(d.prova.questoes[0].alternativas[1].correta, true);
  assert.equal(d.prova.questoes[1].itensVF[0].certa, "V");
  assert.equal(d.prof, "Prof. Exemplo");
  assert.equal(d.email, "prof@exemplo.com");
});

test("pedido adulterado é limpo", () => {
  const d = limparPedido({ t: "aprov", id: "a1", pid: "p1", ver: 5000, prof: "<script>x</script>".repeat(20), email: "x<y>@z",
    prova: { nome: 1, questoes: [{ tipo: "<b>", enunciado: { a: 1 }, imagens: [{ src: "javascript:alert(1)" }, { src: "data:image/svg+xml;base64,AA" }],
      alternativas: [{ texto: "a", correta: "sim" }], itensVF: [{ certa: "X" }], __proto__: { mal: 1 } }] } });
  assert.equal(d.ver, 999);
  assert.equal(d.prof.length, 60);
  assert.equal(d.email, "");
  assert.equal(d.prova.questoes[0].tipo, "aberta");
  assert.equal(d.prova.questoes[0].imagens.length, 0);
  assert.equal(d.prova.questoes[0].alternativas[0].correta, false);
  assert.equal(d.prova.questoes[0].itensVF[0].certa, "");
  assert.equal({}.mal, undefined);
  assert.throws(() => limparPedido({ t: "aprov", id: "../x", pid: "p" }));
  assert.throws(() => limparPedido({ t: "dev", id: "a", pid: "p" }));
});

test("devolutiva: aprova a versão atual, só registra a antiga, ignora pedido desconhecido", () => {
  const p = prova();
  p.aprovacao = { status: "aguardando", pedidoId: "v2", versao: 2, assinatura: assinatura(p),
    historico: [{ id: "v1", versao: 1, status: "aguardando" }, { id: "v2", versao: 2, status: "aguardando" }] };
  assert.equal(aplicarDevolutiva(p, limparDevolutiva({ t: "dev", id: "v1", pid: "p1", st: "alterar", c: "Trocar a questão 2." })), "antiga");
  assert.equal(p.aprovacao.status, "aguardando");
  assert.equal(p.aprovacao.historico[0].comentario, "Trocar a questão 2.");
  assert.equal(aplicarDevolutiva(p, limparDevolutiva({ t: "dev", id: "zz", pid: "p1", st: "aprovada" })), "desconhecida");
  assert.equal(aplicarDevolutiva(p, limparDevolutiva({ t: "dev", id: "v2", pid: "p1", st: "aprovada" })), "aprovada");
  assert.equal(situacao(p).status, "aprovada");
  assert.equal(situacao(p).mudou, false);
  p.questoes[0].alternativas[0].texto = "Mercúrio";              // mudou depois de aprovada
  assert.equal(situacao(p).mudou, true);
});

test("devolutiva estranha vira 'alterar' (nunca aprova por engano)", () => {
  assert.equal(limparDevolutiva({ t: "dev", id: "a", pid: "p", st: "APROVADA!!" }).st, "alterar");
});

test("e-mail válido", () => {
  assert.equal(emailValido("direcao@escola.com.br"), "direcao@escola.com.br");
  assert.equal(emailValido(" a@b.co "), "a@b.co");
  assert.equal(emailValido("sem arroba"), "");
  assert.equal(emailValido('a"@b.com'), "");
});

test("codigoDoLink acha o #d= no link, no e-mail inteiro e no link protegido do Outlook", async () => {
  const { codigoDoLink } = await import("../../js/provas/aprovacao.js");
  assert.equal(codigoDoLink("https://x.github.io/ControleClasse/#d=AbC_-123", "d"), "AbC_-123");
  assert.equal(codigoDoLink("Prova APROVADA.\n\nAbra no app para ver:\nhttps://x/#d=Zz9 \nobrigada", "d"), "Zz9");
  assert.equal(codigoDoLink("https://nam.safelinks.protection.outlook.com/?url=https%3A%2F%2Fx%2F%23d%3DQq_1&data=05", "d"), "Qq_1");
  assert.equal(codigoDoLink("https://x/#a=Qq", "d"), "");
  assert.equal(codigoDoLink("", "d"), "");
});
