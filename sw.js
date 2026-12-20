// sw.js — o "service worker": guarda uma cópia do CÓDIGO do app no aparelho, para abrir
// mesmo sem internet (escola com Wi-Fi ruim). Não mexe nos dados (esses ficam no localStorage).
// "Rede primeiro": com internet pega a versão nova do GitHub Pages; sem internet, usa a cópia.

const CACHE = "controle-classe-v33"; // mudou a lista de arquivos? suba o número

const ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/estilo.css",
  "./css/provas.css",
  "./js/app.js",
  "./js/telas.js",
  "./js/textos.js",
  "./js/resumo.js",
  "./js/copia.js",
  "./js/relatorio.js",
  "./js/dados.js",
  "./js/icones.js",
  "./js/provas/app.js",
  "./js/provas/telas.js",
  "./js/provas/papel.js",
  "./js/provas/aluno.js",
  "./js/provas/link.js",
  "./js/provas/correcao.js",
  "./js/provas/aprovacao.js",
  "./js/provas/adaptacoes.js",
  "./js/provas/questoes.js",
  "./js/provas/docx-ler.js",
  "./js/provas/docx-escrever.js",
  "./js/provas/zip.js",
  "./js/provas/dados.js",
  "./js/provas/copia.js",
  "./js/provas/icones.js",
  "./icones/icone.svg",
  "./icones/icone-180.png",
  "./icones/icone-192.png",
  "./icones/icone-512.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" })))));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  if (evento.request.method !== "GET") return;
  if (new URL(evento.request.url).origin !== self.location.origin) return; // fontes do Google: o navegador cuida
  evento.respondWith(
    fetch(evento.request.url, { cache: "no-cache" })
      .then((resposta) => {
        const copia = resposta.clone();
        caches.open(CACHE).then((c) => c.put(evento.request, copia));
        return resposta;
      })
      .catch(() => caches.match(evento.request, { ignoreSearch: true })),
  );
});
