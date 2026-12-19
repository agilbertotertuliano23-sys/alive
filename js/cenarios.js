// Paisagens vetoriais do mapa de carreira. A estrada ocupa o centro do vale.
export const PAISAGENS = {
  Base: { nome: 'Vale dos pinheiros', ceu: ['#073039','#62b6a2','#f6ed9a'], sol: '#fff3ac', terra: ['#235449','#0e2826','#071515'], brilho: '#a3e9aa' },
  Construção: { nome: 'Cidade noturna', ceu: ['#121434','#7055bb','#ff8c90'], sol: '#d7d9ff', terra: ['#37305f','#1a1d3e','#0b0d1f'], brilho: '#96b3ff' },
  Pico: { nome: 'Serra de gelo', ceu: ['#152659','#689ad9','#ffc6ad'], sol: '#ffdebd', terra: ['#476b80','#1f354b','#0c1624'], brilho: '#b2edff' },
  Polimento: { nome: 'Estádio do sol', ceu: ['#481c49','#da5864','#ffd986'], sol: '#ffedbd', terra: ['#994047','#54212d','#1c101d'], brilho: '#ffc486' },
};
const serie = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const ru = (i, s) => ((i + 19) * 7919 + (s + 7) * 1013 + i * i * 97) % 997 / 997;
const forma = (d, cor, op = 1) => `<path d="${d}" fill="${cor}" opacity="${op}"/>`;
const faixa = (id, cores) => `<linearGradient id="${id}" x2="0%" y2="100%">${cores.map((cor, i) =>
  `<stop offset="${i / (cores.length - 1)}" stop-color="${cor}"/>`).join('')}</linearGradient>`;

function montanhas(neve) {
  const picos = [[-34, 43, 118], [52, 63, 112], [157, 39, 136], [261, 55, 110], [331, 25, 137]];
  return picos.map(([x,y,w], i) => {
    const pedra = neve ? ['#638bb5','#8babc4','#6589ab','#526f95','#58839f'] : ['#3f817a','#478579','#5f9885','#579182','#377671'];
    return `<g transform="translate(${x} ${y}) scale(${w / 120} ${neve ? 1 : .8})">
      ${forma('M-125 113 -48 43 -36 36 -19 20 -10 14 0 0 31 27 43 32 115 113Z', pedra[i])}
      ${forma('M0 0 31 27 43 32 115 113 14 113 -2 75 6 52 -4 47 8 31 -4 28Z', neve ? '#294466' : '#225456')}
      ${forma('M-95 90 -19 20 -10 14 0 0 -22 45 -19 39 -31 68 -26 61 -47 87Z', neve ? '#c6d8df' : '#7ab198', .72)}
      ${neve ? forma('M-56 52 -36 36 -19 20 -10 14 0 0 31 27 43 32 59 49 30 34 24 36 9 21 15 36 -3 22 -22 44 -14 26 -36 47 -31 38Z','#fff0de') : ''}
    </g>`;
  }).join('');
}

function cidade(n, final) {
  return serie(24, i => {
    const x = i * 16 - 10, h = Math.round(22 + ru(i, n) * (final ? 30 : 74));
    return `<g transform="translate(${x} ${140 - h})">
      <rect width="19" height="${h}" fill="${i % 2 ? '#29284e' : '#151933'}"/>
      <rect width="4" height="${h}" fill="#9084d4" opacity=".25"/>
      <path d="M0 0h19 M6 0v-7" stroke="#dbb9ea" stroke-width=".8"/>
      ${serie(4, k => `<path d="M${k * 4 + 3} 5v${h - 9}" stroke="${k === 2 ? '#feb983' : '#89caff'}" stroke-width="1.6" stroke-dasharray="2 ${3 + (k + i) % 7}" opacity=".65"/>`)}
    </g>`;
  }) + (final ? '' : `<path d="M0 124 Q58 123 99 82 Q173 150 262 82 Q301 123 360 124 M0 126H360" fill="none" stroke="#f4b8da" stroke-width="1.5"/>
    <path d="M99 79V140M262 79V140" stroke="#201d33" stroke-width="6"/><path d="M99 79V140M262 79V140" stroke="#ff9fd3" stroke-width="1.5"/>`);
}

function bosque(n, nieve, t) {
  return serie(4, k => {
    const y = 112 + 16 * k;
    const color = (nieve ? ['#416284','#2c4a68','#20354d','#162b3b'] : ['#397168','#245653','#173e39','#102c2a'])[k];
    return forma(`M0 ${y - 15} Q75 ${y - 32} 170 ${y + 8} Q270 ${y - 33} 360 ${y - 8}V190H0Z`, color)
      + serie(36, i => {
        const x = i * 11 - 8;
        return `<use href="#${t}-pine" transform="translate(${x} ${Math.round(y + 7 - Math.abs(x - 177) * .09)}) scale(${(.14 + ru(i + k, n) * .33).toFixed(2)})" color="${color}"/>`;
      });
  });
}

