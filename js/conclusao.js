// Alive · conclusão da corrida: três cenas em sequência e, no fim, as três juntas com os números
import { dadosConclusao } from './conclusao-dados.js';
import { CENAS } from './conclusao-cenas.js';

const DURACAO = 4.4;   // segundos por cena

export function abrirConclusao(item, historico, contrato) {
  const doc = globalThis.document;
  if (!doc?.body?.append || !globalThis.requestAnimationFrame) return false;
  doc.querySelector('.fim')?.remove();
  const d = dadosConclusao(item, historico, contrato);
  const calmo = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const el = doc.createElement('div');
  el.className = 'fim';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Resultado da sessão');
  doc.body.append(el);

  const onde = location.hash;
  let cena = 0, inicio = null, telas = [];

  function montar(n) {
    cena = n;
    inicio = null;
    const final = cena >= CENAS.length;
    const lista = final ? CENAS : [CENAS[cena]];
    el.classList.toggle('final', final);
    el.innerHTML = `
      <div class="fim-barras">${CENAS.map((_, i) => `<i class="${i < cena ? 'cheia' : ''}"><u></u></i>`).join('')}</div>
      ${final ? '<h2 class="cartaz pequeno">Sessão salva</h2>' : ''}
      <div class="fim-palco">${lista.map(c => `
        <figure>
          <figcaption>${c.titulo}</figcaption>
          <canvas aria-hidden="true"></canvas>
          <p>${c.rodape(d).map(t => `<span>${t}</span>`).join('')}</p>
        </figure>`).join('')}</div>
      ${final ? `<div class="fim-numeros">${d.numeros.map(x => `<div><b>${x.v}</b><span>${x.rot}</span></div>`).join('')}</div>` : ''}
      <div class="fim-acoes">${final
        ? '<button type="button" class="pilula" data-fim="rever">Ver de novo</button><button type="button" class="botao-cartaz" data-fim="fechar">Ver a sessão</button>'
        : '<button type="button" class="pilula" data-fim="pular">Pular</button><span>toque para avançar</span>'}</div>`;
    telas = [...el.querySelectorAll('canvas')].map((canvas, i) => ({ canvas, cena: lista[i] }));
  }

  function quadro(agora) {
    if (!el.isConnected) return;
    inicio ??= agora;
    const t = calmo ? 60 : (agora - inicio) / 1000;
    for (const tela of telas) {
      const { canvas } = tela, w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) continue;
      const k = Math.min(globalThis.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, w, h);
      tela.cena.desenhar(ctx, w, h, t, d);
    }
    if (cena < CENAS.length) {
      const barra = el.querySelectorAll('.fim-barras u')[cena];
      if (barra) barra.style.width = `${Math.min(100, (t / DURACAO) * 100)}%`;
      if (t >= DURACAO && !calmo) montar(cena + 1);
    }
    requestAnimationFrame(quadro);
  }

  function fechar() {
    el.remove();
    removeEventListener('hashchange', aoNavegar);
  }
  const aoNavegar = () => { if (location.hash !== onde) fechar(); };
  addEventListener('hashchange', aoNavegar);

  el.addEventListener('click', ev => {
    const acao = ev.target.closest('[data-fim]')?.dataset.fim;
    if (acao === 'fechar') fechar();
    else if (acao === 'rever') montar(0);
    else if (acao === 'pular') montar(CENAS.length);
    else if (cena < CENAS.length) montar(cena + 1);
  });

  montar(calmo ? CENAS.length : 0);
  requestAnimationFrame(quadro);
  return true;
}
