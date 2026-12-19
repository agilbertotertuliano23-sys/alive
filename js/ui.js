// Alive · utilidades de interface
export const ATIVIDADES = [
  { id: 'corrida', nome: 'Corrida' },
  { id: 'esteira', nome: 'Esteira' },
  { id: 'caminhada', nome: 'Caminhada' },
  { id: 'ciclismo', nome: 'Ciclismo' },
  { id: 'natacao', nome: 'Natação' },
];
export const NOME_INTENSIDADE = {
  caminhada: 'Caminhada', recuperacao: 'Recuperação', leve: 'Leve', endurance: 'Endurance',
  ritmo: 'Ritmo', limiar: 'Limiar', vo2: 'VO2máx', tiro: 'Tiro',
};
export const NOME_TIPO = {
  aquecimento: 'Aquecimento', corrida: 'Corrida', recuperacao: 'Recuperação',
  desaquecimento: 'Desaquecimento', caminhada: 'Caminhada', teste: 'Teste',
};
export const COR_ZONA = ['#35c8ff', '#7ad3a0', '#c6f432', '#ffb547', '#ff5fd2', '#ff6b6b', '#b48cff'];

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function lerNum(v) {
  const n = parseFloat(String(v).replace(',', '.'));
  return isFinite(n) ? n : NaN;
}

export function campo({ id, rot, valor = '', unid = '', modo = 'decimal', dica = '' }) {
  return `<div class="campo" data-campo="${id}">
    <label for="c-${id}">${rot}</label>
    <input id="c-${id}" name="${id}" inputmode="${modo}" autocomplete="off" value="${valor}" placeholder="${dica}">
    ${unid ? `<span class="unid">${unid}</span>` : ''}
  </div>`;
}

export function chips(grupo, opcoes, atual, classe = '') {
  return `<div class="chips ${classe}" role="group" data-grupo="${grupo}">${opcoes
    .map(o => `<button type="button" class="chip" data-valor="${o.id}" aria-pressed="${o.id === atual}">${o.nome}</button>`)
    .join('')}</div>`;
}

export function seg(grupo, opcoes, atual) {
  return `<div class="seg" role="group" data-grupo="${grupo}">${opcoes
    .map(o => `<button type="button" data-valor="${o.id}" aria-pressed="${o.id === atual}">${o.nome}</button>`)
    .join('')}</div>`;
}

export function destaque(rotulo, valor, unid = '', forte = false) {
  return `<div class="destaque${forte ? ' forte' : ''}"><span class="sobre">${rotulo}</span><span class="v num">${valor}${unid ? `<small>${unid}</small>` : ''}</span></div>`;
}

// Perfil de relevo em SVG com marcas de quilômetro.
export function svgRelevo(relevo, parciais, alturaPx = 150) {
  if (!relevo.length) return '';
  const W = 1000, H = alturaPx, pad = 18;
  const dist = relevo[relevo.length - 1].d || 1;
  const elevs = relevo.map(p => p.elev);
  const min = Math.min(...elevs), max = Math.max(...elevs);
  const faixa = Math.max(max - min, 8);
  const x = d => (d / dist) * W;
  const y = e => H - pad - ((e - min) / faixa) * (H - pad * 2.4);
  const pts = relevo.map(p => `${x(p.d).toFixed(1)},${y(p.elev).toFixed(1)}`).join(' ');
  const passo = parciais.length > 24 ? 5 : parciais.length > 12 ? 2 : 1;
  const marcas = parciais.slice(0, -1).map(p => {
    const xx = x(p.ate).toFixed(1);
    const rot = p.n % passo === 0 ? `<text x="${xx}" y="${H - 3}" text-anchor="middle">${p.n}</text>` : '';
    return `<line class="marca-km" x1="${xx}" x2="${xx}" y1="8" y2="${H - pad}"/>${rot}`;
  }).join('');
  return `<svg class="relevo" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Perfil de relevo de ${Math.round(min)} a ${Math.round(max)} m">
    <defs><linearGradient id="gradRelevo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c6f432" stop-opacity=".35"/><stop offset="1" stop-color="#c6f432" stop-opacity="0"/>
    </linearGradient></defs>
    ${marcas}
    <polygon class="area" points="0,${H - pad} ${pts} ${W},${H - pad}"/>
    <polyline class="linha" points="${pts}"/>
  </svg>`;
}

// Liga cliques em chips/segmentados de um grupo.
export function aoEscolher(raiz, grupo, fn) {
  raiz.addEventListener('click', ev => {
    const b = ev.target.closest(`[data-grupo="${grupo}"] [data-valor]`);
    if (b) fn(b.dataset.valor);
  });
}
