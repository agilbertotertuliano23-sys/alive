// Alive · sobrevoo: onde a câmera está em cada instante (só contas, testável no Node)
// Roteiro: cidade inteira girando → mergulho até a largada → atrás do corredor → sobe e mostra tudo de novo.
const R = 6371000, rad = g => (g * Math.PI) / 180;

export const metros = (a, b) => Math.hypot(rad(b[0] - a[0]), rad(b[1] - a[1]) * Math.cos(rad((a[0] + b[0]) / 2))) * R;

export function medir(pontos) {
  const acum = [0];
  for (let i = 1; i < pontos.length; i++) acum.push(acum[i - 1] + metros(pontos[i - 1], pontos[i]));
  return { pontos, acum, total: acum.at(-1) };
}

// ponto a d metros do começo; i = último vértice já percorrido
export function pontoEm(rota, d) {
  const { pontos, acum, total } = rota;
  const alvo = Math.max(0, Math.min(total, d));
  let lo = 1, hi = pontos.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (acum[m] < alvo) lo = m + 1; else hi = m; }
  const a = pontos[lo - 1], b = pontos[lo], vao = acum[lo] - acum[lo - 1];
  const f = vao ? (alvo - acum[lo - 1]) / vao : 0;
  return { lat: a[0] + (b[0] - a[0]) * f, lon: a[1] + (b[1] - a[1]) * f, i: lo - 1 };
}

// para onde o percurso vai, olhando alguns metros à frente (graus, 0 = norte)
export function rumoEm(rota, d) {
  const base = Math.max(0, Math.min(d, rota.total - 60));
  const aqui = pontoEm(rota, base);
  let x = 0, y = 0;
  for (const salto of [60, 150, 300]) {
    const p = pontoEm(rota, base + salto);
    const n = p.lat - aqui.lat, l = (p.lon - aqui.lon) * Math.cos(rad(aqui.lat));
    const c = Math.hypot(n, l) || 1;
    x += l / c; y += n / c;
  }
  return (Math.atan2(x, y) * 180) / Math.PI;
}

// vista que contém o percurso inteiro numa tela com `lado` pixels no menor lado
export function visaoGeral(rota, lado) {
  const lats = rota.pontos.map(p => p[0]), lons = rota.pontos.map(p => p[1]);
  const meio = v => (Math.min(...v) + Math.max(...v)) / 2;
  const centro = [meio(lats), meio(lons)];
  const raio = Math.max(...rota.pontos.map(p => metros(centro, p)), 150);
  const zoom = Math.log2((78271.5 * Math.cos(rad(centro[0])) * lado) / (raio * 2.1));
  return { lat: centro[0], lon: centro[1], zoom: Math.min(16, zoom) };
}

export function roteiro(rota) {
  const percurso = Math.max(18, Math.min(50, (rota.total / 1000) * 4.5));
  const cidade = 7, desce = 3.5, sobe = 4.5;
  return { cidade, desce, percurso, sobe, total: cidade + desce + percurso + sobe };
}

const suave = f => (f < 0.5 ? 4 * f * f * f : 1 - (-2 * f + 2) ** 3 / 2);
const giro = (de, ate, f) => de + ((((ate - de) % 360) + 540) % 360 - 180) * f;
const misturar = (a, b, f) => ({
  lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f,
  zoom: a.zoom + (b.zoom - a.zoom) * f, pitch: a.pitch + (b.pitch - a.pitch) * f,
  bearing: giro(a.bearing, b.bearing, f),
});

export function quadroEm(rota, t, lado) {
  const tempos = roteiro(rota);
  const geral = visaoGeral(rota, lado);
  const alto = bearing => ({ ...geral, pitch: 52, bearing });
  const atras = d => {
    const { lat, lon } = pontoEm(rota, d);
    return { lat, lon, zoom: 16.4, pitch: 64, bearing: rumoEm(rota, d) };
  };
  if (t < tempos.cidade) return { fase: 'cidade', d: 0, ...alto(-30 + (t / tempos.cidade) * 100) };
  let r = t - tempos.cidade;
  if (r < tempos.desce) return { fase: 'desce', d: 0, ...misturar(alto(70), atras(0), suave(r / tempos.desce)) };
  r -= tempos.desce;
  if (r < tempos.percurso) {
    const d = (r / tempos.percurso) * rota.total;
    return { fase: 'percurso', d, ...atras(d) };
  }
  r -= tempos.percurso;
  const f = Math.min(1, r / tempos.sobe);
  const fim = alto(rumoEm(rota, rota.total) + 40 + r * 4);   // no fim continua girando devagar
  return { fase: f < 1 ? 'sobe' : 'fim', d: rota.total, ...misturar(atras(rota.total), fim, suave(f)) };
}