function laterais(fase, n, t) {
  if (fase === 'Polimento') return `<path d="M0 140Q180 176 360 140V176Q180 216 0 176Z" fill="#3b1928"/>
    ${serie(6, i => `<path d="M0 ${141+i*6}q180 38 360 0" fill="none" stroke="#ffd5a5" stroke-dasharray="1 4 2 3" stroke-width="2" opacity=".55"/>`)}
    ${[42, 312].map(x => `<path d="M${x} 86v73" stroke="#321626" stroke-width="4"/>
    <path d="M${x-16} 88h32m-32-6h32" stroke="#fffbdb" stroke-width="5" stroke-dasharray="5 2"/>
    ${forma(`M${x-15} 90l-40 160h120l-50-160Z`,'#fff1bb',.09)}`).join('')}
    ${serie(9,i => `<path d="M${i*65-80} 440L${96+i*21} 181" stroke="#ffc090" opacity=".27"/>`)}`;
  return serie(2, lado => `<g transform="${lado ? 'translate(360 0) scale(-1 1)' : 'translate(0)'}">
    ${serie(12, i => {
      const x = Math.round(ru(i + lado*7,n) * (i % 2 ? 49 : 86)), y = 176 + i * 25;
      if (fase === 'Construção') return `<g transform="translate(${x} ${y})">
        ${forma('M-24 0l23-12 21 9 -22 13Z','#141627')}
        <path d="M0 0v-44h10" fill="none" stroke="#6f759d" stroke-width="2"/>
        <path d="M3-43h10" stroke="#84e3ff" stroke-width="3"/>
        ${forma('M3-43L-4-2h36L13-43Z','#7bd9ff',.12)}</g>`;
      return `<use href="#${t}-pine" color="${i % 3 ? '#081d20' : '#163330'}" transform="translate(${x} ${y}) scale(${(.45+i*.08).toFixed(2)})"/>`;
    })}
  </g>`);
}

export function paisagem(fase, n, t) {
  const a = PAISAGENS[fase], neve = fase === 'Pico', final = fase === 'Polimento', urbana = fase === 'Construção' || final;
  const x = 64 + Math.round(ru(n + 2, 7) * 232);
  return `<defs>
    ${faixa(t+'-ceu', a.ceu)}${faixa(t+'-terra',a.terra)}
    <g id="${t}-pine">
      ${forma('M-2 0v-10h-16l10-16h-7l10-16h-5L0-64l10 22H5l10 16H8l10 16H2V0Z','currentColor')}
      ${forma('M0-64l10 22H5l10 16H8l10 16H0Z',a.brilho,neve ? .32 : .14)}
      ${neve ? forma('M-10-42L0-64l10 22-8-5-2 4-4-4Z','#bad9ec') : ''}
    </g>
  </defs>
  <rect width="360" height="165" fill="url(#${t}-ceu)"/>
  ${serie(42,i => `<circle cx="${Math.round(ru(i,n)*360)}" cy="${Math.round(ru(i+4,n)*70)}" r="${i%4===0?1:.45}" fill="white" opacity=".56"/>`)}
  ${[68,46,27].map((r,i)=>`<circle cx="${x}" cy="65" r="${r}" fill="${a.sol}" opacity="${[.07,.12,1][i]}"/>`).join('')}
  <path d="M0 60h95l-24-4H24ZM220 48h140V43H292ZM83 78h170l-110-5Z" fill="#fff" opacity=".16"/>
  ${urbana ? cidade(n,final) : montanhas(neve)+bosque(n,neve,t)}
  <path d="M0 127Q180 162 360 127V430H0Z" fill="url(#${t}-terra)"/>
  <g stroke="${a.brilho}" stroke-width=".7" opacity=".18" fill="none">
    ${serie(17,i=>`<path d="M0 ${148+i*i*1.05} q90 -14 163 5T360 ${150+i*i*1.05}"/>`)}
    ${serie(14,i=>`<path d="M${i*23+28} 144L${i*62-224} 430"/>`)}
  </g>
  ${laterais(fase,n,t)}
  ${serie(54,i=>`<circle cx="${Math.round(ru(i+14,n)*360)}" cy="${155+Math.round(ru(i,n)*275)}" r="${i%3===0?1.2:.65}" fill="${a.brilho}" opacity=".55"/>`)}`;
}
