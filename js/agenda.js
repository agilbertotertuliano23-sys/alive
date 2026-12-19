// Datas civis locais. Avança pelo calendário mesmo em semanas com mudança de fuso.
import { inicioSemana } from './historico.js';
import { semanasDoContrato } from './carreiras.js';
import { fmtDist, fmtTempo } from './calc.js';
import { ATIVIDADES } from './ui.js';

const dois = v => String(v).padStart(2, '0');
export function chave(d) {
  const data = new Date(d);
  return `${data.getFullYear()}-${dois(data.getMonth()+1)}-${dois(data.getDate())}`;
}
export function somar(data, dias) {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}
export function mudarMes(data, delta) {
  const ano = data.getFullYear(), mes = data.getMonth() + delta;
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  return new Date(ano, mes, Math.min(ultimo, data.getDate()), 12);
}
export const curta = d => `${dois(d.getDate())}/${dois(d.getMonth()+1)}`;

export function agrupar(hist, semanal = false) {
  const grupos = new Map();
  for (const h of hist) {
    const k = chave(semanal ? inicioSemana(h.data) : h.data);
    if (!grupos.has(k)) grupos.set(k, { itens: [], dist: 0, mov: 0 });
    const g = grupos.get(k);
    g.itens.push(h);
    g.dist += h.resumo.dist;
    g.mov += h.resumo.movimento;
  }
  return grupos;
}

export function calendario(hist, contrato, dia, modalidade, hoje) {
  const ano = dia.getFullYear(), mes = dia.getMonth();
  const treinos = agrupar(hist.filter(h => !modalidade || (h.atividade || 'corrida') === modalidade));
  const plano = new Map();
  if (contrato && (!modalidade || modalidade === 'corrida')) {
    for (const sem of semanasDoContrato(contrato, hist)) {
      sem.sessoes.forEach((s, i) => {
        plano.set(chave(somar(sem.ini, s.dia)), { ...s, fase: sem.fase, semana: sem.n, indice: i });
      });
    }
  }
  const primeiro = inicioSemana(new Date(ano, mes, 1));
  const fim = new Date(ano, mes + 1, 0);
  const limite = chave(fim).slice(0,7) === chave(hoje).slice(0,7) ? hoje : fim;
  const base = somar(inicioSemana(limite), -25 * 7);
  function dias(inicio, n) {
    return Array.from({length:n}, (_, i) => {
      const data = somar(inicio, i), k = chave(data);
      return { data, k, treino: treinos.get(k), plano: plano.get(k) };
    });
  }
  const recuo = (new Date(ano, mes, 1).getDay() + 6) % 7;
  const mesDias = dias(primeiro, fim.getDate() + recuo > 35 ? 42 : 35);
  const mapa = dias(base, 26 * 7);
  return { mesDias, mapa, selecionado: mesDias.find(d => d.k === chave(dia)) };
}

export function linkTreino(h, comData = false) {
  const nome = ATIVIDADES.find(a => a.id === h.atividade)?.nome || 'Corrida';
  const quando = new Date(h.data);
  const tipo = h.exemplo ? ' · exemplo' : h.fonte === 'simulacao' ? ' · simulação' : '';
  return `<a class="resumo-treino" href="#volta/s/${encodeURIComponent(h.id)}">
    <span>${comData ? curta(quando) : dois(quando.getHours()) + ':' + dois(quando.getMinutes())} · ${nome}${tipo}</span>
    <b>${fmtDist(h.resumo.dist)} · ${fmtTempo(h.resumo.movimento)} ↗</b></a>`;
}
