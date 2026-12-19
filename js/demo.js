// Alive · 12 semanas de exemplo, geradas pelo mesmo motor da gravação (marcadas com exemplo: true)
import * as C from './calc.js';
import * as V from './voo-camera.js';
import { CIDADE } from './cidade.js';
import { montarItem, amostrar, inicioSemana } from './historico.js';

const DIA = 86400000;
const NEUTRA = { fator: 1, velMax: 30, inclMax: 40, inclBase: 0 };

// percurso do exemplo: trecho do circuito pelas ruas de Princesa Isabel, do tamanho da sessão
function voltas(dist, fase) {
  const c = V.medir(CIDADE.circuito);
  const n = Math.max(2, Math.round(dist / 40));
  return [Array.from({ length: n + 1 }, (_, i) => {
    const p = V.pontoEm(c, (fase * 700 + (i * dist) / n) % c.total);
    return [+p.lat.toFixed(5), +p.lon.toFixed(5)];
  })];
}

function rng(semente) {
  let s = semente >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Roda a sessão em passos de 5 s. velDe(reg) devolve a velocidade real do momento.
function simular(alvo, velDe, pausa) {
  const reg = C.novaSessao();
  const amostras = [];
  amostrar(amostras, reg, true);
  const dt = 5;
  let pausou = false;
  for (let guarda = 0; guarda < 40000; guarda++) {
    if (alvo.tipo === 'treino' ? reg.etapaIdx >= alvo.plano.length : reg.dist >= alvo.dist - 0.01) break;
    if (pausa && !pausou && reg.dist >= pausa.em) {
      C.pausar(reg, pausa.motivo);
      for (let k = 0; k < pausa.dur / dt; k++) { C.avancar(reg, dt, 0); amostrar(amostras, reg); }
      C.retomar(reg);
      pausou = true;
    }
    const v = velDe(reg) / 3.6;
    let passo = dt, dd = v * dt;
    if (alvo.tipo !== 'treino' && reg.dist + dd > alvo.dist) { dd = alvo.dist - reg.dist; passo = dd / v; }
    C.avancar(reg, passo, dd, alvo.tipo === 'treino' ? alvo.plano : null);
    amostrar(amostras, reg);
  }
  amostrar(amostras, reg, true);
  return { reg, amostras };
}

export function gerarExemplo({ teste, agora = new Date() }) {
  const r = rng(20261126);
  const ruido = (amp) => (r() - 0.5) * 2 * amp;
  const vmaHoje = C.calibrarCorrida(teste).vma;
  const seg0 = inicioSemana(agora).getTime();
  const rodizio = ['limiar', 'vo2', 'tiros', 'subidas'];
  const itens = [];

  for (let w = 11; w >= 0; w--) {
    const evolucao = (11 - w) / 11;
    const vma = vmaHoje * (0.94 + 0.06 * evolucao);
    const base = seg0 - w * 7 * DIA;
    const agenda = [
      { dia: 1, h: 6.5, tipo: 'treino', id: rodizio[w % 4] },
      { dia: 3, h: 18.75, tipo: 'livre', km: 5 + Math.round(r() * 30) / 10 },
      { dia: 5, h: 7, tipo: w % 4 === 2 ? 'prova' : 'longo', km: 10 + ((11 - w) % 4) * 2 },
    ];
    if (w % 2 === 0) agenda.push({ dia: 6, h: 8.25, tipo: 'livre', km: 4 + Math.round(r() * 20) / 10 });

    for (const s of agenda) {
      const data = new Date(base + s.dia * DIA + s.h * 3600000);
      if (data > agora) continue;
      let alvo, velDe, pausa = null, atividade = 'corrida', fonte = 'gps';

      if (s.tipo === 'treino') {
        const treino = C.TREINOS.find(t => t.id === s.id);
        if (s.id === 'subidas') { atividade = 'esteira'; fonte = 'esteira'; }
        alvo = { tipo: 'treino', nome: treino.nome, treinoId: treino.id, plano: C.expandirTreino(treino, vma, NEUTRA) };
        const desvio = {};
        velDe = reg => {
          const e = alvo.plano[Math.min(reg.etapaIdx, alvo.plano.length - 1)];
          if (desvio[e.i] == null) {
            const trabalho = e.tipo === 'corrida' || e.tipo === 'teste';
            // primeira série um pouco forte, depois cansaço leve; tudo com variação
            desvio[e.i] = trabalho ? (e.rep === 1 ? 0.012 : 0) - 0.005 * (e.rep - 1) * (1 - evolucao * 0.6) + ruido(0.012) : ruido(0.03);
          }
          return e.vel * (1 + desvio[e.i] + ruido(0.01));
        };
      } else if (s.tipo === 'livre') {
        alvo = { tipo: 'livre', nome: s.dia === 6 ? 'Regenerativo' : 'Rodagem', dist: s.km * 1000 };
        const vel = vma * (s.dia === 6 ? 0.68 : 0.75);
        const porKm = {};
        velDe = reg => {
          const k = Math.floor(reg.dist / 1000);
          if (porKm[k] == null) porKm[k] = ruido(0.025);
          return vel * (1 + porKm[k] + ruido(0.01));
        };
        if (r() < 0.55) pausa = { em: 800 + r() * (s.km * 1000 - 1600), dur: 20 + Math.round(r() * 14) * 5, motivo: 'automatica' };
      } else {
        const prova = s.tipo === 'prova';
        const dist = prova ? 5000 : s.km * 1000;
        const t5k = 5000 / ((vma * 0.95) / 3.6);
        const tempoAlvo = prova ? t5k * 0.995 : dist / ((vma * 0.74) / 3.6);
        const { parciais } = C.planejarParciais({ dist_m: dist, tempoAlvo_s: tempoAlvo, perfil: prova ? 'plano' : 'ondulado', estrategia: prova ? 'uniforme' : 'esforco', semente: 3 + w });
        alvo = { tipo: 'plano', nome: prova ? 'Prova 5 km' : `Longão ${s.km} km`, dist, parciais };
        const porKm = {};
        velDe = reg => {
          const i = Math.min(Math.floor(reg.dist / 1000), parciais.length - 1);
          if (porKm[i] == null) porKm[i] = (prova ? 0.004 : 0) + ruido(prova ? 0.012 : 0.02) - (prova && i === parciais.length - 1 ? -0.02 : 0);
          return parciais[i].vel * (1 + porKm[i] + ruido(0.008));
        };
        if (!prova && r() < 0.4) pausa = { em: dist * (0.3 + r() * 0.4), dur: 45 + Math.round(r() * 10) * 6, motivo: 'manual' };
      }

      const { reg, amostras } = simular(alvo, velDe, pausa);
      itens.push(montarItem({ reg, alvo, atividade, fonte, amostras, distPainel: fonte === 'esteira' ? reg.dist : 0, data, exemplo: true,
        rota: fonte === 'gps' ? voltas(reg.dist, itens.length % 6) : null }));
    }
  }
  return itens.sort((a, b) => b.data.localeCompare(a.data));
}
