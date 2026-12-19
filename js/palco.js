// Alive · palco: um vídeo por vez em tela cheia. Ângulos se encadeiam e depois vem a próxima modalidade.
import { MIDIA, src, poster } from './midia-esportes.js';
import { estado } from './estado.js';
import { resumo, FONTES } from './preferencias.js';
import { perfil } from './previa.js';
import { ATIVIDADES } from './ui.js';

const posicao = { modo: 0, angulo: 0 };   // sobrevive ao redesenho da tela
const angulos = id => [MIDIA[id].capa, ...MIDIA[id].variacoes];
const atual = () => ATIVIDADES[posicao.modo];

export const modoAtual = () => atual().id;

// passos negativos voltam; andar de ângulo estoura para a modalidade vizinha
export function avancar({ modo = 0, angulo = 0 }) {
  const n = ATIVIDADES.length;
  if (modo) { posicao.modo = (posicao.modo + modo + n) % n; posicao.angulo = 0; }
  if (angulo) {
    posicao.angulo += angulo;
    if (posicao.angulo >= angulos(atual().id).length) avancar({ modo: 1 });
  }
  return { ...posicao };
}

export function selecionar(id) {
  const modo = ATIVIDADES.findIndex(a => a.id === id);
  if (modo >= 0) { posicao.modo = modo; posicao.angulo = 0; }
}

export function htmlPalco(dados) {
  const a = atual();
  const v = angulos(a.id)[posicao.angulo];
  return `<section class="palco">
    <div class="palco-midia">
      <video class="palco-video" muted playsinline preload="metadata" src="${src(v.id)}" poster="${poster(v.id)}" aria-label="${a.nome}: ${v.rot}"></video>
      <div class="palco-barras">${ATIVIDADES.map((_, i) => `<i${i < posicao.modo ? ' class="cheia"' : ''}><u></u></i>`).join('')}</div>
      <div class="palco-topo"><span class="rotulo"><i class="ponto-vivo"></i>Ao vivo</span>
        <button type="button" class="palco-angulo" data-acao="outro-angulo" aria-label="Mudar ângulo">Ângulo <span data-p="angulo">${posicao.angulo + 1}/3</span></button></div>
    </div>
    <div class="palco-base">
      <h2 class="cartaz" data-p="nome">${a.nome}</h2>
      <div data-p="objetivo">${objetivo(a.id)}</div>
      <div class="palco-acoes">
        <button type="button" class="botao-cartaz" data-acao="iniciar-modo">Preparar sessão</button>
        <a class="montar-treino" data-p="editar" href="#preparar/${a.id}">${editar(a.id)}</a>
      </div>
    </div>
    <div class="filme">${ATIVIDADES.map((x, i) => `
      <button type="button" data-modo="${x.id}" aria-pressed="${i === posicao.modo}">
        <img src="${poster(MIDIA[x.id].capa.id)}" alt="" loading="lazy"><span>${x.nome}</span>
      </button>`).join('')}</div>
    <div class="palco-dados">${dados.map(d => `<span><b>${d.v}</b><small>${d.rot}</small></span>`).join('')}</div>
    <a class="atalho-cali" data-p="calibrar" href="#impulso/${a.id}"><img alt="" src="assets/icones/impulso.png"><b data-p="rotulo-calibrar">Calibrar ${a.nome.toLowerCase()}</b><span>→</span></a>
  </section>`;
}

const editar = id => estado.preferencia?.atividade === id ? 'Ajustar treino' : 'Montar treino';
function objetivo(id) {
  const e = estado.preferencia;
  if (e?.atividade !== id) return '<p class="palco-resumo">Treino livre · encerre quando quiser</p>';
  const [titulo, detalhe] = resumo(e);
  return `<p class="palco-alvo">${titulo}</p><p class="palco-resumo">${detalhe} · ${FONTES[e.fonte]}</p>${perfil(e)}`;
}

// troca o vídeo sem redesenhar a tela
function mostrar(raiz) {
  const a = atual();
  const v = angulos(a.id)[posicao.angulo];
  const video = raiz.querySelector('.palco-video');
  if (!video) return;
  video.poster = poster(v.id);
  video.src = src(v.id);
  video.setAttribute('aria-label', `${a.nome}: ${v.rot}`);
  if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) video.play?.()?.catch?.(() => {});
  const por = (k, t) => { const el = raiz.querySelector(`[data-p="${k}"]`); if (el) el.textContent = t; };
  por('nome', a.nome);
  por('angulo', `${posicao.angulo + 1}/3`);
  por('editar', editar(a.id));
  raiz.querySelector('[data-p="editar"]').href = `#preparar/${a.id}`;
  raiz.querySelector('[data-p="objetivo"]').innerHTML = objetivo(a.id);
  por('rotulo-calibrar', 'Calibrar ' + a.nome.toLowerCase());
  raiz.querySelector('[data-p="calibrar"]')?.setAttribute('href', `#impulso/${a.id}`);
  [...(raiz.querySelectorAll('.filme button') || [])].forEach((b, i) => b.setAttribute('aria-pressed', String(i === posicao.modo)));
  [...(raiz.querySelectorAll('.palco-barras i') || [])].forEach((b, i) => {
    b.classList.toggle('cheia', i < posicao.modo);
    b.firstElementChild.style.width = '';
  });
}

export function aoClicarPalco(ev, raiz) {
  const b = ev.target.closest('[data-modo]');
  if (b) { posicao.modo = ATIVIDADES.findIndex(a => a.id === b.dataset.modo); posicao.angulo = 0; }
  else if (ev.target.closest('[data-acao="outro-angulo"]')) posicao.angulo = (posicao.angulo + 1) % angulos(atual().id).length;
  else return false;
  mostrar(raiz);
  return true;
}

// chamado a cada redesenho: fim do vídeo, barra de progresso e arrastar para o lado
export function ligarPalco(raiz) {
  const video = raiz.querySelector('.palco-video');
  if (!video?.addEventListener) return;
  video.addEventListener('ended', () => {
    if (estado.preferencia) posicao.angulo = (posicao.angulo + 1) % angulos(atual().id).length;
    else avancar({ angulo: 1 });
    mostrar(raiz);
  });
  video.addEventListener('timeupdate', () => {
    const barra = raiz.querySelectorAll('.palco-barras i')[posicao.modo]?.firstElementChild;
    const fr = (posicao.angulo + video.currentTime / (video.duration || 8)) / angulos(atual().id).length;
    if (barra) barra.style.width = `${Math.min(100, fr * 100).toFixed(1)}%`;
  });
  let x0 = null;
  video.addEventListener('pointerdown', ev => { x0 = ev.clientX; });
  video.addEventListener('pointerup', ev => {
    if (x0 == null) return;
    const dx = ev.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) avancar({ modo: dx < 0 ? 1 : -1 });
    else posicao.angulo = (posicao.angulo + 1) % angulos(atual().id).length;
    mostrar(raiz);
  });
}
