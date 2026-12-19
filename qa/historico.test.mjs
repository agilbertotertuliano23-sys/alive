// node qa/historico.test.mjs — melhores esforços, ranking, recordes, séries, progressão, panorama e exemplo
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';
import * as H from '../js/historico.js';
import { gerarExemplo } from '../js/demo.js';

let ok = 0;
const caso = (nome, fn) => { fn(); ok++; console.log('✓', nome); };
const perto = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

caso('melhor esforço acha o trecho mais rápido e interpola o fim', () => {
  // 0–1000 m a 5:00/km, 1000–2000 m a 4:00/km, 2000–3000 m a 5:00/km (amostra a cada 100 m)
  const a = [[0, 0, 0]];
  let t = 0;
  for (let d = 100; d <= 3000; d += 100) { t += d > 1000 && d <= 2000 ? 24 : 30; a.push([t, t, d]); }
  perto(H.melhorEsforco(a, 1000).tempo, 240, 1e-9);
  perto(H.melhorEsforco(a, 3000).tempo, 840, 1e-9);
  assert.equal(H.melhorEsforco(a, 5000), null);
});

caso('esforço usa o tempo decorrido: uma parada no meio do trecho conta', () => {
  const a = [[0, 0, 0], [150, 150, 500], [210, 150, 500], [360, 300, 1000]]; // 60 s parado nos 500 m
  perto(H.melhorEsforco(a, 1000).tempo, 360, 1e-9);
});

caso('ranking ordena por tempo; posição na época só conta o passado', () => {
  const h = [
    { id: 'a', data: '2026-11-01T07:00:00Z', nome: 'A', esforcos: { 5000: 1500 } },
    { id: 'b', data: '2026-11-08T07:00:00Z', nome: 'B', esforcos: { 5000: 1480 } },
    { id: 'c', data: '2026-11-15T07:00:00Z', nome: 'C', esforcos: { 5000: 1490 } },
  ];
  assert.deepEqual(H.ranking(h, 5000).map(x => x.id), ['b', 'c', 'a']);
  assert.equal(H.posicaoNaEpoca(h, h[1], 5000), 1); // recorde quando foi feito
  assert.equal(H.posicaoNaEpoca(h, h[2], 5000), 2);
  assert.equal(H.posicaoNaEpoca(h, h[0], 5000), 1); // primeiro da história
});

caso('sessão gravada guarda séries com alvo, repetição e motivo do término', () => {
  const treino = C.TREINOS.find(t => t.id === 'vo2');
  const plano = C.expandirTreino(treino, 16);
  const reg = C.novaSessao(), amostras = [];
  H.amostrar(amostras, reg, true);
  while (reg.etapaIdx < 5) { C.avancar(reg, 5, 5 * (plano[reg.etapaIdx].vel / 3.6), plano); H.amostrar(amostras, reg); }
  C.avancar(reg, 30, 30 * 3, plano); // etapa em andamento ao encerrar
  const item = H.montarItem({ reg, alvo: { tipo: 'treino', nome: treino.nome, treinoId: 'vo2', plano }, atividade: 'corrida', fonte: 'gps', amostras });
  assert.equal(item.treinoId, 'vo2');
  assert.equal(item.series.length, 6);
  assert.equal(item.series[1].termino, 'distancia');
  assert.equal(item.series[2].termino, 'tempo');
  assert.equal(item.series[1].rep, 1);
  assert.equal(item.series.at(-1).termino, 'encerrada');
  const rs = H.resumoSeries(item);
  assert.equal(rs.n, 2);
  perto(rs.alvo, plano[1].ritmo_s, 0.1);
});

caso('exemplo de 12 semanas: sessões coerentes, recordes e progressão', () => {
  const agora = new Date('2026-11-26T22:00:00');
  const hist = gerarExemplo({ teste: { tipo: 'prova', dist_m: 5000, tempo_s: 1500 }, agora });
  assert.ok(hist.length >= 36 && hist.length <= 44, `n=${hist.length}`);
  assert.ok(hist.every(h => Date.parse(h.data) <= agora.getTime()));
  assert.ok(hist.every(h => h.resumo.decorrido >= h.resumo.movimento));
  assert.ok(hist.some(h => h.resumo.pausas > 0));
  const provas = hist.filter(h => h.nome === 'Prova 5 km');
  assert.equal(provas.length, 3);
  provas.forEach(p => perto(p.resumo.dist, 5000, 0.5));
  // o melhor 5 km do ranking é perto dos 25:00 calibrados (VMA cresce até a de hoje)
  const top = H.ranking(hist, 5000, 1)[0];
  assert.ok(top.tempo > 1380 && top.tempo < 1560, `5 km ${C.fmtTempo(top.tempo)}`);
  // o recorde de 5 km do ranking pertence a uma sessão e ela se reconhece como 1ª na época
  const dona = hist.find(h => h.id === top.id);
  assert.equal(H.posicaoNaEpoca(hist, dona, 5000), 1);
  const prog = H.progressaoTreino(hist, 'limiar');
  assert.ok(prog.length >= 3);
  assert.ok(prog.at(-1).r.ritmo < prog[0].r.ritmo, 'limiar ficou mais rápido ao longo das semanas');
  const p = H.panorama(hist, agora);
  assert.equal(p.semanas.length, 12);
  assert.ok(p.ult30.n > 8 && p.ult30.dist > 60000, `30 d: ${p.ult30.n} sessões, ${p.ult30.dist} m`);
  assert.ok(p.recordes.some(r => r.m === 21097.5) === hist.some(h => h.resumo.dist >= 21097.5));
  const tamanho = JSON.stringify(hist).length;
  assert.ok(tamanho < 1_200_000, `exemplo ocupa ${tamanho} bytes`);
  console.log(`  ${hist.length} sessões · ${Math.round(tamanho / 1024)} KB · melhor 5 km ${C.fmtTempo(top.tempo)} · limiar ${C.fmtRitmo(prog[0].r.ritmo)} → ${C.fmtRitmo(prog.at(-1).r.ritmo)}`);
});

console.log(`\n${ok} casos ok`);
