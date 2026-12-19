import * as C from './calc.js';
import { poster } from './midia-esportes.js';
import { resumo, nome, FONTES } from './preferencias.js';

// Silhueta do percurso ou sequência de intensidades, calculada com o mesmo plano da sessão.
export function perfil(e) {
  if (e.meta === 'plano') {
    const { relevo } = C.planejarParciais(e.plano);
    const max = Math.max(1, ...relevo.map(p => p.elev));
    const linha = relevo.map(p => `${300 * p.d / e.plano.dist_m},${36 - 32 * p.elev / max}`).join(' ');
    return `<svg class="pre-perfil" viewBox="0 0 300 38" preserveAspectRatio="none" role="img" aria-label="Perfil de relevo simulado">
      <polygon points="0,38 ${linha} 300,38" fill="currentColor" opacity=".12"/>
      <polyline points="${linha}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  }
  if (e.meta !== 'treino') return '';
  const treino = C.TREINOS.find(t => t.id === e.treinoId);
  const etapas = treino.etapas.flatMap(x => x.repetir ? Array(x.repetir).fill(x.etapas).flat() : [x]);
  return `<div class="pre-series" role="img" aria-label="Intensidade de cada etapa">${etapas.map(x =>
    `<i style="height:${Math.min(100, C.velIntensidade(10, x.intensidade) * 8)}%" class="fase-${x.tipo}"></i>`).join('')}</div>`;
}

export function previa(e) {
  const [titulo, detalhe] = resumo(e);
  return `<div class="pre-resumo">
    <img src="${poster(e.atividade + '-capa')}" alt="">
    <small>${nome(e.atividade)} · ${FONTES[e.fonte]}</small>
    <strong>${titulo}</strong><span>${detalhe}</span>${perfil(e)}
  </div>`;
}

// Uma linha por km, com largura proporcional à velocidade. O traço indica o ritmo planejado.
export function linhasKm(colunas) {
  const max = Math.max(...colunas.flatMap(c => [c.valor, c.alvo]).filter(Number.isFinite), 1);
  const largura = v => (100 * v / max).toFixed(2);
  return `<div class="km-linhas">${colunas.map(c => `<div class="km-linha${c.destaque ? ' melhor' : ''}">
    <span>${c.rot}</span><div><i style="width:${largura(c.valor)}%"></i>${c.alvo ? `<b style="left:${largura(c.alvo)}%"></b>` : ''}</div>
    <strong>${c.txt}</strong></div>`).join('')}</div>`;
}
