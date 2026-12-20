// Rodar: node --test testes/
// Segurança do link, privacidade/regras e robustez. Só provas de exemplo INVENTADAS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { codificar, decodificar, hashSenha, semGabarito, limparDoLink } from "../../js/provas/link.js";
import { montar, juntarAtalhos, ATALHOS, PADRAO, CORES } from "../../js/provas/adaptacoes.js";
import { papelHtml } from "../../js/provas/papel.js";
import { telaInicio, telaPerfis } from "../../js/provas/telas.js";
import { separarQuestoes } from "../../js/provas/questoes.js";
import { gerarDocx } from "../../js/provas/docx-escrever.js";
import { lerZip } from "../../js/provas/zip.js";

const raiz = (f) => new URL("../../" + f, import.meta.url);
const provaTeste = () => ({
  titulo: "Prova de teste", instrucoes: ["Leia com atenção."],
  questoes: [
    { id: "a", tipo: "multipla", enunciado: "Qual é o **maior** planeta?", valor: "1,0", imagens: [], alternativas: [{ texto: "Terra" }, { texto: "Júpiter", correta: true }, { texto: "Marte" }, { texto: "Vênus" }], itensVF: [], itens: [] },
    { id: "b", tipo: "vf", enunciado: "Marque V ou F.", imagens: [], alternativas: [], itensVF: [{ texto: "O Sol é uma estrela." }], itens: [] },
    { id: "c", tipo: "aberta", enunciado: "Explique a chuva.", imagens: [], alternativas: [], itensVF: [], itens: [], linhas: 3 },
  ],
});

// ---------- link ----------
test("link: vai e volta igual (comprimido)", async () => {
  const obj = { a: 1, t: "ação ç ã é ü 日本", lista: [1, 2, 3] };
  assert.deepEqual(await decodificar(await codificar(obj)), obj);
});

test("link: o gabarito, o valor e as orientações NÃO vão no link", async () => {
  const m = semGabarito(montar(provaTeste(), juntarAtalhos(["tea"])));
  const json = JSON.stringify(m);
  assert.ok(!json.includes('"correta"'), "não pode ter o campo correta");
  assert.ok(!json.includes('"valor":"1,0"'));
  assert.equal(m.orientacoes.length, 0);
});

test("link: a senha vai só embaralhada e depende do sal", async () => {
  const h1 = await hashSenha("1234", "sal1");
  assert.equal(h1, await hashSenha("1234", "sal1"));
  assert.notEqual(h1, await hashSenha("1234", "sal2"));
  assert.notEqual(h1, await hashSenha("1235", "sal1"));
  assert.ok(!h1.includes("1234"));
  const link = await codificar({ sal: "sal1", h: h1, m: semGabarito(montar(provaTeste(), {})) });
  assert.ok(!JSON.stringify(await decodificar(link)).includes('"1234"'));
});

test("link: link FALSO com código escondido é limpo antes de aparecer", () => {
  const mau = {
    sal: "s", h: "h", apelido: "x".repeat(500),
    m: {
      titulo: "<img src=x onerror=alert(1)>", aj: { letra: 9999, caixaAlta: "sim" },
      paginas: [[{
        id: "__proto__", tipo: "<script>", numero: '1"><script>alert(1)</script>',
        linhas: [[{ t: "<b>oi</b>", b: true }]],
        imagens: [{ src: "javascript:alert(1)" }, { src: "data:image/svg+xml;base64,PHN2Zz4=" }, { src: "data:image/png;base64,iVBORw0KGgo=" }],
        alternativas: [{ letra: '"><script>', cor: { nome: "azul", hex: 'x" onclick="alert(1)', simbolo: "<script>" }, linhas: [[{ t: "A" }]] }],
      }]],
    },
  };
  const d = limparDoLink(mau);
  const q = d.m.paginas[0][0];
  assert.equal(q.id, "q1");
  assert.equal(q.numero, 1);
  assert.equal(q.tipo, "aberta");
  assert.equal(q.alternativas[0].letra, "a");
  assert.equal(q.alternativas[0].cor, CORES[0], "cor vem da tabela do app, não do link");
  assert.deepEqual(q.imagens.map((i) => i.tipo), ["image/png"], "só imagem png/jpeg/gif/webp");
  assert.equal(d.m.aj.letra, 32);
  assert.equal(d.apelido.length, 40);
  assert.equal({}.alt, undefined, "sem poluir o Object.prototype");
  // o título com HTML aparece como texto, nunca como tag
  const html = papelHtml({ ...d.m, aj: { ...d.m.aj } }, {});
  assert.ok(!html.includes("<img src=x"));
  assert.ok(html.includes("&lt;img src=x"));
});

test("link: lixo no lugar da prova é recusado", () => {
  assert.throws(() => limparDoLink(null));
  assert.throws(() => limparDoLink({ m: null }));
  assert.equal(limparDoLink({ m: { paginas: "nada" } }).m.total, 0);
});

