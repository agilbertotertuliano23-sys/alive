// Alive · mapa da carreira e contrato (#contrato)
import { estado } from './estado.js';
import { htmlAssinado, aoClicar, htmlContrato, escolha } from './contrato.js';
import { htmlTrilha } from './trilha.js';
import { fmtNum } from './calc.js';
import * as K from './carreiras.js';

let raiz;

export function montar(el) {
  raiz = el;
  el.addEventListener('click', ev => {
    if (ev.target.closest('[data-ver-plano]')) {
      const plano = el.querySelector('.ct-plano');
      plano.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      plano.querySelector('.carreira[aria-pressed="true"]').focus({ preventScroll: true });
      return;
    }
    const anterior = el.querySelector('.ct-plano')?.getBoundingClientRect?.().top;
    if (!aoClicar(ev)) return;
    render();
    if (anterior != null && !estado.contrato) {
      window.scrollBy(0, el.querySelector('.ct-plano').getBoundingClientRect().top - anterior);
    }
  });
}

export function render() {
  const ct = estado.contrato;
  const c = K.carreira((ct || escolha).carreiraId);
  const total = Array.from({ length: c.semanas }, (_,n) => K.planoSemana(c,n,(ct || escolha).porSemana))
    .flat().reduce((soma, s) => soma + s.km, 0);
  raiz.innerHTML = `
    <header class="ct-capa">
      <a class="voltar" href="#inicio">← Hoje</a>
      <div class="ct-titulo">
        <span class="rotulo">${ct ? 'Seu contrato' : 'Prévia da carreira'}</span>
        <h1>${c.nome}</h1>
        <p class="nota">${c.semanas} semanas · ${fmtNum(total)} km no plano</p>
      </div>
    </header>
    ${htmlTrilha(escolha, true)}
    <div class="ct-plano">
      ${ct ? htmlAssinado(ct) : htmlContrato()}
    </div>`;
}
