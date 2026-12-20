// Rodar: node --test testes/   (prova de exemplo inventada)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lerDocx } from "../../js/provas/docx-ler.js";
import { separarQuestoes } from "../../js/provas/questoes.js";
import { montar, juntarAtalhos, destacarComandos, separarFrases, pedacos } from "../../js/provas/adaptacoes.js";

const exemplo = async () => separarQuestoes((await lerDocx(readFileSync(new URL("./exemplos/prova-ciencias-3ano.docx", import.meta.url)))).blocos);

test("lê o Word e separa as questões", async () => {
  const p = await exemplo();
  assert.equal(p.titulo, "Avaliação de Ciências – 3º ano");
  assert.deepEqual(p.questoes.map((q) => q.tipo), ["multipla", "vf", "aberta", "aberta", "multipla"]);
  assert.equal(p.questoes[0].imagens.length, 1);
  assert.deepEqual(p.questoes[0].alternativas.map((a) => a.texto), ["Cachorro", "Peixe", "Gato", "Galinha"]);
  assert.equal(p.questoes[2].linhas, 2);
  assert.equal(p.questoes[3].linhas, 0);           // "complete ____" responde na linha
  assert.match(p.questoes[2].enunciado, /^Escreva o nome/);
});

test("textos", () => {
  assert.equal(destacarComandos("Leia o texto e marque a correta. NÃO use lápis."), "**Leia** o texto e **marque** a correta. **NÃO** use lápis.");
  assert.equal(destacarComandos("Já está **Marque** aqui"), "Já está **Marque** aqui");
  assert.equal(separarFrases("Observe a imagem. Depois responda: qual é?"), "Observe a imagem.\nDepois responda: qual é?");
  assert.deepEqual(pedacos("a **b** c"), [{ t: "a ", b: false }, { t: "b", b: true }, { t: " c", b: false }]);
});

test("atalhos juntam pelo maior apoio", () => {
  const aj = juntarAtalhos(["tdah", "di"]);
  assert.ok(!aj.porPagina, "nenhum atalho põe uma questão por folha");
  assert.equal(aj.letra, 18);
  assert.equal(aj.alternativasMax, 2);
  assert.ok(aj.checkFeito && aj.caixaAlta);
  assert.ok(aj.orientacoes.includes("pausas") && aj.orientacoes.includes("escriba"));
});

test("monta a prova adaptada", async () => {
  const p = await exemplo();
  let m = montar(p, juntarAtalhos(["di"]));
  assert.equal(m.paginas.length, 1, "corrida, sem uma questão por folha");
  assert.equal(m.paginas[0][0].alternativas.length, 4);   // correta não marcada: não tira
  assert.equal(m.avisos.length, 2);
  p.questoes[0].alternativas[1].correta = true;
  m = montar(p, juntarAtalhos(["di"]));
  assert.deepEqual(m.paginas[0][0].alternativas.map((a) => a.texto), ["Cachorro", "Peixe"]);
  assert.equal(m.titulo, "AVALIAÇÃO DE CIÊNCIAS – 3º ANO");
  m = montar(p, { questoes: [p.questoes[1].id], linhasExtra: 2 });
  assert.equal(m.total, 1);
  assert.equal(m.paginas[0][0].numero, 1);
});

test("gera o Word e ele volta a ser lido", async () => {
  const { gerarDocx } = await import("../../js/provas/docx-escrever.js");
  const p = await exemplo();
  p.questoes[0].alternativas[1].correta = true;
  const m = montar(p, juntarAtalhos(["tea", "tdah"]));
  const bytes = gerarDocx(m, { escola: "Escola Exemplo", professora: "Prof. Teste" });
  const volta = await lerDocx(bytes);
  const textos = volta.blocos.map((b) => b.texto);
  assert.ok(textos.some((t) => t.includes("Escola Exemplo")));
  assert.ok(textos.some((t) => t.startsWith("1. ") && t.includes("Observe")));
  assert.ok(!textos.some((t) => t.includes("Orientações para quem aplica")), "as orientações não vão para o Word");
  assert.equal(volta.blocos.filter((b) => b.imagens.length).length, 1);
  assert.ok(!textos.some((t) => t.includes("Galinha"))); // TEA: máx. 3 alternativas, sai a última errada
});

test("prova com cabeçalho em tabela, valor e itens com resposta", async () => {
  const p = separarQuestoes((await lerDocx(readFileSync(new URL("./exemplos/prova-recuperacao-geografia.docx", import.meta.url)))).blocos);
  assert.equal(p.titulo, "AVALIAÇÃO DE RECUPERAÇÃO DE GEOGRAFIA");
  assert.deepEqual(p.meta, { disciplina: "Geografia", serie: "6º ano", periodo: "3º bimestre" });
  assert.deepEqual(p.questoes.map((q) => q.tipo), ["multipla", "multipla", "itens", "aberta"]);
  assert.ok(p.questoes.every((q) => q.valor === "1,0"));
  assert.equal(p.questoes[0].enunciado.startsWith("Os rios"), true);     // sem "1)" e sem negrito geral
  assert.deepEqual(p.questoes[2].itens.map((i) => i.linhas), [2, 2]);
  assert.match(p.questoes[2].enunciado, /\*\*Lugar A:\*\*/);              // negrito de verdade fica
  const m = montar(p, { linhasExtra: 1 });
  assert.deepEqual(m.paginas[0][2].itens.map((i) => i.linhasResposta), [3, 3]);
  assert.equal(m.paginas[0][3].linhasResposta, 4);
});

test("opções coloridas (aluno que não escreve): cor + forma em cada alternativa", () => {
  const prova = { titulo: "T", questoes: [{ id: "a", tipo: "multipla", enunciado: "Qual?", alternativas: [{ texto: "Um", correta: false }, { texto: "Dois", correta: true }, { texto: "Três" }, { texto: "Quatro" }] }] };
  const m = montar(prova, juntarAtalhos(["naoEscreve"]));
  const alts = m.paginas[0][0].alternativas;
  assert.equal(alts.length, 3);
  assert.deepEqual(alts.map((a) => a.cor.nome), ["azul", "amarelo", "vermelho"]);
  assert.ok(alts.every((a) => a.cor.forma && a.cor.simbolo));
  assert.equal(montar(prova, {}).paginas[0][0].alternativas[0].cor, null);
});

test("só questões de marcar: dissertativas ficam de fora, com aviso", () => {
  const prova = { titulo: "T", questoes: [
    { id: "a", tipo: "multipla", enunciado: "Qual?", alternativas: [{ texto: "Um", correta: true }, { texto: "Dois" }] },
    { id: "b", tipo: "aberta", enunciado: "Explique.", alternativas: [], linhas: 3 },
    { id: "c", tipo: "vf", enunciado: "V ou F", itensVF: [{ texto: "x" }], alternativas: [] },
    { id: "d", tipo: "itens", enunciado: "Responda", itens: [{ texto: "a", linhas: 2 }], alternativas: [] },
  ] };
  const m = montar(prova, juntarAtalhos(["naoEscreve"]));
  assert.deepEqual(m.paginas.flat().map((q) => q.id), ["a", "c"]);
  assert.deepEqual(m.paginas.flat().map((q) => q.numero), [1, 2]);
  assert.match(m.avisos.join(" "), /2 questões dissertativas/);
  assert.equal(montar(prova, {}).total, 4);
});