test("link: prova completa ida e volta (cores, V/F, sem dissertativas)", async () => {
  const p = provaTeste();
  const m = semGabarito(montar(p, juntarAtalhos(["naoEscreve"])));
  const d = limparDoLink(await decodificar(await codificar({ sal: "s", h: "h", ler: true, apelido: "Lu", m })));
  assert.equal(d.m.total, 2);
  const [q1, q2] = d.m.paginas.flat();
  assert.deepEqual(q1.alternativas.map((a) => a.cor.nome), ["azul", "amarelo", "vermelho"]);
  const { textoDaQuestao } = await import("../../js/provas/aluno.js");
  assert.match(textoDaQuestao(q1), /Opção A, azul: terra\. Opção B, amarelo: júpiter/i, "a voz fala a letra E a cor");
  assert.ok(q1.linhas.flat().some((x) => x.b && /maior/i.test(x.t)), "negrito preservado");
  assert.equal(q2.tipo, "vf");
});

// ---------- privacidade e regras ----------
test("regras: o atalho por CID não deixa rastro do diagnóstico nas adaptações", () => {
  for (const id of Object.keys(ATALHOS)) {
    const json = JSON.stringify(juntarAtalhos([id]));
    assert.ok(!/F\d{2}|6A0|6B0|TEA|TDAH|dislexia|discalculia|defici/i.test(json), `atalho ${id} vazou: ${json}`);
  }
});

test("regras: o link não leva nome do colégio, da professora nem a logo", async () => {
  const m = semGabarito(montar(provaTeste(), {}));
  const json = JSON.stringify(m);
  assert.ok(!/escola|professora|logo/i.test(json));
});

test("regras: nada de cronômetro, ranking, nota ou recompensa aleatória na tela do aluno", () => {
  const aluno = readFileSync(raiz("js/provas/aluno.js"), "utf8").replace(/\/\/.*$/gm, "");   // sem comentários
  assert.ok(!/setInterval|cron[oô]metro|ranking|pontua[cç][aã]o|Math\.random/i.test(aluno));
  assert.ok(!/acertou|errou/i.test(aluno), "sem certo/errado na hora");
});

