// zip.js — lê e cria arquivos .zip (um .docx é um .zip com XMLs dentro).
// Sem biblioteca: usa o DecompressionStream do próprio navegador (e do Node, nos testes).
// Criar: grava sem compressão ("store"), que o Word abre normalmente.

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function inflar(dados) {
  const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

// Devolve um Map: caminho dentro do zip -> Uint8Array.
export async function lerZip(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let fim = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (u32(b, i) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error("Esse arquivo não parece um Word (.docx).");
  const total = u16(b, fim + 10);
  let p = u32(b, fim + 16);
  const arquivos = new Map();
  const nomeDec = new TextDecoder();
  for (let k = 0; k < total; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error("Arquivo .docx danificado.");
    const metodo = u16(b, p + 10);
    const tam = u32(b, p + 20);
    const nl = u16(b, p + 28), el = u16(b, p + 30), cl = u16(b, p + 32);
    const local = u32(b, p + 42);
    const nome = nomeDec.decode(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    if (nome.endsWith("/")) continue;
    const ini = local + 30 + u16(b, local + 26) + u16(b, local + 28);
    const bruto = b.subarray(ini, ini + tam);
    if (metodo === 0) arquivos.set(nome, bruto.slice());
    else if (metodo === 8) arquivos.set(nome, await inflar(bruto));
    // outros métodos não aparecem em .docx
  }
  return arquivos;
}

const TABELA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(d) {
  let c = 0xffffffff;
  for (let i = 0; i < d.length; i++) c = TABELA[(c ^ d[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// arquivos: [{ nome, dados (Uint8Array ou string) }] -> Uint8Array do .zip
export function criarZip(arquivos) {
  const enc = new TextEncoder();
  const partes = [], central = [];
  let pos = 0;
  for (const a of arquivos) {
    const dados = typeof a.dados === "string" ? enc.encode(a.dados) : a.dados;
    const nome = enc.encode(a.nome);
    const crc = crc32(dados);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); // UTF-8
    h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, dados.length, true);
    h.setUint32(22, dados.length, true); h.setUint16(26, nome.length, true);
    partes.push(new Uint8Array(h.buffer), nome, dados);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, dados.length, true); c.setUint32(24, dados.length, true);
    c.setUint16(28, nome.length, true); c.setUint32(42, pos, true);
    central.push(new Uint8Array(c.buffer), nome);
    pos += 30 + nome.length + dados.length;
  }
  const tamCentral = central.reduce((s, x) => s + x.length, 0);
  const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, arquivos.length, true); f.setUint16(10, arquivos.length, true);
  f.setUint32(12, tamCentral, true); f.setUint32(16, pos, true);
  const tudo = [...partes, ...central, new Uint8Array(f.buffer)];
  const out = new Uint8Array(tudo.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of tudo) { out.set(x, o); o += x.length; }
  return out;
}
