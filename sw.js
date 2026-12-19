// Alive · funciona sem internet na rua: tenta a rede e cai na cópia guardada. Vídeos ficam de fora.
const CACHE = 'alive-v24';
const NUCLEO = [
  'js/camera/direcao.js', 'js/camera/controle-direcao.js', 'js/camera/paisagem.js',
  'css/camera.css', 'js/cronometro.js', 'js/armazem.js', 'js/exportar.js', 'js/enviar.js', 'js/guardado.js', 'js/camera/formacao.js', 'js/camera/pose.js',
  ...['painel','cena','clipe','compor','medidas','movimento','simulador'].map(id => 'js/camera/' + id + '.js'),
  ...['mapas-ossos','personagens','retarget'].map(id => 'js/arena/' + id + '.js'),
  ...['mordecai','rigby','sousa-vale'].map(id => 'assets/personagens/' + id + '.glb'),
  ...['three.module.min.js','three.core.min.js','addons/loaders/GLTFLoader.js','addons/utils/BufferGeometryUtils.js','addons/utils/SkeletonUtils.js'].map(id => 'assets/vendor/arena/' + id),
  'js/ruas/grafo.js', 'js/ruas/identificar.js', 'js/ruas/ao-vivo.js', 'js/ruas/painel.js', 'assets/regiao/ruas.json',
  'css/regiao.css', 'js/regiao/relevo.js', 'js/regiao/malhas.js', 'js/regiao/maquete.js', 'assets/regiao/regiao.json',
  'css/voo.css', 'js/voo.js', 'js/voo-camera.js', 'js/voo-mapa.js', 'js/cidade.js',
  'js/agenda.js', 'js/periodizacao.js', 'js/estatisticas.js', 'js/paineis.js',
  'js/instrumentos.js', 'js/gestos-calendario.js',
  'css/periodizacao.css', 'css/estatisticas.css',
  './', 'index.html', 'manifest.webmanifest',
  'css/cidade.css', 'assets/vendor/three/three.module.min.js', 'assets/vendor/three/three.core.min.js',
  ...['orla','centro','serra','estadio'].map(id => 'assets/cidade/' + id + '.png'),
  ...['elemento','malha','bairros','curso','luz','gestos','visor'].map(id => 'js/cidade/' + id + '.js'),
  'css/trilha.css', 'js/cenarios.js', 'js/estrada.js',
  'css/entrada.css', 'css/treinos.css', 'js/tela-preparar.js', 'js/preferencias.js', 'js/previa.js',
  ...['corrida', 'esteira', 'caminhada', 'ciclismo', 'natacao'].map(id => 'assets/videos/' + id + '-capa.jpg'),
  'css/base.css', 'css/nav.css', 'css/telas.css', 'css/historico.css', 'css/esportes.css', 'css/mapa.css', 'css/inicio.css', 'css/palco.css', 'js/palco.js', 'css/conclusao.css', 'js/conclusao.js', 'js/conclusao-dados.js', 'js/conclusao-cenas.js', 'js/trilha.js', 'js/tela-contrato.js',
  'js/carreiras.js', 'js/contrato.js', 'js/guia.js', 'js/performance.js', 'js/replay.js', 'js/tela-inicio.js',
  'js/app.js', 'js/calc.js', 'js/demo.js', 'js/estado.js', 'js/graficos.js', 'js/historico.js', 'js/mapa.js',
  'js/midia-esportes.js', 'js/rota.js', 'js/tela-calibrar.js', 'js/tela-plano.js', 'js/tela-sessao.js',
  'js/tela-volta.js', 'js/ui.js',
  'assets/icones/impulso.png', 'assets/icones/ritmo.png', 'assets/icones/volta.png',
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(NUCLEO)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('alive-v') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.mp4')) return;
  ev.respondWith(fetch(ev.request).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(ev.request, copia)); }
    return r;
  }).catch(() => caches.match(ev.request, { ignoreSearch: true })));
});
