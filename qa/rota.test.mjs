import assert from 'node:assert/strict';
import { addPonto, totalPontos, pixel, enquadrar, ZOOM_MAX } from '../js/rota.js';

const r = [];
addPonto(r, -8.05, -34.9);
assert.equal(addPonto(r, -8.05001, -34.9), false, 'ruído de 1 m não vira ponto');
assert.equal(addPonto(r, -8.0502, -34.9), true);
addPonto(r, -8.0504, -34.9, true);
assert.equal(r.length, 2, 'pausa abre trecho novo');
assert.equal(totalPontos(r), 3);

const [x, y] = pixel([0, 0], 1);
assert.equal(x, 256);
assert.ok(Math.abs(y - 256) < 1e-6);

const curto = enquadrar(r, 360, 320);
assert.equal(curto.z, ZOOM_MAX);
addPonto(r, -8.2, -34.9);
const longo = enquadrar(r, 360, 320);
assert.ok(longo.z < curto.z, 'percurso longo afasta o zoom');
for (const p of r.flat()) {
  const [px, py] = pixel(p, longo.z);
  assert.ok(px - longo.x0 >= 0 && px - longo.x0 <= 360 && py - longo.y0 >= 0 && py - longo.y0 <= 320);
}
assert.equal(enquadrar([], 360, 320), null);
console.log('rota: ok');
