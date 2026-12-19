// Alive · painel de desempenho: três números grandes e a curva sobre foto escura
import { src, poster } from './midia-esportes.js';

// curva suave que passa por todos os pontos (Catmull-Rom convertido em Bézier)
export function curva(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], e = pts[i + 2] || c;
    const f = n => n.toFixed(1);
    d += ` C${f(b[0] + (c[0] - a[0]) / 6)},${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)},${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])},${f(c[1])}`;
  }
  return d;
}

// numeros = [{ v, rot }]; pontos = [{ v, rot, txt }]; destaque = índice do ponto marcado
export function htmlPerformance({ titulo, numeros, pontos, destaque = -1, foto = 'corrida-capa' }) {
  const max = Math.max(...pontos.map(p => p.v), 0.001);
  const min = Math.min(...pontos.map(p => p.v), 0);
  const passo = 320 / pontos.length;
  const xy = pontos.map((p, i) => [passo * (i + 0.5), 92 - ((p.v - min) / (max - min || 1)) * 64]);
  return `<div class="perf">
    <video class="perf-foto" src="${src(foto)}" poster="${poster(foto)}" autoplay muted loop playsinline preload="none" aria-hidden="true"></video>
    <span class="perf-titulo">${titulo}</span>
    <div class="perf-numeros">${numeros.map(n => `<div><b>${n.v}</b><span>${n.rot}</span></div>`).join('')}</div>
    <svg class="perf-curva" viewBox="0 0 320 124" role="img" aria-label="${titulo}">
      ${pontos.length > 1 ? `<path d="${curva(xy)}"/>` : ''}
      ${xy.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === destaque ? 6 : 3.5}"${i === destaque ? ' class="alvo"' : ''}/>
        <text x="${x.toFixed(1)}" y="${(y - 10).toFixed(1)}" class="valor">${pontos[i].txt}</text>
        <text x="${x.toFixed(1)}" y="118">${pontos[i].rot}</text>`).join('')}
    </svg>
  </div>`;
}
