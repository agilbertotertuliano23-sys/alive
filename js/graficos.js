// Alive · gráficos leves (barras em HTML/CSS, linha em SVG sem texto; rótulos ficam em HTML para não distorcer)

// itens: [{ rot, valor, txt, destaque?, alvo? (mesma unidade de valor), href? }]
export function barras(itens, { altura = 150, piso = 0 } = {}) {
  if (!itens.length) return '';
  const vals = itens.flatMap(i => [i.valor, i.alvo ?? i.valor]).filter(v => v > 0);
  const max = Math.max(...vals, 1e-9);
  const min = piso === 'auto' ? Math.min(...vals) * 0.9 : piso;
  const pct = v => Math.max(2, ((v - min) / (max - min || 1)) * 100);
  return `<div class="barras" style="--altura:${altura}px">${itens.map(i => {
    const corpo = `<span class="barra-v">${i.txt ?? ''}</span>
      <span class="barra-trilho">
        <i style="height:${i.valor > 0 ? pct(i.valor).toFixed(1) : 0}%"></i>
        ${i.alvo ? `<b class="barra-alvo" style="bottom:${pct(i.alvo).toFixed(1)}%"></b>` : ''}
      </span>
      <span class="barra-rot">${i.rot}</span>`;
    const cls = `barra-col${i.destaque ? ' ativo' : ''}${i.valor > 0 ? '' : ' vazia'}`;
    return i.href ? `<a class="${cls}" href="${i.href}">${corpo}</a>` : `<div class="${cls}">${corpo}</div>`;
  }).join('')}</div>`;
}

// pontos: [{ valor, rot, txt, destaque? }] — valor maior fica mais alto (use velocidade para ritmo)
export function linha(pontos, { alvo = null, altura = 140 } = {}) {
  if (pontos.length < 2) return '';
  const vals = pontos.map(p => p.valor).concat(alvo ? [alvo] : []);
  const max = Math.max(...vals), min = Math.min(...vals);
  const folga = (max - min) * 0.18 || 1;
  const y = v => 100 - ((v - (min - folga)) / (max - min + 2 * folga)) * 100;
  const x = i => (i / (pontos.length - 1)) * 100;
  const pts = pontos.map((p, i) => `${x(i).toFixed(2)},${y(p.valor).toFixed(2)}`).join(' ');
  return `<div class="linha-graf" style="--altura:${altura}px">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      ${alvo ? `<line class="lg-alvo" x1="0" x2="100" y1="${y(alvo).toFixed(2)}" y2="${y(alvo).toFixed(2)}"/>` : ''}
      <polygon class="lg-area" points="0,100 ${pts} 100,100"/>
      <polyline class="lg-linha" points="${pts}"/>
    </svg>
    ${pontos.map((p, i) => `<span class="lg-ponto${p.destaque ? ' ativo' : ''}" style="left:${x(i).toFixed(2)}%;top:${y(p.valor).toFixed(2)}%" title="${p.rot} · ${p.txt}">${p.destaque || i === pontos.length - 1 || i === 0 ? `<em>${p.txt}</em>` : ''}</span>`).join('')}
  </div>
  <div class="lg-eixo"><span>${pontos[0].rot}</span><span>${pontos.at(-1).rot}</span></div>`;
}
