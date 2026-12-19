// Alive · carreiras de corrida, contrato de atividade, periodização e sequência (sem DOM)
import { inicioSemana } from './historico.js';

const DIA = 86400000;
export const NOME_DIA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const DIAS_PADRAO = { 2: [1, 5], 3: [1, 3, 5], 4: [0, 2, 3, 5] };

// longo e leve em km: [primeira semana, pico]
export const CARREIRAS = [
  { id: 'comecar', nome: 'Primeiros passos', chamada: 'Sair do zero e correr 3 km', alvo: 3, semanas: 6, porSemana: 2, longo: [2, 3], leve: [1.5, 2.5] },
  { id: '5k', nome: '5 km', chamada: 'Completar os 5 km sem parar', alvo: 5, semanas: 8, porSemana: 3, longo: [4, 7], leve: [3, 4] },
  { id: '10k', nome: '10 km', chamada: 'Dobrar a distância com folga', alvo: 10, semanas: 10, porSemana: 3, longo: [7, 12], leve: [4, 6] },
  { id: 'meia', nome: 'Meia maratona', chamada: 'Chegar aos 21,1 km', alvo: 21.1, semanas: 14, porSemana: 3, longo: [10, 19], leve: [5, 8] },
];
export const carreira = id => CARREIRAS.find(c => c.id === id) || CARREIRAS[1];

export function fase(n, total) {
  if (n === total - 1) return 'Polimento';
  if (n >= total - 3) return 'Pico';
  return n < Math.ceil(total * 0.4) ? 'Base' : 'Construção';
}

const meio = km => Math.round(km * 2) / 2;

// Volume sobe até o pico; a cada 4ª semana alivia 20%; a última encurta e termina na prova.
export function planoSemana(c, n, porSemana = c.porSemana) {
  const ultima = n === c.semanas - 1;
  const t = Math.min(1, n / Math.max(1, c.semanas - 2));
  const fator = ultima ? 0.6 : (n % 4 === 3 ? 0.8 : 1);
  const km = ([de, ate]) => meio((de + (ate - de) * t) * fator);
  const leve = { tipo: 'leve', nome: 'Rodagem leve', como: 'Ritmo de conversa', km: km(c.leve) };
  const ritmo = { tipo: 'ritmo', nome: 'Intervalado', como: '1 min forte, 2 min leve', km: km(c.leve) };
  const regen = { tipo: 'leve', nome: 'Regenerativo', como: 'Bem devagar', km: meio(km(c.leve) * 0.8) };
  const longo = ultima
    ? { tipo: 'prova', nome: `Prova ${c.nome}`, como: 'O dia da meta', km: c.alvo }
    : { tipo: 'longo', nome: 'Longo', como: 'Sem pressa, até o fim', km: km(c.longo) };
  if (porSemana <= 2) return [leve, longo];
  if (porSemana === 3) return [leve, ritmo, longo];
  return [leve, ritmo, regen, longo];
}

const CORRE = new Set(['corrida', 'esteira', 'caminhada']);
export const contaNoContrato = h => !h.exemplo && h.fonte !== 'simulacao' && CORRE.has(h.atividade) && h.resumo.dist >= 500;

export function semanasDoContrato(contrato, historico) {
  const c = carreira(contrato.carreiraId);
  const seg0 = inicioSemana(new Date(contrato.assinadoEm)).getTime();
  const validas = historico.filter(h => contaNoContrato(h) && h.data >= contrato.assinadoEm)
    .sort((a, b) => a.data.localeCompare(b.data));
  return Array.from({ length: c.semanas }, (_, n) => {
    const ini = seg0 + n * 7 * DIA;
    const feitas = validas.filter(h => { const t = Date.parse(h.data); return t >= ini && t < ini + 7 * DIA; });
    const sessoes = planoSemana(c, n, contrato.porSemana)
      .map((s, i) => ({ ...s, dia: contrato.dias[i], feita: null }));
    // Prioriza o ponto escolhido no mapa. As demais atividades mantêm a ordem de registro.
    const livres = [];
    for (const h of feitas) {
      const p = h.pontoCarreira;
      const alvo = p?.contrato === contrato.assinadoEm && p.semana === n && Number.isInteger(p.indice)
        ? sessoes[p.indice] : null;
      if (alvo && !alvo.feita) alvo.feita = h;
      else livres.push(h);
    }
    for (const s of sessoes) if (!s.feita && livres.length) s.feita = livres.shift();
    return { n, ini, fase: fase(n, c.semanas), sessoes, feitas: feitas.length, cumprida: feitas.length >= sessoes.length };
  });
}

export function semanaAtual(contrato, agora = new Date()) {
  const seg0 = inicioSemana(new Date(contrato.assinadoEm)).getTime();
  return Math.max(0, Math.round((inicioSemana(agora).getTime() - seg0) / (7 * DIA)));
}

const doDia = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
const ativas = historico => historico.filter(h => h.resumo.dist >= 500);

// Semanas seguidas com a meta batida. A semana em curso só entra quando já bateu (não quebra antes da hora).
export function sequencia(historico, meta = 2, agora = new Date()) {
  const porSemana = new Map();
  for (const h of ativas(historico)) {
    const k = inicioSemana(new Date(h.data)).getTime();
    porSemana.set(k, (porSemana.get(k) || 0) + 1);
  }
  const cursor = inicioSemana(agora);
  const nesta = porSemana.get(cursor.getTime()) || 0;
  let semanas = nesta >= meta ? 1 : 0;
  for (;;) {
    cursor.setDate(cursor.getDate() - 7);
    if ((porSemana.get(cursor.getTime()) || 0) < meta) break;
    semanas++;
  }
  return { semanas, nesta, meta };
}

// Quadro de dias: colunas = semanas (antiga → atual), linhas = segunda a domingo.
export function quadro(historico, semanas = 18, agora = new Date()) {
  const km = new Map();
  for (const h of ativas(historico)) {
    const k = doDia(h.data);
    km.set(k, (km.get(k) || 0) + h.resumo.dist / 1000);
  }
  const base = inicioSemana(agora);
  base.setDate(base.getDate() - (semanas - 1) * 7);
  const hoje = doDia(agora);
  return Array.from({ length: semanas }, (_, s) => Array.from({ length: 7 }, (_, d) => {
    const data = new Date(base);
    data.setDate(base.getDate() + s * 7 + d);
    const total = km.get(data.getTime()) || 0;
    const nivel = !total ? 0 : total < 3 ? 1 : total < 6 ? 2 : total < 10 ? 3 : 4;
    return { data: data.getTime(), km: total, nivel, hoje: data.getTime() === hoje, futuro: data.getTime() > hoje };
  }));
}

// Os sete dias da semana em curso, para a curva de desempenho.
export function semanaEmKm(historico, agora = new Date()) {
  const dias = quadro(historico, 1, agora)[0];
  const ini = dias[0].data;
  const da = ativas(historico).filter(h => { const t = Date.parse(h.data); return t >= ini && t < ini + 7 * DIA; });
  return {
    dias: dias.map(d => d.km),
    hoje: Math.max(0, dias.findIndex(d => d.hoje)),
    km: da.reduce((t, h) => t + h.resumo.dist, 0) / 1000,
    tempo: da.reduce((t, h) => t + h.resumo.movimento, 0),
    sessoes: da.length,
  };
}
