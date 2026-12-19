// node qa/calc.test.mjs  — casos tirados dos estudos em ../README.md e ESTUDO.md
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';

let ok = 0;
const caso = (nome, fn) => { fn(); ok++; console.log('✓', nome); };
const perto = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

caso('formatação e leitura de tempo', () => {
  assert.equal(C.fmtTempo(1500), '25:00');
  assert.equal(C.fmtTempo(6330), '1:45:30');
  assert.equal(C.lerTempo('1:45:30'), 6330);
  assert.equal(C.lerTempo('25:00'), 1500);
  assert.ok(Number.isNaN(C.lerTempo('abc')));
});

caso('5 km: 25 min em movimento + 2 min parado → 5:00/km e 5:24/km', () => {
  const s = C.novaSessao();
  for (let i = 0; i < 1500; i++) C.avancar(s, 1, 5000 / 1500);
  C.pausar(s);
  for (let i = 0; i < 120; i++) C.avancar(s, 1, 0);
  C.retomar(s);
  const r = C.resumoSessao(s);
  assert.equal(C.fmtRitmo(r.ritmoMov), '5:00');
  assert.equal(C.fmtRitmo(r.ritmoDec), '5:24');
  assert.equal(r.parciais.length, 5);
  assert.equal(r.pausas, 1);
});

caso('marca de 1 km entre duas amostras é interpolada (4:55 em 990 m, 5:05 em 1010 m → 5:00)', () => {
  const s = C.novaSessao();
  C.avancar(s, 295, 990);
  const ev = C.avancar(s, 10, 20);
  assert.equal(ev[0].tipo, 'parcial');
  perto(ev[0].parcial.tempo, 300, 1e-9);
});

caso('um passo longo fecha várias parciais', () => {
  const s = C.novaSessao();
  const ev = C.avancar(s, 900, 3000);
  assert.equal(ev.filter(e => e.tipo === 'parcial').length, 3);
});

caso('duração positiva vence distância; zero cai para distância; nada → manual', () => {
  assert.deepEqual(C.terminoDaEtapa({ duracao_s: 120, distancia_m: 400 }), { tipo: 'tempo', valor: 120 });
  assert.deepEqual(C.terminoDaEtapa({ duracao_s: 0, distancia_m: 400 }), { tipo: 'distancia', valor: 400 });
  assert.equal(C.terminoDaEtapa({}).tipo, 'manual');
});

caso('treino expandido preserva ordem, repetições, aquecimento e desaquecimento', () => {
  const t = C.TREINOS.find(x => x.id === 'limiar');
  const plano = C.expandirTreino(t, 16);
  assert.equal(plano.length, 1 + 3 * 2 + 1);
  assert.equal(plano[2].rep, 1);
  const r = C.resumoTreino(plano);
  assert.ok(r.aquecimento && r.desaquecimento);
  assert.equal(r.tempo_s, 600 + 3 * 600 + 300);
});

caso('sessão troca de etapa quando a condição de término é cumprida', () => {
  const plano = C.expandirTreino(C.TREINOS.find(x => x.id === 'vo2'), 16);
  const s = C.novaSessao();
  let ev = [];
  for (let i = 0; i < 600; i++) ev = ev.concat(C.avancar(s, 1, 2.5, plano));
  const et = ev.filter(e => e.tipo === 'etapa');
  assert.equal(et.length, 1);
  assert.equal(et[0].feito.termino, 'tempo');
});

caso('plano de 10 km em 50 min: parciais somam o alvo; acumulado ≠ tempo do trecho', () => {
  for (const perfil of ['plano', 'ondulado', 'montanhoso']) {
    for (const estrategia of ['uniforme', 'negativa', 'esforco']) {
      const { parciais } = C.planejarParciais({ dist_m: 10000, tempoAlvo_s: 3000, perfil, estrategia });
      assert.equal(parciais.length, 10);
      perto(parciais.at(-1).acumulado, 3000, 1e-6);
    }
  }
  const u = C.planejarParciais({ dist_m: 10000, tempoAlvo_s: 3000, estrategia: 'uniforme' }).parciais;
  perto(u[3].tempo, 300, 1e-6);
  perto(u[3].acumulado, 1200, 1e-6);
});

caso('no montanhoso, o km com mais subida recebe mais tempo', () => {
  const { parciais } = C.planejarParciais({ dist_m: 10000, tempoAlvo_s: 3000, perfil: 'montanhoso' });
  const subida = parciais.reduce((a, b) => (b.inclinacao > a.inclinacao ? b : a));
  const descida = parciais.reduce((a, b) => (b.inclinacao < a.inclinacao ? b : a));
  assert.ok(subida.tempo > descida.tempo);
});

caso('meia maratona parte de 1 km fecha a última parcial em 97,5 m', () => {
  const { parciais } = C.planejarParciais({ dist_m: 21097.5, tempoAlvo_s: 6300, estrategia: 'uniforme' });
  assert.equal(parciais.length, 22);
  perto(parciais.at(-1).dist, 97.5, 1e-6);
});

caso('pacer: posição no meio do plano', () => {
  const { parciais } = C.planejarParciais({ dist_m: 5000, tempoAlvo_s: 1500, estrategia: 'uniforme' });
  perto(C.posicaoPacer(parciais, 750), 2500, 1e-6);
});

caso('calibrar corrida pelo 5 km de 25:00', () => {
  const r = C.calibrarCorrida({ tipo: 'prova', dist_m: 5000, tempo_s: 1500 });
  perto(r.vma, 12 / 0.95, 1e-9);
  const dez = r.previsoes.find(p => p.m === 10000);
  perto(dez.tempo_s, 1500 * 2 ** 1.06, 1e-6); // ~52:08
  assert.equal(r.zonas.length, 5);
});

caso('esteira que marca a mais: fator < 1 e painel pede mais velocidade', () => {
  const e = C.calibrarEsteira({ distEsteira_m: 5000, distReal_m: 4800, velMax: 18, inclMax: 12, inclBase: 1 });
  perto(e.fator, 0.96, 1e-9);
  const p = C.painelEsteira(12, 2, e);
  assert.equal(p.vel, 12.5);
  assert.equal(p.incl, 3);
  assert.ok(C.painelEsteira(20, 0, e).limitadaVel);
});

caso('ciclismo, natação e caminhada', () => {
  assert.equal(C.calibrarCiclismo({ pot20: 250, peso: 70 }).ftp, 237.5);
  const n = C.calibrarNatacao({ t400: 360, t200: 170 });
  perto(n.ritmo100, 95, 1e-9);
  const w = C.calibrarCaminhada({ passos: 1250, dist_m: 1000, tempo_s: 600 });
  perto(w.passada_m, 0.8, 1e-9);
  perto(w.cadencia, 125, 1e-9);
});

caso('pausa automática: 4 s parado pausa, voltar a andar retoma', () => {
  const s = C.novaSessao();
  let r = null;
  for (let i = 0; i < 4; i++) r = C.pausaAutomatica(s, 0.2, 1);
  assert.equal(r, 'pausou');
  assert.equal(C.pausaAutomatica(s, 6, 1), 'retomou');
  assert.equal(s.pausas[0].motivo, 'automatica');
});

caso('haversine: 1° de latitude ≈ 111,2 km', () => {
  perto(C.haversine({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }), 111195, 5);
});

console.log(`\n${ok} casos ok`);
