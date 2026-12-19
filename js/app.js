// Alive · rotas e navegação
import * as inicio from './tela-inicio.js';
import * as contrato from './tela-contrato.js';
import * as calibrar from './tela-calibrar.js';
import * as plano from './tela-plano.js';
import * as volta from './tela-volta.js';
import * as preparar from './tela-preparar.js';
import { estado } from './estado.js';
import { ativo } from './tela-sessao.js';

const TELAS = { preparar, inicio, contrato, impulso: calibrar, ritmo: plano, volta };
const montadas = new Set();

function abrir() {
  const pedido = location.hash.slice(1).split('/')[0];
  const primeira = !pedido && !estado.entradaVista && !estado.contrato && !estado.historico.length;
  let aba = primeira ? 'preparar' : Object.hasOwn(TELAS, pedido) ? pedido : 'inicio';
  if (aba === 'preparar' && ativo()) aba = 'volta';
  document.body.classList.toggle('em-preparo', aba === 'preparar');
  document.querySelector('.nav').hidden = aba === 'preparar';
  for (const sec of document.querySelectorAll('.tela')) {
    const ativa = sec.dataset.aba === aba;
    if (!ativa && !sec.hidden) {
      TELAS[sec.dataset.aba].sair?.();
      sec.querySelectorAll('video').forEach(video => video.pause());
    }
    sec.hidden = !ativa;
    if (ativa) {
      if (!montadas.has(aba)) { TELAS[aba].montar(sec); montadas.add(aba); }
      TELAS[aba].render();
    }
  }
  for (const b of document.querySelectorAll('.nav-btn')) {
    const sel = b.dataset.aba === (aba === 'contrato' ? 'inicio' : aba);
    b.setAttribute('aria-selected', String(sel));
    if (sel) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

window.addEventListener('hashchange', abrir);
abrir();
// só em https/localhost: deixa o app abrir sem sinal
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
