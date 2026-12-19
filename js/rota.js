// Alive · percurso: guarda os pontos do GPS e calcula o enquadramento do mapa (sem DOM)
// rota = lista de trechos; trecho = lista de [lat, lon]. Pausa ou perda de sinal abre um trecho novo.
import { haversine } from './calc.js';

export const PASSO_MIN = 8;     // m entre pontos guardados (cabe no armazenamento do celular)
export const LADO = 256;        // px de um quadro do mapa
export const ZOOM_MAX = 17;

const arred = n => Math.round(n * 1e5) / 1e5;   // ~1 m

export function addPonto(rota, lat, lon, quebrar = false) {
  const p = [arred(lat), arred(lon)];
  const trecho = rota[rota.length - 1];
  if (quebrar || !trecho) { rota.push([p]); return true; }
  const u = trecho[trecho.length - 1];
  if (haversine({ lat: u[0], lon: u[1] }, { lat: p[0], lon: p[1] }) < PASSO_MIN) return false;
  trecho.push(p);
  return true;
}

export const totalPontos = rota => (rota || []).reduce((n, t) => n + t.length, 0);

// coordenada -> pixel do mundo no zoom z (Web Mercator)
export function pixel([lat, lon], z) {
  const n = LADO * 2 ** z;
  const s = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}

// canto superior esquerdo e zoom para caber na caixa w×h; seguir = centraliza no último ponto
export function enquadrar(rota, w, h, { margem = 24, seguir = false } = {}) {
  const pontos = rota.flat();
  if (!pontos.length) return null;
  let z = ZOOM_MAX, xs, ys;
  for (; z > 2; z--) {
    const px = pontos.map(p => pixel(p, z));
    xs = px.map(p => p[0]); ys = px.map(p => p[1]);
    if (seguir || (Math.max(...xs) - Math.min(...xs) <= w - 2 * margem && Math.max(...ys) - Math.min(...ys) <= h - 2 * margem)) break;
  }
  const centro = seguir
    ? pixel(pontos[pontos.length - 1], z)
    : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return { z, x0: Math.round(centro[0] - w / 2), y0: Math.round(centro[1] - h / 2) };
}
