// Alive · vídeos das categorias (gerados no Google Flow, convertidos para 540 px em assets/videos)
// capa = o vídeo de frente, como na referência; variações = outras câmeras e poses, mostradas ao abrir a categoria.
const PASTA = 'assets/videos/';

export const MIDIA = {
  corrida: {
    resumo: 'Prova ou rampa → VMA, zonas e previsões',
    capa: { id: 'corrida-capa', rot: 'De frente · câmera fixa' },
    variacoes: [
      { id: 'corrida-2', rot: 'De frente · outra câmera' },
      { id: 'corrida-3', rot: 'De frente · outra câmera' },
    ],
  },
  esteira: {
    resumo: 'Painel × distância real → fator de correção',
    capa: { id: 'esteira-capa', rot: 'De frente · câmera fixa' },
    variacoes: [
      { id: 'esteira-2', rot: 'Perfil · inclinação subindo' },
      { id: 'esteira-3', rot: 'Três-quartos · sprint' },
    ],
  },
  caminhada: {
    resumo: 'Passos numa distância conhecida → passada e cadência',
    capa: { id: 'caminhada-capa', rot: 'De frente · câmera fixa' },
    variacoes: [
      { id: 'caminhada-2', rot: 'Perfil · sobre a grade' },
      { id: 'caminhada-3', rot: 'Três-quartos · na diagonal' },
    ],
  },
  ciclismo: {
    resumo: 'Teste de 20 min → FTP e zonas de potência',
    capa: { id: 'ciclismo-capa', rot: 'De frente · câmera fixa' },
    variacoes: [
      { id: 'ciclismo-2', rot: 'Perfil · rodas em partículas' },
      { id: 'ciclismo-3', rot: 'Sprint em pé nos pedais' },
    ],
  },
  natacao: {
    resumo: '400 m + 200 m → ritmo crítico por 100 m',
    capa: { id: 'natacao-capa', rot: 'De frente · câmera fixa' },
    variacoes: [
      { id: 'natacao-2', rot: 'Perfil · crawl' },
      { id: 'natacao-3', rot: 'Vista de cima' },
    ],
  },
};

export const src = id => `${PASTA}${id}.mp4`;
export const poster = id => `${PASTA}${id}.jpg`;

// Vídeo mudo em loop; com "reduzir movimento" fica parado no pôster.
export function htmlVideo(id, { classe = '', rot = '' } = {}) {
  return `<video class="${classe}" src="${src(id)}" poster="${poster(id)}" muted loop playsinline preload="metadata" data-auto aria-label="${rot}"></video>`;
}
export function tocarVideos(raiz) {
  const parado = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (const v of raiz.querySelectorAll?.('video[data-auto]') || []) {
    if (parado) continue;
    v.play?.()?.catch?.(() => { /* o navegador pode bloquear; o pôster continua visível */ });
  }
}
