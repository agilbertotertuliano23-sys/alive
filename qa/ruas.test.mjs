// Alive · identificação da corrida: grafo de ruas, caminho por dentro, rota conhecida e ao vivo
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criarGrafo } from '../js/ruas/grafo.js';
import * as I from '../js/ruas/identificar.js';
import * as aoVivo from '../js/ruas/ao-vivo.js';
import { htmlOnde } from '../js/ruas/painel.js';
import { CIDADE } from '../js/cidade.js';

const dados = JSON.parse(readFileSync(new URL('../assets/regiao/ruas.json', import.meta.url), 'utf-8'));
const grafo = criarGrafo(dados);
const rotas = [{ nome: 'Circuito da cidade', pontos: CIDADE.circuito }, ...dados.rotas];
const mapa = { grafo, rotas, lugares: dados.lugares };

// cada rota é reconhecida como ela mesma, completa
for (const r of rotas) assert.equal(I.reconhecer(grafo, rotas, [r.pontos])?.nome, r.nome, r.nome);
assert.ok(I.reconhecer(grafo, rotas, [CIDADE.circuito]).completa);
// metade do circuito é trecho; longe de tudo não é nada
const meio = I.reconhecer(grafo, rotas, [CIDADE.circuito.slice(0, 135)]);
assert.ok(meio && !meio.completa && meio.feito > 0.3 && meio.feito < 0.8, JSON.stringify(meio));
assert.equal(I.reconhecer(grafo, rotas, [CIDADE.circuito.map(([a, b]) => [a - 1, b])]), null);

// ruas percorridas: a soma bate com a extensão e quase nada fica fora
const a = I.analisar(grafo, [CIDADE.circuito]);
assert.ok(a.fora < a.total * 0.02, `fora ${a.fora.toFixed(0)} de ${a.total.toFixed(0)} m`);
assert.ok(a.ruas.some(r => /^(Rua|Avenida|Praça)/.test(r.nome)), 'ruas com nome');
const soma = a.ruas.reduce((t, r) => t + r.m, 0);
assert.ok(Math.abs(soma - a.total) < a.total * 0.12, `soma ${soma.toFixed(0)} x ${a.total.toFixed(0)}`);

// pontos espaçados (GPS que falhou): o app liga por dentro das ruas
const ralo = I.analisar(grafo, [CIDADE.circuito.filter((_, i) => i % 4 === 0)]);
assert.ok(ralo.fora < ralo.total * 0.05 && ralo.ruas.length > 5);

// sessão repetida é reconhecida
const sessao = (id, dia, movimento) => ({ id, data: `2026-12-${dia}`, rota: [CIDADE.circuito], resumo: { dist: 9000, movimento } });
assert.deepEqual(I.repetidas(grafo, [sessao('a', '10', 3000)], sessao('b', '15', 2900)).map(h => h.id), ['a']);
const html = htmlOnde(mapa, sessao('b', '15', 2900), [sessao('a', '10', 3000)]);
assert.ok(html.includes('Circuito da cidade') && html.includes('já fez este percurso 1 vez') && !/undefined|NaN/.test(html));

// ao vivo, ponto a ponto
globalThis.fetch = async () => ({ json: async () => dados });
aoVivo.zerar();
await aoVivo.carregar();
await new Promise(r => setTimeout(r, 0));
let frases = [];
for (const [lat, lon] of CIDADE.circuito.slice(0, 140)) {
  aoVivo.ponto(lat, lon);
  const f = aoVivo.anuncio();
  if (f) frases.push(f);
}
assert.ok(/Circuito da cidade \d+%/.test(aoVivo.texto()), aoVivo.texto());
assert.ok(frases.some(f => f.includes('Circuito da cidade')));
console.log(`  ${grafo.nos} nós, ${grafo.trechos} trechos · ${a.ruas.length} ruas no circuito · ${a.ruas.slice(0, 3).map(r => r.nome).join(', ')}`);
console.log(`  ao vivo: ${aoVivo.texto()}`);
console.log('ruas: ok');
