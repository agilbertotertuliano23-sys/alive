// Exportar a corrida: GPX com horário estimado pelas amostras, JSON completo e nome do arquivo.
import assert from 'node:assert/strict';
import { gpx, json, nomeArquivo, tempoNaDistancia } from '../js/exportar.js';

// 1 km em 300 s, percurso em linha reta para o leste (~1 km), com uma pausa de 20 s no meio
const lon = m => Math.round((-34.88 + m / 102000) * 1e5) / 1e5;
const item = {
  id: 'abc', data: '2026-12-19T13:00:00.000Z', atividade: 'corrida', nome: 'Treino <livre> & "teste"',
  resumo: { dist: 1000, decorrido: 320, movimento: 300 },
  amostras: [[0, 0, 0], [100, 100, 330], [120, 100, 330], [220, 200, 670], [320, 300, 1000]],
  rota: [[[-8.05, lon(0)], [-8.05, lon(500)]], [[-8.05, lon(500)], [-8.05, lon(1000)]]],
};

// tempo a partir da distância: durante a pausa a distância não anda
assert.equal(tempoNaDistancia(item.amostras, 0), 0);
assert.equal(Math.round(tempoNaDistancia(item.amostras, 330)), 100);
assert.equal(Math.round(tempoNaDistancia(item.amostras, 1000)), 320);
assert.equal(tempoNaDistancia([], 10), null);

const xml = gpx(item);
assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
assert.equal((xml.match(/<trkseg>/g) || []).length, 2, 'cada trecho vira um trkseg');
assert.equal((xml.match(/<trkpt /g) || []).length, 4);
assert.ok(xml.includes('Treino &lt;livre&gt; &amp; &quot;teste&quot;'), 'nome escapado');
assert.ok(xml.includes('<type>running</type>'));
const horas = [...xml.matchAll(/<trkpt[^>]*><time>([^<]+)<\/time>/g)].map(m => Date.parse(m[1]));
assert.equal(horas.length, 4);
assert.ok(horas.every((t, i) => i === 0 || t >= horas[i - 1]), 'horários crescem');
const inicio = Date.parse(item.data) - 320 * 1000;
assert.equal(horas[0], inicio, 'primeiro ponto no início');
assert.ok(Math.abs(horas.at(-1) - (inicio + 320000)) < 3000, 'último ponto no fim');
assert.equal(gpx({ ...item, rota: null }), null, 'sem percurso não há GPX');
assert.equal(gpx({ ...item, rota: [] }), null);

const j = JSON.parse(json(item));
assert.equal(j.app, 'Alive');
assert.equal(j.formato, 1);
assert.deepEqual(j.sessao.amostras, item.amostras);
assert.equal(j.sessao.rota.length, 2);

assert.match(nomeArquivo(item, 'gpx'), /^alive-2026-12-\d\d-\d{4}-corrida\.gpx$/);
assert.match(nomeArquivo(item, 'webm', '-filmagem-3'), /-corrida-filmagem-3\.webm$/);
console.log('guardado: ok');
