// Alive · maquete da região: dados, relevo, malhas e rotas
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criarRelevo, medirRota } from '../js/regiao/relevo.js';
import * as G from '../js/regiao/malhas.js';
import { CIDADE } from '../js/cidade.js';

const dados = JSON.parse(readFileSync(new URL('../assets/regiao/regiao.json', import.meta.url), 'utf-8'));
const relevo = criarRelevo(dados);
assert.equal(dados.relevo.length, dados.grade ** 2);
assert.ok(relevo.min > 200 && relevo.max < 1600, `altitudes de ${relevo.min} a ${relevo.max} m`);

const flores = dados.lugares.find(l => l[0] === 'Flores');
assert.ok(flores && Math.hypot(flores[2], flores[3]) < dados.raio, 'Flores dentro do raio');

const t = G.terreno(relevo);
assert.ok(t.pos.every(Number.isFinite) && t.cor.every(Number.isFinite));
assert.ok(t.idx.every(i => i < t.pos.length / 3));
for (let i = 0; i < t.pos.length; i += 3) assert.ok(Math.hypot(t.pos[i], t.pos[i + 2]) <= dados.raio / 100 + 0.01, 'terreno dentro do disco');

const vias = G.estradas(relevo, dados);
assert.ok(vias.pos.length > 0 && vias.pos.length === vias.lado.length && vias.pos.length === vias.cor.length);
assert.ok(vias.pos.every(Number.isFinite) && vias.lado.every(Number.isFinite));

const casas = G.casas(relevo, dados);
assert.equal(casas.filter(c => c.real).length, dados.casas.length);
assert.ok(casas.length > 1000 && casas.length < 30000, `${casas.length} casas`);
assert.ok(G.arvores(relevo, dados).every(a => Number.isFinite(a.x + a.z + a.alt)));

for (const r of [...dados.rotas, { nome: 'Circuito da cidade', pontos: CIDADE.circuito }]) {
  const m = medirRota(relevo, r.pontos);
  assert.ok(m.dist > 2000 && m.dist < 25000 && m.subida >= 0, r.nome);
  console.log(`  ${r.nome}: ${(m.dist / 1000).toFixed(1)} km, +${m.subida.toFixed(0)} m`);
}
console.log(`regiao: ok · ${vias.pos.length / 9} triângulos de via, ${casas.length} casas, relevo ${relevo.min}–${relevo.max} m`);
