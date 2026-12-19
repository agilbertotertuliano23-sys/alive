// Alive · sobrevoo: o roteiro da câmera sobre o circuito da cidade
import assert from 'node:assert/strict';
import * as V from '../js/voo-camera.js';
import { velocidadeEm } from '../js/voo.js';
import { CIDADE } from '../js/cidade.js';

const rota = V.medir(CIDADE.circuito);
assert.ok(rota.total > 8000 && rota.total < 10000, `circuito de ${rota.total.toFixed(0)} m`);
assert.ok(CIDADE.lugares.every(l => V.metros([l.lat, l.lon], CIDADE.circuito[0]) < 2500), 'lugares dentro da cidade');

const T = V.roteiro(rota);
const fases = [];
let antes;
for (let t = 0; t <= T.total + 20; t += 1 / 30) {
  const q = V.quadroEm(rota, t, 390);
  for (const k of ['lat', 'lon', 'zoom', 'pitch', 'bearing', 'd']) assert.ok(Number.isFinite(q[k]), `${k} em ${t.toFixed(2)}`);
  if (fases.at(-1) !== q.fase) fases.push(q.fase);
  // sem saltos de posição ou de zoom entre um quadro e outro
  if (antes) {
    assert.ok(V.metros([antes.lat, antes.lon], [q.lat, q.lon]) < 60, `salto em ${t.toFixed(2)}`);
    assert.ok(Math.abs(q.zoom - antes.zoom) < 0.15 && Math.abs(q.pitch - antes.pitch) < 1.5, `zoom em ${t.toFixed(2)}`);
  }
  antes = q;
}
assert.deepEqual(fases, ['cidade', 'desce', 'percurso', 'sobe', 'fim']);
assert.ok(V.visaoGeral(rota, 390).zoom > 12.5 && V.visaoGeral(rota, 390).zoom < 14.5);
assert.equal(V.pontoEm(rota, rota.total + 500).lat, CIDADE.circuito.at(-1)[0]);
assert.ok(Math.abs(velocidadeEm([[0, 0, 0], [100, 100, 300], [200, 200, 600]], 300) - 10.8) < 0.01);
console.log('voo: ok');
