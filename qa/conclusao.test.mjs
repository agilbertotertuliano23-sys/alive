// Alive · conclusão: dados tirados da sessão e as cenas desenhando sem número inválido
import assert from 'node:assert/strict';
import { dadosConclusao, COLUNAS } from '../js/conclusao-dados.js';
import { CENAS } from '../js/conclusao-cenas.js';
import { esforcosDaSessao } from '../js/historico.js';

// 2 km: o primeiro a 6:00, o segundo a 5:00
const amostras = [[0, 0, 0], [180, 180, 500], [360, 360, 1000], [510, 510, 1500], [660, 660, 2000]];
const item = {
  id: 'a', data: new Date(2026, 11, 15, 7).toISOString(), atividade: 'corrida', fonte: 'gps', amostras,
  resumo: { dist: 2000, movimento: 660, ritmoMov: 330 },
  parciais: [{ n: 1, tempo: 360 }, { n: 2, tempo: 300 }], planejadas: null, meta: null,
  rota: [[[-23.58, -46.66], [-23.581, -46.659], [-23.582, -46.661]]],
};
item.esforcos = esforcosDaSessao(item);
const d = dadosConclusao(item, [item], { porSemana: 2, assinadoEm: item.data });
assert.equal(d.colunas.length, COLUNAS);
assert.ok(d.colunas.at(-1).real > d.colunas[0].real, 'o trecho rápido fica mais alto');
assert.ok(d.marcas.some(m => m.recorde) && d.marcas.some(m => m.rot === 'melhor km · 2'));
assert.equal(d.arco.rot, 'semana 1/2');
assert.ok(d.forma.real && d.forma.pontos.every(([x, y]) => Math.hypot(x, y) <= 1.0001));

const vazio = dadosConclusao({ ...item, amostras: [[0, 0, 0]], resumo: { dist: 0, movimento: 0, ritmoMov: 0 }, parciais: [], rota: undefined, esforcos: {} });
assert.equal(vazio.forma.real, false);

// canvas de mentira: qualquer chamada vale, mas nenhum número pode ser NaN ou infinito
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => a.forEach(n => typeof n === 'number' && assert.ok(Number.isFinite(n), String(k)))) });
for (const dados of [d, vazio]) for (const cena of CENAS) {
  for (const t of [0, 0.5, 1.5, 4, 60]) cena.desenhar(ctx, 360, 520, t, dados);
  assert.equal(cena.rodape(dados).length, 2);
}
console.log('conclusao: ok');
