import { paisagem } from './cenarios.js';

// Coordenadas compartilhadas pela estrada e pelos controles de cada sessão.
export function pontosDaSemana(sem) {
  const total = sem.sessoes.length;
  const y = { 2: [351, 192], 3: [366, 270, 167], 4: [379, 310, 234, 160] }[total];
  return y.map((v, i) => {
    const direita = (i + sem.n) % 2;
    const x = [100, 106, 109, 117][i];
    return { x: direita ? 360 - x : x, y: v };
  });
}

function trecho(a, b) {
  const meio = (a.y + b.y) / 2;
  return `M${a.x} ${a.y}C${a.x} ${meio} ${b.x} ${meio} ${b.x} ${b.y}`;
}

function faixa(d, cor, largura, extras = '') {
  return `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${largura}" stroke-linecap="round" ${extras}/>`;
}

function corredor(p, direita) {
  return `<g transform="translate(${p.x} ${p.y - 6}) scale(${direita ? -1 : 1} 1)">
    <g class="trilha-atleta" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cy="5" rx="15" ry="4" fill="#050f0b" opacity=".6"/>
      <path d="M-3-26l-8 15-14-5m14-10 2-13-13 6" stroke="#061914" stroke-width="8" fill="none"/>
      <path d="M-3-26l-8 15-14-5m14-10 2-13-13 6" stroke="#93afb3" stroke-width="5" fill="none"/>
      <path d="M-4-25l15 9-9 14" fill="none" stroke="#061914" stroke-width="9"/>
      <path d="M-4-25l15 9-9 14" fill="none" stroke="#f2ffff" stroke-width="5"/>
      <path d="M-9-24L0-43 10-42 3-26 10-20 5-15-7-20Z" fill="#e8faff" stroke="#0d2627" stroke-width="2"/>
      <path d="M-8-24l11-2 8 6-5 6-16-7Z" fill="#113435"/>
      <path d="M4-41l9 10 10-8" fill="none" stroke="#0d2627" stroke-width="8"/>
      <path d="M4-41l9 10 10-8" fill="none" stroke="#f8ffff" stroke-width="4"/>
      <circle cx="10" cy="-51" r="6.6" fill="#f1f9ff" stroke="#0d2627" stroke-width="2"/>
      <path d="M6-52h11M-6-29l11-7M2-2l6 2m-34-17-2 5" stroke="#c6f432" stroke-width="3.5"/>
    </g>
  </g>`;
}

export function estrada(sem, pontos, agora, atleta, prefixo) {
  const largada = { x:180, y:453 };
  const caminhos = pontos.map((p,i) => trecho(pontos[i-1] || largada,p));
  const d = caminhos.join('');
  const fim = pontos.at(-1);
  const prova = sem.sessoes.at(-1).tipo === 'prova';
  const arco = prova ? `<g transform="translate(${fim.x} ${fim.y})">
    <path d="M-34 2V-55H34V2" fill="none" stroke="#101620" stroke-width="9"/>
    <path d="M-34 2V-55H34V2" fill="none" stroke="#e6ff81" stroke-width="3"/>
    <path d="M-34-55h68" stroke="white" stroke-width="10"/>
    <path d="M-34-57.5h68M-29-52.5h63" stroke="#101620" stroke-width="5" stroke-dasharray="5 5"/>
  </g>` : '';
  return `<svg class="trilha-arte" viewBox="0 0 360 430" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    ${paisagem(sem.fase,sem.n,prefixo)}
    ${faixa(d,'#040b13',36,'opacity=".38" transform="translate(0 5)"')}
    ${faixa(d,'#859da3',32)}
    ${faixa(d,'#111b24',30)}
    ${faixa(d,'#253440',24)}
    ${faixa(d,'#aec1c9',2,'stroke-dasharray="4 7" opacity=".72"')}
    ${caminhos.map((linha,i) => {
      const feita = sem.sessoes[i].feita;
      if (!feita && i !== agora) return '';
      const cor = feita ? '#c6f432' : '#cafbff';
      return faixa(linha,cor,15,'opacity=".16"') + faixa(linha,cor,feita ? 5 : 3,
        feita ? `class="trilha-pintar" pathLength="1" style="animation-delay:${i*.2}s"` : 'class="trilha-fluxo" stroke-dasharray="3 9"');
    }).join('')}
    ${arco}
    ${pontos.map(({x,y},i) => `<g transform="translate(${x} ${y})">
      <ellipse cy="5" rx="24" ry="16" fill="#04080c"/>
      <ellipse rx="24" ry="16" fill="${sem.sessoes[i].feita ? '#c6f432' : i === agora ? '#d1feff' : '#17232e'}" stroke="${i === agora ? '#fff' : '#8eabb2'}" stroke-width="1.6"/>
      ${i === atleta ? '<ellipse class="trilha-onda" rx="29" ry="20" fill="none" stroke="#cefc46" stroke-width="2"/>' : ''}
    </g>`).join('')}
    ${atleta >= 0 ? corredor(pontos[atleta],pontos[atleta].x>180) : ''}
  </svg>`;
}
