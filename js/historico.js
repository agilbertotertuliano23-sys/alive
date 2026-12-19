// Alive · histórico: monta o registro da sessão, melhores esforços, ranking, séries, progressão e panorama.
// Orientação dos estudos (../README.md):
//  - guardar a sessão antes de resumir: amostras, parciais, pausas e os dois relógios;
//  - melhores esforços e ranking usam o tempo DECORRIDO do trecho (paradas contam, como em prova);
//  - recorde é aceito automaticamente quando a sessão bate a melhor marca;
//  - meta, parcial planejada e parcial realizada ficam separadas;
//  - cada série guarda ordem, repetição, alvo e o motivo do término.
import * as C from './calc.js';
import { totalPontos } from './rota.js';

export const ESFORCOS = [
  { m: 400, nome: '400 m' },
  { m: 1000, nome: '1 km' },
  { m: 1609.344, nome: '1 milha' },
  { m: 5000, nome: '5 km' },
  { m: 10000, nome: '10 km' },
  { m: 21097.5, nome: 'Meia maratona' },
  { m: 42195, nome: 'Maratona' },
];
export const INTERVALO_AMOSTRA = 10; // s de relógio decorrido entre amostras guardadas
const DIA = 86400000;

// ---------- registro ----------
// amostra = [decorrido_s, movimento_s, distancia_m]
export function amostrar(lista, reg, forcar = false) {
  const ult = lista[lista.length - 1];
  if (forcar || !ult || reg.decorrido - ult[0] >= INTERVALO_AMOSTRA) {
    lista.push([Math.round(reg.decorrido * 10) / 10, Math.round(reg.movimento * 10) / 10, Math.round(reg.dist * 10) / 10]);
  }
}

