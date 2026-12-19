// Alive · guia da corrida em andamento: linha de passos sobre o mapa escuro
import { src, poster } from './midia-esportes.js';

// o vídeo anda no seu passo: 10 km/h = velocidade normal; pausado, congela
export function ritmarVideo(v, velKmh, pausado) {
  if (!v?.play) return;
  if (pausado || velKmh < 1) { v.pause(); return; }
  v.playbackRate = Math.min(1.6, Math.max(0.5, velKmh / 10));
  if (v.paused) v.play()?.catch?.(() => {});
}

// sem GPS, o atleta do vídeo ocupa o lugar do mapa
export const htmlGuia = (comMapa, video) => `<div class="guia${comMapa ? '' : ' sem-mapa'}">
  ${comMapa ? '<div class="mapa" data-v="mapa"></div>'
    : `<video class="guia-video" data-v="video" src="${src(video)}" poster="${poster(video)}" autoplay muted loop playsinline></video>`}
  <ol class="guia-trilho" data-v="trilho"></ol>
  <div class="guia-tempo"><b data-v="gtempo">0:00</b><span>decorrido</span></div>
</div>`;

// passos = [{ titulo, nota, forte }], do destino (em cima) até o que já passou (embaixo)
export function atualizarGuia(el, passos) {
  if (!el) return;
  const html = passos.map(p => `<li class="${p.forte ? 'forte' : p.feito ? 'feito' : ''}"><b>${p.titulo}</b>${p.nota ? `<small>${p.nota}</small>` : ''}</li>`).join('');
  if (el.innerHTML !== html) el.innerHTML = html;
}
