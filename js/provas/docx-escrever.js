// docx-escrever.js — gera o .docx (Word editável) da prova adaptada, a partir do que
// adaptacoes.montar() devolve. Escrito à mão (XML do Word), sem biblioteca.

import { criarZip } from "./zip.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Largura e altura (px) de PNG, JPEG e GIF, para o Word desenhar na proporção certa.
export function tamanhoImagem(d) {
  if (d[0] === 0x89 && d[1] === 0x50) return { w: (d[16] << 24 | d[17] << 16 | d[18] << 8 | d[19]) >>> 0, h: (d[20] << 24 | d[21] << 16 | d[22] << 8 | d[23]) >>> 0 };
  if (d[0] === 0x47 && d[1] === 0x49) return { w: d[6] | d[7] << 8, h: d[8] | d[9] << 8 };
  if (d[0] === 0xff && d[1] === 0xd8) {
    let i = 2;
    while (i < d.length) {
      if (d[i] !== 0xff) { i++; continue; }
      const m = d[i + 1];
      const len = d[i + 2] << 8 | d[i + 3];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: d[i + 7] << 8 | d[i + 8], h: d[i + 5] << 8 | d[i + 6] };
      i += 2 + len;
    }
  }
  return { w: 400, h: 300 };
}

const EXT = { "image/png": "png", "image/jpeg": "jpeg", "image/gif": "gif" };

// Quantas alternativas cabem por linha (Arial: ~0,5 da letra por caractere; "(   )  a) " ~ 10).
export function porLinha(q, letra) {
  const n = q.alternativas.length;
  if (n < 2) return 1;
  const tam = Math.max(...q.alternativas.map((a) => a.linhas.map((l) => l.map((p) => p.t).join("")).join(" ").length));
  const cabe = (c) => (LARGURA - 360) / c / (letra * 10) - 12;   // caracteres por coluna, com folga
  for (const c of [4, 3, 2]) if (c <= n && tam <= cabe(c)) return c === 3 && n === 4 ? 2 : c;   // 4 em 3 colunas fica torto
  return 1;
}

