// Rodar: node --test testes/
// Correção automática, prova de treino e validade do link. Só provas INVENTADAS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gabaritoDe, corrigir, limparResposta, codigoDaResposta, numeroValor, numBR } from "../../js/provas/correcao.js";
import { codificar, decodificar, semGabarito, limparDoLink, fimDaValidade } from "../../js/provas/link.js";
import { montar, juntarAtalhos, PROVA_TREINO } from "../../js/provas/adaptacoes.js";

const prova = () => ({
  titulo: "Prova de teste", instrucoes: [],
  questoes: [
    { id: "a", tipo: "multipla", enunciado: "Qual é o maior planeta?", valor: "2,0", imagens: [], itensVF: [], itens: [],
      alternativas: [{ texto: "Terra" }, { texto: "Marte" }, { texto: "Vênus" }, { texto: "Júpiter", correta: true }] },
    { id: "b", tipo: "vf", enunciado: "Marque V ou F.", valor: "2", imagens: [], alternativas: [], itens: [],
      itensVF: [{ texto: "O Sol é uma estrela.", certa: "V" }, { texto: "A Lua tem luz própria.", certa: "F" }] },
    { id: "c", tipo: "aberta", enunciado: "Explique a chuva.", valor: "1", imagens: [], alternativas: [], itensVF: [], itens: [], linhas: 3 },
  ],
});

test("gabarito segue a prova MONTADA (com alternativas reduzidas)", () => {
  const m = montar(prova(), juntarAtalhos(["naoEscreve"]));      // até 3 alternativas, só objetivas
  const g = gabaritoDe(m);
  assert.equal(g.length, 2);
  assert.equal(g[0].alts.length, 3);
  assert.equal(g[0].alts[g[0].certa].texto, "Júpiter", "a certa continua apontada depois de tirar alternativas");
  assert.equal(g[0].alts[0].cor, "azul");
  assert.deepEqual(g[1].vf, ["V", "F"]);
  assert.equal(g[0].valor, 2);
});

test("o gabarito do V/F também NÃO vai no link", async () => {
  const m = semGabarito(montar(prova(), {}));
  const json = JSON.stringify(m);
  assert.ok(!json.includes('"certa"'), "sem certa do V/F");
  assert.ok(!json.includes('"correta"'), "sem correta da múltipla");
  const d = limparDoLink(await decodificar(await codificar({ sal: "s", h: "h", e: "abc123", m })));
  assert.equal(d.e, "abc123");
});

test("correção: certa, errada, parcial, em branco e nota pelo valor", () => {
  const m = montar(prova(), {});
  const g = gabaritoDe(m);
  const tudoCerto = corrigir(g, limparResposta({ e: "x", q: [{ a: 3 }, { vf: ["V", "F"] }, { t: { _: "Cai do céu." } }] }));
  assert.deepEqual(tudoCerto.itens.map((i) => i.status), ["certa", "certa", "manual"]);
  assert.equal(tudoCerto.nota, 4); assert.equal(tudoCerto.max, 5, "a questão aberta conta no total");
  const corrigida = corrigir(g, limparResposta({ e: "x", q: [{ a: 3 }, { vf: ["V", "F"] }, { t: { _: "Cai do céu." } }] }), { 2: 0.5 });
  assert.equal(corrigida.itens[2].status, "parcial"); assert.equal(corrigida.pendentes, 0);
  assert.equal(corrigida.nota, 4.5);
  assert.equal(tudoCerto.pendentes, 1);

  const misto = corrigir(g, limparResposta({ e: "x", q: [{ a: 0 }, { vf: ["V", "V"] }, {}] }));
  assert.deepEqual(misto.itens.map((i) => i.status), ["errada", "parcial", "branco"], "questão de escrever sem nada escrito fica em branco");
  assert.equal(misto.nota, 1, "metade do V/F vale metade dos pontos");

  const branco = corrigir(g, limparResposta({ e: "x", q: [] }));
  assert.deepEqual(branco.itens.map((i) => i.status), ["branco", "branco", "branco"]);
  assert.equal(branco.pendentes, 0); assert.equal(branco.objetivas, 2, "a de escrever não conta como de marcar");
  assert.equal(branco.nota, 0);
});

