// Alive · sessão salva: "por onde você passou"
import { carregar } from './ao-vivo.js';
import * as I from './identificar.js';
import * as C from '../calc.js';

const data = iso => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

export function htmlOnde(mapa, item, historico) {
  const a = I.analisar(mapa.grafo, item.rota);
  if (a.fora > a.total * 0.8) return '<h2>Por onde você passou</h2><p class="nota">Este percurso está fora da área mapeada (Princesa Isabel e 15 km em volta).</p>';
  const rota = I.reconhecer(mapa.grafo, mapa.rotas, item.rota);
  const antes = I.repetidas(mapa.grafo, historico, item);
  const melhor = antes.reduce((m, h) => (!m || h.resumo.movimento < m.resumo.movimento ? h : m), null);
  return `<h2>Por onde você passou</h2>
    ${rota ? `<p class="rota-achada"><b>${rota.nome}</b> · ${rota.completa ? 'rota completa' : `${Math.round(rota.feito * 100)}% da rota`}</p>` : '<p class="rota-achada"><b>Percurso novo</b> · não bate com as rotas salvas</p>'}
    ${melhor ? `<p class="nota">Você já fez este percurso ${antes.length} vez${antes.length > 1 ? 'es' : ''}. Melhor tempo antes: ${C.fmtTempo(melhor.resumo.movimento)} em ${data(melhor.data)}; hoje ${C.fmtTempo(item.resumo.movimento)}.</p>` : ''}
    <ul class="ruas-lista">${a.ruas.slice(0, 12).map(r => `<li><span>${r.nome}</span><b>${C.fmtDist(Math.round(r.m / 10) * 10)}</b></li>`).join('')}</ul>`;
}

export async function mostrarOnde(el, item, historico) {
  if (!el || !item.rota) return;
  try {
    const mapa = await carregar();
    if (!el.isConnected) return;
    el.innerHTML = htmlOnde(mapa, item, historico);
    el.hidden = false;
  } catch { /* sem o mapa de ruas, o cartão fica escondido */ }
}
