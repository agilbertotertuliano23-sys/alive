// Alive · sobrevoo: biblioteca do mapa (carregada só quando o voo abre), camadas e altitude
const LIB = 'https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl';
const SATELITE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const RELEVO = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

let carregando;
export function carregarMapa() {
  if (globalThis.maplibregl) return Promise.resolve(globalThis.maplibregl);
  carregando ??= new Promise((ok, falha) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LIB}.css` });
    const js = Object.assign(document.createElement('script'), { src: `${LIB}.js` });
    js.onload = () => ok(globalThis.maplibregl);
    js.onerror = () => { carregando = null; js.remove(); falha(new Error('sem internet')); };
    document.head.append(css, js);
  });
  return carregando;
}

export const ESTILO = {
  version: 8,
  sources: {
    satelite: { type: 'raster', tiles: [SATELITE], tileSize: 256, maxzoom: 18, attribution: 'Imagens: Esri, Maxar, Earthstar Geographics' },
    relevo: { type: 'raster-dem', tiles: [RELEVO], tileSize: 256, maxzoom: 14, encoding: 'terrarium', attribution: 'Relevo: Mapzen/AWS' },
    ruas: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap · OpenFreeMap' },
  },
  layers: [
    { id: 'fundo', type: 'background', paint: { 'background-color': '#1b2416' } },
    { id: 'satelite', type: 'raster', source: 'satelite', paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.08 } },
    { id: 'predios', type: 'fill-extrusion', source: 'ruas', 'source-layer': 'building', minzoom: 14,
      paint: { 'fill-extrusion-color': '#d9d2c5', 'fill-extrusion-opacity': 0.85,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 4], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } },
  ],
  terrain: { source: 'relevo', exaggeration: 1.4 },
  sky: { 'sky-color': '#5b93c9', 'horizon-color': '#cfe3f2', 'fog-color': '#cfe3f2', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.7 },
};

export const linha = coordenadas => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coordenadas } });

// percurso apagado por baixo, o trecho já feito em laranja por cima
export function porRota(mapa, pontos) {
  mapa.addSource('rota', { type: 'geojson', data: linha(pontos.map(p => [p[1], p[0]])) });
  mapa.addSource('feito', { type: 'geojson', data: linha([]) });
  const camada = (id, source, cor, largura, opacidade = 1) => mapa.addLayer({ id, type: 'line', source,
    layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': cor, 'line-width': largura, 'line-opacity': opacidade } });
  camada('rota', 'rota', '#ffffff', 2.5, 0.55);
  camada('feito-borda', 'feito', '#3a1200', 9);
  camada('feito', 'feito', '#fc5200', 5.5);
}

// altitude real em metros, lida do próprio ladrilho de relevo; null enquanto carrega
const ladrilhos = new Map();
export function altitude(lat, lon, z = 13) {
  const n = 2 ** z;
  const x = ((lon + 180) / 360) * n;
  const y = ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const chave = `${z}/${Math.floor(x)}/${Math.floor(y)}`;
  if (!ladrilhos.has(chave)) {
    ladrilhos.set(chave, null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tela = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
      const ctx = tela.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      ladrilhos.set(chave, ctx.getImageData(0, 0, 256, 256).data);
    };
    img.src = RELEVO.replace('{z}/{x}/{y}', chave);
  }
  const dados = ladrilhos.get(chave);
  if (!dados) return null;
  const k = (Math.floor((y % 1) * 256) * 256 + Math.floor((x % 1) * 256)) * 4;
  return dados[k] * 256 + dados[k + 1] + dados[k + 2] / 256 - 32768;
}