export function montarItem({ reg, alvo, atividade, fonte, amostras, distPainel = 0, rota = null, data = new Date(), exemplo = false }) {
  const r = C.resumoSessao(reg);
  const item = {
    id: `${data.getTime().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    data: data.toISOString(),
    atividade, fonte, origem: alvo.tipo, nome: alvo.nome,
    treinoId: alvo.treinoId || null,
    resumo: {
      dist: r.dist, decorrido: r.decorrido, movimento: r.movimento, parado: r.parado,
      ritmoMov: r.ritmoMov, ritmoDec: r.ritmoDec, pausas: r.pausas,
    },
    parciais: r.parciais.map(p => ({ n: p.n, tempo: arred(p.tempo), tempoDec: arred(p.tempoDec), acumulado: arred(p.acumulado) })),
    planejadas: alvo.tipo === 'plano' ? alvo.parciais.map(p => ({ n: p.n, tempo: arred(p.tempo), acumulado: arred(p.acumulado), dist: p.dist })) : null,
    meta: alvo.tipo === 'plano' ? { dist: alvo.dist, tempo: alvo.parciais.at(-1)?.acumulado } : null,
    series: alvo.tipo === 'treino' ? montarSeries(reg, alvo.plano) : null,
    pausas: reg.pausas.map(p => ({ inicio: arred(p.inicio), dur: arred(p.dur), dist: arred(p.dist), motivo: p.motivo })),
    amostras,
    distPainel: arred(distPainel),
    exemplo,
  };
  if (alvo.pontoCarreira) item.pontoCarreira = alvo.pontoCarreira;
  if (reg.voltas?.length) item.voltas = reg.voltas.map(v => ({ ...v }));
  if (totalPontos(rota) > 1) item.rota = rota;
  item.esforcos = esforcosDaSessao(item);
  return item;
}
const arred = n => Math.round(n * 10) / 10;

function montarSeries(reg, plano) {
  const feitas = reg.etapasFeitas.map(f => serie(plano[f.i], f.tempo, f.dist, f.termino));
  // etapa em andamento quando a sessão foi encerrada
  if (reg.etapaIdx < plano.length) {
    const t = reg.movimento - reg.etapaIni.t, d = reg.dist - reg.etapaIni.d;
    if (t > 1) feitas.push(serie(plano[reg.etapaIdx], t, d, 'encerrada'));
  }
  return feitas;
}
function serie(e, tempo, dist, termino) {
  return {
    i: e.i, tipo: e.tipo, intensidade: e.intensidade, rep: e.rep, totalRep: e.totalRep,
    alvoRitmo: arred(e.ritmo_s), alvo: e.termino,
    tempo: arred(tempo), dist: arred(dist), termino,
    ritmo: dist > 0 ? arred(C.ritmo(dist, tempo)) : null,
  };
}

// ---------- melhores esforços ----------
// Menor tempo decorrido para cobrir D metros em qualquer trecho da sessão (fim interpolado entre amostras).
export function melhorEsforco(amostras, D) {
  const n = amostras?.length || 0;
  if (n < 2 || amostras[n - 1][2] - amostras[0][2] < D) return null;
  let melhor = null, j = 1;
  for (let i = 0; i < n - 1; i++) {
    const alvo = amostras[i][2] + D;
    if (j <= i) j = i + 1;
    while (j < n && amostras[j][2] < alvo) j++;
    if (j >= n) break;
    const a = amostras[j - 1], b = amostras[j];
    const fr = b[2] === a[2] ? 0 : (alvo - a[2]) / (b[2] - a[2]);
    const t = a[0] + fr * (b[0] - a[0]) - amostras[i][0];
    if (!melhor || t < melhor.tempo) melhor = { tempo: t, de: amostras[i][2] };
  }
  return melhor;
}
export function esforcosDaSessao(item) {
  const out = {};
  for (const e of ESFORCOS) {
    const r = melhorEsforco(item.amostras, e.m);
    if (r) out[e.m] = arred(r.tempo);
  }
  return out;
}

// ---------- ranking e recordes ----------
export function ranking(historico, m, n = 10) {
  return historico
    .filter(h => h.esforcos?.[m])
    .map(h => ({ id: h.id, data: h.data, nome: h.nome, tempo: h.esforcos[m], ritmo: C.ritmo(m, h.esforcos[m]) }))
    .sort((a, b) => a.tempo - b.tempo || a.data.localeCompare(b.data))
    .slice(0, n);
}
export function rankingDistancia(historico, n = 10) {
  return [...historico].sort((a, b) => b.resumo.dist - a.resumo.dist).slice(0, n);
}
// Posição que a marca teve no dia em que foi feita (só conta o que veio antes ou no mesmo dia).
export function posicaoNaEpoca(historico, item, m) {
  const t = item.esforcos?.[m];
  if (!t) return null;
  const antes = historico.filter(h => h.id !== item.id && h.data <= item.data && h.esforcos?.[m]);
  return 1 + antes.filter(h => h.esforcos[m] < t).length;
}
export function recordesDaSessao(historico, item, ate = 3) {
  return ESFORCOS
    .map(e => ({ ...e, tempo: item.esforcos?.[e.m], pos: posicaoNaEpoca(historico, item, e.m) }))
    .filter(e => e.pos && e.pos <= ate);
}
export function recordesAtuais(historico) {
  return ESFORCOS.map(e => ({ ...e, melhor: ranking(historico, e.m, 1)[0] || null })).filter(e => e.melhor);
}

// ---------- séries e progressão ----------
export const TRABALHO = new Set(['corrida', 'teste']);
export function resumoSeries(item) {
  // série interrompida pelo encerramento aparece na lista, mas fica fora da média
  const trab = (item.series || []).filter(s => TRABALHO.has(s.tipo) && s.dist > 0 && s.termino !== 'encerrada');
  if (!trab.length) return null;
  const t = trab.reduce((s, x) => s + x.tempo, 0), d = trab.reduce((s, x) => s + x.dist, 0);
  const alvo = trab.reduce((s, x) => s + x.alvoRitmo * x.dist, 0) / d;
  const ritmos = trab.map(x => x.ritmo);
  const melhor = trab.reduce((a, b) => (b.ritmo < a.ritmo ? b : a));
  const pior = trab.reduce((a, b) => (b.ritmo > a.ritmo ? b : a));
  // queda: média da 2ª metade menos a da 1ª (s/km; positivo = ficou mais lento)
  const meio = Math.floor(ritmos.length / 2);
  const media = arr => arr.reduce((s, x) => s + x, 0) / arr.length;
  const queda = ritmos.length >= 2 ? media(ritmos.slice(meio)) - media(ritmos.slice(0, meio || 1)) : 0;
  return { n: trab.length, ritmo: t / (d / 1000), alvo, melhor, pior, queda, dist: d, tempo: t };
}
export function progressaoTreino(historico, treinoId) {
  return historico
    .filter(h => h.treinoId === treinoId && h.series?.length)
    .map(h => ({ id: h.id, data: h.data, r: resumoSeries(h) }))
    .filter(x => x.r)
    .sort((a, b) => a.data.localeCompare(b.data));
}

// ---------- panorama ----------
export function inicioSemana(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // segunda-feira
  return x;
}
function soma(lista) {
  const dist = lista.reduce((s, h) => s + h.resumo.dist, 0);
  const mov = lista.reduce((s, h) => s + h.resumo.movimento, 0);
  return { n: lista.length, dist, mov, ritmo: dist > 0 ? C.ritmo(dist, mov) : NaN };
}
export function panorama(historico, agora = new Date(), semanas = 12) {
  const ini = inicioSemana(agora).getTime();
  const lista = [];
  for (let w = semanas - 1; w >= 0; w--) {
    const de = ini - w * 7 * DIA, ate = de + 7 * DIA;
    const da = historico.filter(h => { const t = Date.parse(h.data); return t >= de && t < ate; });
    lista.push({ ini: new Date(de), ...soma(da) });
  }
  const t30 = agora.getTime() - 30 * DIA, t60 = agora.getTime() - 60 * DIA;
  const ult30 = soma(historico.filter(h => Date.parse(h.data) >= t30));
  const ant30 = soma(historico.filter(h => { const t = Date.parse(h.data); return t >= t60 && t < t30; }));
  const porOrigem = {};
  for (const o of ['treino', 'plano', 'livre']) porOrigem[o] = soma(historico.filter(h => h.origem === o));
  const recentes = historico
    .filter(h => Date.parse(h.data) >= t30)
    .flatMap(h => recordesDaSessao(historico, h, 1).map(r => ({ ...r, id: h.id, data: h.data })));
  return {
    semanas: lista, estaSemana: lista.at(-1), semanaPassada: lista.at(-2),
    ult30, ant30, total: soma(historico), porOrigem,
    recordes: recordesAtuais(historico), recordesRecentes: recentes,
  };
}
