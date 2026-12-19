// Alive · conclusão: as três cenas em canvas. desenhar(ctx, largura, altura, segundos, dados)
const COR = { branco: '#f2f4f2', cinza: '#6d716d', apagado: '#2a2d2a', azul: '#1f8fe0', vermelho: '#d0151f' };
const MONO = "'IBM Plex Mono', monospace";
const entre = n => Math.max(0, Math.min(1, n));
const suave = n => 1 - (1 - entre(n)) ** 3;

function texto(ctx, t, x, y, tam, cor = COR.branco, lado = 'left') {
  ctx.font = `600 ${tam}px ${MONO}`;
  ctx.fillStyle = cor;
  ctx.textAlign = lado;
  ctx.fillText(t, x, y);
}

function cruz(ctx, x, y, r, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(x - r, y - 1.5, r * 2, 3);
  ctx.fillRect(x - 1.5, y - r, 3, r * 2);
}

// cantoneiras que fecham sobre o alvo
function mira(ctx, x, y, m, cor) {
  ctx.fillStyle = cor;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.fillRect(x + sx * m - (sx > 0 ? 7 : 0), y + sy * m, 7, 1.5);
    ctx.fillRect(x + sx * m, y + sy * m - (sy > 0 ? 7 : 0), 1.5, 7);
  }
}

// um alvo por marca da sessão, travado um de cada vez
const LUGARES = [[0.26, 0.14], [0.72, 0.27], [0.3, 0.42], [0.7, 0.57], [0.28, 0.72], [0.72, 0.86]];
function marcas(ctx, w, h, t, d) {
  for (let i = 0; i < 26; i++) {   // poeira de estrelas
    ctx.fillStyle = (i + Math.floor(t * 2)) % 9 ? COR.apagado : '#5a1216';
    ctx.fillRect(((i * 137.5) % 100) / 100 * w, ((i * 61.8) % 100) / 100 * h, 2.5, 2.5);
  }
  d.marcas.slice(0, LUGARES.length).forEach((m, i) => {
    const k = (t - 0.2 - i * 0.42) / 0.5;
    if (k <= 0) return;
    const x = LUGARES[i][0] * w, y = LUGARES[i][1] * h - 10;
    const cor = m.recorde ? COR.vermelho : COR.azul;
    cruz(ctx, x, y, 7, COR.vermelho);
    mira(ctx, x, y, 14 + (1 - suave(k)) * 34, cor);
    if (k >= 1) {
      ctx.fillStyle = cor;
      ctx.fillRect(x - 16, y + 20, 32, 2);
      texto(ctx, m.v, x, y + 38, 14, COR.branco, 'center');
      texto(ctx, m.rot.toUpperCase(), x, y + 50, 8, COR.cinza, 'center');
    }
  });
}

// equalizador de pontos: a velocidade em cada trecho; os traços soltos são a referência
function ritmo(ctx, w, h, t, d) {
  const n = d.colunas.length, linhas = 24;
  const lw = w / n, lh = Math.min(lw * 0.75, (h * 0.8) / linhas), base = h * 0.82;
  d.colunas.forEach((c, i) => {
    const sobe = suave((t - 0.15 - i * 0.035) / 0.7);
    const onda = (1 - entre((t - 1.4) / 1.6)) * 0.28 * Math.sin(t * 7 + i * 0.6);
    const topo = Math.round(entre(c.real * sobe + onda * sobe) * linhas);
    for (let j = 0; j < topo; j++) {
      ctx.fillStyle = j >= linhas * 0.72 ? COR.vermelho : j >= linhas * 0.46 ? COR.azul : COR.cinza;
      ctx.fillRect(i * lw + 1, base - (j + 1) * lh, lw - 2, lh - 2);
    }
    // os traços ondulam na entrada e assentam na altura de referência: barra acima deles = mais rápido
    const ref = c.ref + 0.22 * Math.sin(t * 2.4 + i * 0.45) * (1 - entre((t - 1.6) / 1.4));
    ctx.fillStyle = COR.branco;
    ctx.fillRect(i * lw + 2, base - ref * linhas * lh, lw - 4, 2);
  });
  texto(ctx, 'INÍCIO', 0, base + 18, 8, COR.cinza);
  texto(ctx, 'FIM', w, base + 18, 8, COR.cinza, 'right');
}

// anéis em órbita: o percurso (azul) e o quanto da meta foi cumprido (vermelho)
function orbita(ctx, w, h, t, d) {
  const R = Math.min(w, h) * 0.38, cx = w / 2, cy = h / 2;
  const giro = t * 0.9, tombo = 0.95 + 0.25 * Math.sin(t * 0.7);
  const por = (x, y, z) => {
    const x1 = x * Math.cos(giro) - z * Math.sin(giro), z1 = x * Math.sin(giro) + z * Math.cos(giro);
    const y1 = y * Math.cos(tombo) - z1 * Math.sin(tombo), z2 = y * Math.sin(tombo) + z1 * Math.cos(tombo);
    const f = 3.2 / (3.2 - z2);
    return [cx + x1 * R * f, cy + y1 * R * f, f];
  };
  const ponto = (p, cor, tam) => { ctx.fillStyle = cor; ctx.fillRect(p[0] - (tam * p[2]) / 2, p[1] - (tam * p[2]) / 2, tam * p[2], tam * p[2]); };
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    ponto(por(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12), COR.apagado, 2);
    ponto(por(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0), COR.apagado, 2);
  }
  const traco = suave((t - 0.2) / 2);
  const rota = d.forma.pontos;
  const ate = Math.ceil(traco * rota.length);
  for (let i = 0; i < ate; i++) {
    const [x, y] = rota[i];
    ponto(por(x, 0, y), i % 9 === 0 || i === ate - 1 ? COR.branco : COR.azul, i === ate - 1 ? 7 : 4);
  }
  const passos = Math.round(46 * d.arco.fracao * suave((t - 0.8) / 1.8));
  for (let i = 0; i <= passos; i++) {
    const a = (i / 46) * 2 * Math.PI - Math.PI / 2;
    ponto(por(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0), i % 8 === 0 ? COR.branco : COR.vermelho, 4.5);
  }
  cruz(ctx, cx, cy, 6, COR.vermelho);
  ponto([cx, cy, 1], COR.branco, 3);
}

export const CENAS = [
  { titulo: '+MARCAS+TRAVADAS', desenhar: marcas, rodape: d => [`${d.marcas.length} marcas na sessão`, `${d.marcas.filter(m => m.recorde).length} entre os seus melhores`] },
  { titulo: '+RITMO+AVALIADO', desenhar: ritmo, rodape: d => ['barras: sua velocidade', `traços: ${d.temPlano ? 'seu plano' : 'ritmo médio'}`] },
  { titulo: '+PERCURSO+REGISTRADO', desenhar: orbita, rodape: d => [`azul: ${d.forma.real ? 'seu percurso' : 'sessão sem GPS'}`, `vermelho: ${d.arco.rot}`] },
];
