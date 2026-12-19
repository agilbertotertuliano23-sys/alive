// Alive · região: escala da maquete, altitude do terreno e medidas das rotas (sem tela, testável no Node)
export const UNIDADE = 100;    // metros por unidade da cena
export const EXAGERO = 2.5;    // relevo realçado, como numa maquete
const M_LAT = 111195;

export function criarRelevo(dados) {
  const { centro, raio, grade, relevo } = dados;
  const mLon = M_LAT * Math.cos((centro[0] * Math.PI) / 180);
  const min = Math.min(...relevo), max = Math.max(...relevo);
  const passo = (2 * raio) / (grade - 1);

  // altitude real em metros no ponto (x leste, z sul), em metros a partir do centro
  function metros(x, z) {
    const c = Math.max(0, Math.min(grade - 1.001, (x + raio) / passo));
    const l = Math.max(0, Math.min(grade - 1.001, (z + raio) / passo));
    const i = Math.floor(c), j = Math.floor(l), fx = c - i, fz = l - j;
    const v = (a, b) => relevo[b * grade + a];
    return (v(i, j) * (1 - fx) + v(i + 1, j) * fx) * (1 - fz) + (v(i, j + 1) * (1 - fx) + v(i + 1, j + 1) * fx) * fz;
  }
  return {
    min, max, raio, metros,
    // altura na cena para um ponto em metros
    y: (x, z) => ((metros(x, z) - min) / UNIDADE) * EXAGERO,
    xz: (lat, lon) => [(lon - centro[1]) * mLon, (centro[0] - lat) * M_LAT],
  };
}

// pontos [x, z] em metros, com no máximo `maximo` metros entre vizinhos, para assentar no terreno
export function adensar(pts, maximo) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / maximo));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

export const pares = plano => Array.from({ length: plano.length / 2 }, (_, i) => [plano[2 * i], plano[2 * i + 1]]);

// distância e subida acumulada (ignora ondulações menores que 6 m, que são ruído do relevo)
export function medirRota(relevo, pontos) {
  const pts = adensar(pontos.map(([la, lo]) => relevo.xz(la, lo)), 100);
  let dist = 0, subida = 0, base = relevo.metros(...pts[0]);
  for (let i = 1; i < pts.length; i++) {
    dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const h = relevo.metros(...pts[i]);
    if (h - base > 6) { subida += h - base; base = h; }
    else if (base - h > 6) base = h;
  }
  return { dist, subida };
}