// Economia de papel e tinta (pedido da escola): margem estreita, nada de linha em branco entre as
// questões, imagens contidas, logo em tons de cinza e bordas finas. compacto (a prova original):
// alternativas curtas lado a lado.
const LARGURA = 10466;                              // A4 (11906) menos as margens de 1,27 cm (720 cada)
export function gerarDocx(m, { escola = "", professora = "", disciplina = "", serie = "", periodo = "", logo = null, compacto = false } = {}) {
  const aj = m.aj;
  const meio = aj.letra * 2;                        // tamanho em meio-pontos
  const imagens = [];                               // { id, nome, dados }
  // A caixa da questão é uma tabela de 1 célula (borda de parágrafo o Word parte em
  // pedaços quando o recuo muda) que não se divide entre páginas.
  const borda = "";
  const caixaQuestao = (conteudo) => `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="777777"/><w:left w:val="single" w:sz="8" w:space="0" w:color="777777"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="777777"/><w:right w:val="single" w:sz="8" w:space="0" w:color="777777"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:top w:w="120" w:type="dxa"/><w:left w:w="170" w:type="dxa"/><w:bottom w:w="160" w:type="dxa"/><w:right w:w="170" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${LARGURA}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="5000" w:type="pct"/></w:tcPr>${conteudo}</w:tc></w:tr></w:tbl>`;

  const run = (t, { b = false, tam = null, cor = "" } = {}) =>
    `<w:r><w:rPr>${b ? "<w:b/>" : ""}${cor ? `<w:color w:val="${cor}"/>` : ""}${tam ? `<w:sz w:val="${tam}"/><w:szCs w:val="${tam}"/>` : ""}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
  const runs = (linha) => linha.map((p) => run(p.t, { b: p.b })).join("");
  const par = (conteudo, { junto = true, caixa = false, recuo = 0, alinhar = "", antes = 0, depois = 120, extra = "" } = {}) =>
    `<w:p><w:pPr>${junto ? "<w:keepNext/>" : ""}${caixa && borda ? borda : extra}<w:spacing w:before="${antes}" w:after="${depois}"/>${recuo ? `<w:ind w:left="${recuo}"/>` : ""}${alinhar ? `<w:jc w:val="${alinhar}"/>` : ""}</w:pPr>${conteudo}</w:p>`;
  const quebraPagina = `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
  // parágrafo fininho (3 pt): separa sem gastar uma linha inteira
  const fino = (borda = "", alto = 60) => `<w:p><w:pPr>${borda}<w:spacing w:before="0" w:after="0" w:line="${alto}" w:lineRule="exact"/></w:pPr></w:p>`;

  function imagem(img, maxCm = aj.imagensMaiores ? 12 : 7, maxAltCm = 0, cinza = false) {
    const n = imagens.length + 1;
    const id = "rIdImg" + n;
    const ext = EXT[img.tipo] || "png";
    imagens.push({ id, nome: `media/imagem${n}.${ext}`, dados: img.dados });
    const { w, h } = tamanhoImagem(img.dados);
    let larg = Math.min(maxCm, w / 37.8) * 360000;                   // ~96 dpi
    let alt = Math.round(larg * (h / w));
    if (maxAltCm && alt > maxAltCm * 360000) { larg = larg * (maxAltCm * 360000) / alt; alt = Math.round(maxAltCm * 360000); }  // 2.2*360000 dá 792000.0000000001: o Word recusa número quebrado
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${Math.round(larg)}" cy="${alt}"/><wp:docPr id="${n}" name="Imagem ${n}"/>
<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
<pic:nvPicPr><pic:cNvPr id="${n}" name="imagem${n}.${ext}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}">${cinza ? "<a:grayscl/>" : ""}</a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(larg)}" cy="${alt}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  const corpo = [];
  // Cabeçalho: logo do colégio (se tiver) à esquerda; à direita o colégio, Nome/Data e uma linha com os dados da prova.
  const M = (t) => (aj.caixaAlta ? t.toLocaleUpperCase("pt-BR") : t);
  const dados = [`${M("Data")}: ___/___/_____`, professora && `${M("Professora")}: ${M(professora)}`, disciplina && M(disciplina), serie && M(serie), periodo && M(periodo)].filter(Boolean).join("   ·   ");
  // Quantos "_" cabem na linha do nome (Arial: "_" ~0,556 da letra; 1 pt = 0,0353 cm).
  const em = aj.letra * 0.0353, largura = logo ? 14.9 : 18.4;
  const tracos = Math.max(15, Math.floor((largura - (aj.caixaAlta ? 3.9 : 3.4) * em) / (0.556 * em)) - 2);
  const linhasCab = [
    escola && par(run(M(escola), { b: true, tam: meio + 4 }), { junto: false, depois: 80 }),
    par(run(`${M("Nome")}: ${"_".repeat(tracos)}`), { junto: false, depois: 100 }),
    par(run(dados, { tam: Math.max(18, meio - 4) }), { junto: false, depois: 0 }),
  ].filter(Boolean).join("");
  if (logo) {
    corpo.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="888888"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr>
<w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="${LARGURA - 2000}"/></w:tblGrid>
<w:tr><w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${par(imagem(logo, 3.2, 2.2, true), { junto: false, depois: 80 })}</w:tc>
<w:tc><w:tcPr><w:tcW w:w="${LARGURA - 2000}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${linhasCab}</w:tc></w:tr></w:tbl>`);
  } else corpo.push(linhasCab, fino(`<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="888888"/></w:pBdr>`));
  if (m.titulo) corpo.push(par(run(m.titulo, { b: true, tam: meio + 4 }), { alinhar: "center", junto: false, antes: 160, depois: 120 }));
  if (m.mensagem) corpo.push(par(run(m.mensagem, { b: true }), { junto: false, antes: 120, depois: 240, extra: `<w:pBdr><w:top w:val="dashed" w:sz="8" w:space="6" w:color="777777"/><w:bottom w:val="dashed" w:sz="8" w:space="6" w:color="777777"/></w:pBdr>` }));
  for (const l of m.instrucoes) corpo.push(par(runs(l), { junto: false }));

  m.paginas.forEach((pagina, ip) => {
    if (ip > 0) corpo.push(quebraPagina);
    for (const q of pagina) {
      const bloco = [];
      q.linhas.forEach((l, k) => bloco.push(par((k === 0 ? run(`${q.numero}. `, { b: true }) : "") + runs(l) + (k === q.linhas.length - 1 && q.valor ? run(`  (${q.valor})`, { tam: Math.max(18, meio - 6) }) : ""), { caixa: true, antes: k === 0 && !aj.bordaQuestao ? 320 : 0, depois: 60 })));   // 16 pt entre as questões
      for (const img of q.imagens) bloco.push(par(imagem(img), { caixa: true, alinhar: "center" }));
      const lado = compacto && !aj.caixasMarcar && !aj.coresOpcoes ? porLinha(q, aj.letra) : 1;
      if (lado > 1) {                                  // alternativas curtas lado a lado
        const col = Math.floor((LARGURA - 360) / lado);
        const tabs = `<w:tabs>${Array.from({ length: lado - 1 }, (_, k) => `<w:tab w:val="left" w:pos="${360 + col * (k + 1)}"/>`).join("")}</w:tabs>`;
        for (let i = 0; i < q.alternativas.length; i += lado) {
          const linha = q.alternativas.slice(i, i + lado).map((a) => run("(   )  ") + run(`${aj.caixaAlta ? a.letra.toUpperCase() : a.letra}) `, { b: true }) + a.linhas.map(runs).join(run(" "))).join("<w:r><w:tab/></w:r>");
          bloco.push(par(linha, { caixa: true, recuo: 360, depois: 80, extra: tabs }));
        }
      } else for (const a of q.alternativas) {
        const marca = (a.cor ? run(a.cor.simbolo + " ", { tam: meio + 10, cor: a.cor.hex }) : "") + (aj.caixasMarcar ? run("☐  ", { tam: meio + 10 }) : run("(   )  "));
        bloco.push(par(marca + run(`${aj.caixaAlta ? a.letra.toUpperCase() : a.letra}) `, { b: true }) + a.linhas.map(runs).join(run(" ")), { caixa: true, recuo: 360, depois: aj.caixasMarcar ? 120 : 80 }));
      }
      // "between": o Word junta parágrafos com a mesma borda; sem ela só a última linha aparece
      const linhaResp = () => par("", { caixa: true, antes: 240, depois: 0, extra: `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/><w:between w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr>` });
      for (const it of q.itens) {
        it.linhas.forEach((l, k) => bloco.push(par((k === 0 ? run(`${aj.caixaAlta ? it.letra.toUpperCase() : it.letra}) `, { b: true }) : "") + runs(l), { caixa: true, recuo: 360, antes: k === 0 ? 160 : 0 })));
        for (let k = 0; k < it.linhasResposta; k++) bloco.push(linhaResp());
      }
      for (const v of q.itensVF) {
        bloco.push(aj.vfCircular
          ? par(v.linhas.map(runs).join(run(" ")) + "<w:r><w:tab/></w:r>" + run("V", { b: true, tam: meio + 8 }) + run("      ") + run("F", { b: true, tam: meio + 8 }), { caixa: true, recuo: 360, depois: 200, extra: `<w:tabs><w:tab w:val="right" w:pos="${aj.bordaQuestao ? LARGURA - 700 : LARGURA - 100}"/></w:tabs>` })
          : par(run("(      )  ") + v.linhas.map(runs).join(run(" ")), { caixa: true, recuo: 360, depois: 80 }));
      }
      for (let k = 0; k < q.linhasResposta; k++) bloco.push(linhaResp());
      if (aj.checkFeito) bloco.push(par(run("☐ ", { tam: meio + 6 }) + run(aj.caixaAlta ? "TERMINEI" : "Terminei"), { caixa: true, alinhar: "right" }));
      // o último parágrafo da questão não "puxa" o próximo
      bloco[bloco.length - 1] = bloco[bloco.length - 1].replace("<w:keepNext/>", "");
      if (aj.bordaQuestao) corpo.push(caixaQuestao(bloco.join("")), fino("", 240));   // separa as caixas (o Word junta tabelas coladas)
      else corpo.push(...bloco);
    }
  });

  if (m.orientacoes.length) {
    corpo.push(quebraPagina);
    corpo.push(par(run("Orientações para quem aplica a prova", { b: true, tam: 28 }), { junto: false, depois: 120 }));
    corpo.push(par(run("Esta folha não vai para o aluno.", { tam: 22 }), { junto: false, depois: 200 }));
    for (const o of m.orientacoes) corpo.push(par(run("•  ") + run(o), { junto: false, recuo: 360 }));
  }

  const letras = aj.espacoLetras ? `<w:spacing w:val="${Math.round(aj.letra * 0.12 * 20)}"/>` : "";
  const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>${letras}<w:sz w:val="${meio}"/><w:szCs w:val="${meio}"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="${Math.round(aj.entrelinhas * 240)}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
</w:styles>`;
  const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
<w:body>${corpo.join("\n")}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdEstilos" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
${imagens.map((i) => `<Relationship Id="${i.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${i.nome}"/>`).join("\n")}
</Relationships>`;
  const tipos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;
  const raiz = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

  return criarZip([
    { nome: "[Content_Types].xml", dados: tipos },
    { nome: "_rels/.rels", dados: raiz },
    { nome: "word/document.xml", dados: documento },
    { nome: "word/styles.xml", dados: estilos },
    { nome: "word/_rels/document.xml.rels", dados: rels },
    ...imagens.map((i) => ({ nome: "word/" + i.nome, dados: i.dados })),
  ]);
}