test("privacidade: a prova do aluno não carrega nada de fora (fontes, scripts, rastreadores)", () => {
  const html = readFileSync(raiz("index.html"), "utf8");
  assert.ok(!/(src|href)="https?:\/\//i.test(html), "index.html chama endereço externo");
  const principal = readFileSync(raiz("js/app.js"), "utf8");
  assert.match(principal, /if \(!location\.hash\.startsWith\("#p="\)\) \{\s*for \(const \[rel, href/, "as fontes do Google só entram fora da prova do aluno");
  for (const f of ["js/provas/app.js", "js/provas/aluno.js", "js/provas/telas.js", "js/provas/link.js", "css/provas.css", "css/estilo.css"]) {
    const c = readFileSync(raiz(f), "utf8").replace(/\/\/.*$/gm, "");
    const externos = [...c.matchAll(/https?:\/\/[^\s"'`)]+/g)].map((x) => x[0]).filter((u) => !/schemas\.openxmlformats|wa\.me|w3\.org/.test(u));
    assert.deepEqual(externos, [], `${f} chama: ${externos}`);
  }
});

test("app: todos os arquivos da lista do service worker existem (abre sem internet)", () => {
  const sw = readFileSync(raiz("sw.js"), "utf8");
  const arquivos = [...sw.matchAll(/"\.\/([^"]*)"/g)].map((x) => x[1]).filter(Boolean);
  assert.ok(arquivos.length > 10);
  for (const f of arquivos) assert.ok(existsSync(raiz(f)), `falta ${f}`);
  const js = ["app", "telas", "papel", "aluno", "link", "correcao", "aprovacao", "adaptacoes", "questoes", "docx-ler", "docx-escrever", "zip", "dados", "copia", "icones"];
  for (const j of js) assert.ok(arquivos.includes(`js/provas/${j}.js`), `sw.js não guarda js/provas/${j}.js`);
  assert.ok(arquivos.includes("css/provas.css"));
});

// ---------- telas: texto do usuário nunca vira HTML ----------
test("telas: nome de prova e apelido com HTML aparecem como texto", () => {
  const E = { escola: "", professora: "", logo: null, alunos: [{ id: "1", apelido: "<script>x</script>", aj: PADRAO }],
    provas: [{ id: "p1", nome: '<img src=x onerror="alert(1)">', questoes: [], meta: { disciplina: "<b>" }, criada: "2026-12-20" }] };
  const h = telaInicio(E) + telaPerfis(E);
  assert.ok(!h.includes("<img src=x") && !h.includes("<script>x"));
});

// ---------- leitura do Word: casos difíceis ----------
const bloco = (texto, extra = {}) => ({ texto, pedacos: [{ t: texto, b: false }], rotulo: "", nivel: 0, imagens: [], ...extra });

test("leitura: documento vazio ou sem questões não quebra", () => {
  assert.equal(separarQuestoes([]).questoes.length, 0);
  assert.equal(separarQuestoes([bloco("Só um texto qualquer.")]).questoes.length, 0);
});

test("leitura: numerações diferentes e alternativas em maiúscula", () => {
  const p = separarQuestoes([
    bloco("Avaliação de Matemática"),
    bloco("Questão 10 - Quanto é 2 + 2?"), bloco("A) 3"), bloco("B) 4"),
    bloco("11. Complete: ____"),
    bloco("12) Marque V ou F:"), bloco("( ) 1 é par"), bloco("(  ) 2 é par"),
  ]);
  assert.equal(p.titulo, "Avaliação de Matemática");
  assert.deepEqual(p.questoes.map((q) => q.tipo), ["multipla", "aberta", "vf"]);
  assert.equal(p.questoes[0].alternativas.length, 2);
  assert.equal(p.questoes[1].linhas, 0, "complete com ____ responde na própria linha");
  assert.equal(p.questoes[2].itensVF.length, 2);
});

// ---------- montagem ----------
test("montagem: sem alternativa correta marcada, não tira nenhuma e avisa", () => {
  const p = provaTeste(); p.questoes[0].alternativas.forEach((a) => { a.correta = false; });
  const m = montar(p, { alternativasMax: 2 });
  assert.equal(m.paginas[0][0].alternativas.length, 4);
  assert.match(m.avisos.join(), /marque a alternativa correta/);
});

test("montagem: a correta nunca é tirada ao reduzir alternativas", () => {
  for (const max of [2, 3]) {
    const alts = montar(provaTeste(), { alternativasMax: max }).paginas[0][0].alternativas;
    assert.equal(alts.length, max);
    assert.ok(alts.some((a) => a.correta));
  }
});

test("montagem: sempre corrida (mesmo uma adaptação antiga com 1 por página); caixa alta não mexe no negrito", () => {
  const m = montar(provaTeste(), { porPagina: 1, caixaAlta: true });
  assert.equal(m.paginas.length, 1);
  assert.ok(m.paginas[0][0].linhas.flat().some((x) => x.b && x.t === "MAIOR"));
});

// ---------- Word gerado: todos os atalhos e tudo ligado ----------
test("Word: todos os atalhos (sozinhos, juntos e tudo ligado) geram arquivo válido", async () => {
  const logo = { tipo: "image/png", dados: readFileSync(raiz("icones/icone-192.png")) };
  const combos = [...Object.keys(ATALHOS).map((k) => juntarAtalhos([k])), juntarAtalhos(Object.keys(ATALHOS)),
    { ...PADRAO, letra: 24, entrelinhas: 2, espacoLetras: true, caixaAlta: true, porPagina: 0, bordaQuestao: true, destacarComandos: true, frasesSeparadas: true,
      alternativasMax: 2, caixasMarcar: true, coresOpcoes: true, vfCircular: true, linhasExtra: 4, imagensMaiores: true, checkFeito: true, mensagemInicio: true, orientacoes: ["ledor", "escriba"] }];
  for (const aj of combos) {
    for (const comLogo of [true, false]) {
      const bytes = gerarDocx(montar(provaTeste(), aj), { escola: "Escola <Teste> & Cia", professora: "Prof. \"Exemplo\"", logo: comLogo ? logo : null });
      const arq = await lerZip(bytes);
      const doc = new TextDecoder().decode(arq.get("word/document.xml"));
      assert.ok(!/undefined|NaN|\[object/.test(doc), "valor quebrado no Word");
      assert.ok(!/\b(cx|cy)="\d+\.\d/.test(doc), "tamanho de imagem com vírgula (o Word recusa)");
      assert.ok(/Escola &lt;Teste&gt; &amp; Cia/i.test(doc), "texto escapado no XML");
      const abre = (doc.match(/<w:tbl>/g) || []).length, fecha = (doc.match(/<\/w:tbl>/g) || []).length;
      assert.equal(abre, fecha);
      assert.equal((doc.match(/<w:p>/g) || []).length, (doc.match(/<\/w:p>/g) || []).length);
    }
  }
});

test("senha: espera crescente depois de 5 erros seguidos", async () => {
  const { esperaDepoisDeErros, ESPERA_BASE_MS } = await import("../../js/provas/aluno.js");
  assert.equal(esperaDepoisDeErros(1), 0);
  assert.equal(esperaDepoisDeErros(4), 0);
  assert.equal(esperaDepoisDeErros(5), ESPERA_BASE_MS);
  assert.equal(esperaDepoisDeErros(6), 0);
  assert.equal(esperaDepoisDeErros(10), ESPERA_BASE_MS * 2);
  assert.equal(esperaDepoisDeErros(15), ESPERA_BASE_MS * 4);
  assert.ok(esperaDepoisDeErros(500) <= ESPERA_BASE_MS * 32, "a espera tem teto");
});