test("correção sem valores: nota de 0 a 10 pelos acertos; sem gabarito não entra na conta", () => {
  const p = prova();
  p.questoes.forEach((q) => { q.valor = ""; });
  p.questoes[1].itensVF.forEach((v) => { delete v.certa; });
  const c = corrigir(gabaritoDe(montar(p, {})), limparResposta({ e: "x", q: [{ a: 3 }, { vf: ["V", "F"] }] }));
  assert.equal(c.itens[1].status, "semGabarito");
  assert.equal(c.objetivas, 1);
  assert.equal(c.nota, 5, "a de escrever em branco entra como zero"); assert.equal(c.max, 10);
  assert.equal(c.pendentes, 1);
});

test("resposta adulterada é limpa (nada de código, índices estranhos ou __proto__)", () => {
  const r = limparResposta({
    e: "<img onerror=x>", ap: "x".repeat(500), em: "agora",
    q: [{ a: 99, vf: ["V", "<b>", 1], t: { _: "ok", __proto__: { mal: 1 }, z: "não", a: "y".repeat(5000) }, au: ["_", "../x"] }],
    s: [{ q: "x", c: "<script>" }], p: [{ q: 1, d: 1e12 }],
  });
  assert.equal(r.e, "");
  assert.equal(r.ap.length, 40);
  assert.equal(r.q[0].a, null);
  assert.deepEqual(r.q[0].vf, ["V", null, null]);
  assert.deepEqual(Object.keys(r.q[0].t).sort(), ["_", "a"]);
  assert.equal(r.q[0].t.a.length, 2000);
  assert.deepEqual(r.q[0].au, ["_"]);
  assert.equal(r.p[0].d, 6 * 3600000);
  assert.equal({}.mal, undefined);
  assert.throws(() => limparResposta(null));
  assert.throws(() => limparResposta({ q: "nada" }));
});

test("resposta vai e volta pelo link e acha o código na mensagem colada", async () => {
  const cod = await codificar({ v: 1, e: "env1", q: [{ a: 1 }] });
  const msg = `Respostas: Prova\nAluno: Lu\n\nProfessora: abra este link:\nhttps://exemplo.github.io/app/#r=${cod}`;
  assert.equal(codigoDaResposta(msg), cod);
  assert.equal(codigoDaResposta(cod), cod);
  assert.equal(codigoDaResposta("oi"), "");
  assert.equal(limparResposta(await decodificar(cod)).q[0].a, 1);
});

test("valores e números em português", () => {
  assert.equal(numeroValor("1,5"), 1.5);
  assert.equal(numeroValor("2.0 pts"), 2);
  assert.equal(numeroValor(""), null);
  assert.equal(numBR(7.25), "7,3");
  assert.equal(numBR(10), "10");
});

test("treino: 3 perguntas, com as adaptações do aluno e cores", () => {
  const m = montar(PROVA_TREINO, { ...juntarAtalhos(["naoEscreve"]), questoes: null });
  assert.equal(m.total, 3);
  assert.equal(m.paginas.flat()[0].alternativas[0].cor.nome, "azul");
  const g = gabaritoDe(m);
  assert.equal(g[0].alts[g[0].certa].texto, "Banana");
});

test("validade do link", () => {
  const agora = new Date(2026, 11, 20, 10, 0).getTime();
  const hoje = new Date(fimDaValidade("hoje", agora));
  assert.equal(hoje.getDate(), 20); assert.equal(hoje.getHours(), 23);
  assert.equal(fimDaValidade("7", agora), agora + 7 * 86400000);
  assert.equal(fimDaValidade("0", agora), 0);
  assert.equal(limparDoLink({ m: { paginas: [] }, ate: "x" }).ate, 0);
  assert.equal(limparDoLink({ m: { paginas: [] }, ate: 123, treino: 1 }).treino, true);
});
