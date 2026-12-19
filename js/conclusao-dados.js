// Alive · conclusão: tira da sessão gravada o que as três cenas desenham (sem tela, testável no Node)
import * as C from './calc.js';
import * as H from './historico.js';
import * as K from './carreiras.js';

export const COLUNAS = 28;

// tempo em movimento ao passar pela distância d (interpolado entre amostras)
function tempoEm(amostras, d) {
  for (let i = 1; i < amostras.length; i++) {
    const a = amostras[i - 1], b = amostras[i];
    if (b[2] >= d) return b[2] === a[2] ? b[1] : a[1] + ((d - a[2]) / (b[2] - a[2])) * (b[1] - a[1]);
  }
  return amostras.at(-1)?.[1] || 0;
}

// altura de 0 a 1 por trecho: 0,55 é o ritmo médio; 15% mais rápido chega ao topo
const altura = razao => Math.max(0.12, Math.min(1, 0.55 + (razao - 1) * 3));

function colunas(item) {
  const { dist, movimento } = item.resumo;
  const media = movimento > 0 ? dist / movimento : 0;
  const passo = dist / COLUNAS;
  return Array.from({ length: COLUNAS }, (_, i) => {
    const dt = tempoEm(item.amostras, (i + 1) * passo) - tempoEm(item.amostras, i * passo);
    const real = dt > 0 && media > 0 ? altura(passo / dt / media) : 0.12;
    const p = item.planejadas?.find(x => (x.n - 1) * 1000 + x.dist >= (i + 0.5) * passo) || item.planejadas?.at(-1);
    return { real, ref: p && media > 0 ? altura(p.dist / p.tempo / media) : 0.55 };
  });
}

function marcas(item, historico) {
  const r = item.resumo;
  const lista = [
    { rot: 'distância', v: C.fmtDist(r.dist) },
    { rot: 'tempo', v: C.fmtTempo(r.movimento) },
    { rot: 'ritmo médio', v: `${C.fmtRitmo(r.ritmoMov)}/km` },
  ];
  if (item.parciais.length) {
    const m = item.parciais.reduce((a, b) => (b.tempo < a.tempo ? b : a));
    lista.push({ rot: `melhor km · ${m.n}`, v: C.fmtTempo(m.tempo) });
  }
  for (const e of H.recordesDaSessao(historico, item).slice(-2)) {
    lista.push({ rot: `${e.pos}º melhor ${e.nome}`, v: C.fmtTempo(e.tempo), recorde: true });
  }
  return lista;
}

// anel vermelho: a semana do contrato; sem contrato, o plano da prova; sem nada, volta completa
function arco(item, historico, contrato) {
  if (contrato) {
    const nesta = K.sequencia(historico, contrato.porSemana, new Date(item.data)).nesta;
    return { fracao: Math.min(1, nesta / contrato.porSemana), rot: `semana ${nesta}/${contrato.porSemana}` };
  }
  if (item.meta?.dist) return { fracao: Math.min(1, item.resumo.dist / item.meta.dist), rot: `plano ${Math.round((item.resumo.dist / item.meta.dist) * 100)}%` };
  return { fracao: 1, rot: 'sessão completa' };
}

// percurso centrado, com o ponto mais distante a 1 do centro; sem GPS, um círculo
function forma(rota) {
  const pts = (rota || []).flat();
  if (pts.length < 2) return { real: false, pontos: Array.from({ length: 48 }, (_, i) => [Math.cos((i / 47) * 2 * Math.PI), Math.sin((i / 47) * 2 * Math.PI)]) };
  const lat = pts.reduce((t, p) => t + p[0], 0) / pts.length;
  const xy = pts.map(([la, lo]) => [lo * Math.cos((lat * Math.PI) / 180), la]);
  const meio = i => (Math.min(...xy.map(p => p[i])) + Math.max(...xy.map(p => p[i]))) / 2;
  const cx = meio(0), cy = meio(1);
  const raio = Math.max(...xy.map(([x, y]) => Math.hypot(x - cx, y - cy)), 1e-9);
  const salto = Math.max(1, Math.ceil(xy.length / 90));
  return { real: true, pontos: xy.filter((_, i) => i % salto === 0 || i === xy.length - 1).map(([x, y]) => [(x - cx) / raio, (cy - y) / raio]) };
}

export function dadosConclusao(item, historico = [], contrato = null) {
  const r = item.resumo;
  return {
    marcas: marcas(item, historico),
    colunas: colunas(item),
    temPlano: !!item.planejadas,
    forma: forma(item.rota),
    arco: arco(item, historico, contrato),
    numeros: [
      { v: C.fmtNum(r.dist / 1000, 2), rot: 'km' },
      { v: C.fmtTempo(r.movimento), rot: 'em movimento' },
      { v: C.fmtRitmo(r.ritmoMov), rot: 'por km' },
    ],
  };
}
