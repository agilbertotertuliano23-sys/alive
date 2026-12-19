// Alive · aba Volta: histórico no modelo dos apps de corrida
//   #volta            panorama | sessões | ranking
//   #volta/s/<id>     sessão aberta: séries, progressão, parciais, esforços, pausas
//   #volta/gravar     gravação (tela-sessao.js)
import { linhasKm } from './previa.js';
import { htmlEstatisticas, ligarEstatisticas, pararEstatisticas } from './estatisticas.js';
import { desenharMapa } from './mapa.js';
import { reproduzir } from './replay.js';
import { abrirConclusao } from './conclusao.js';
import { abrirVoo } from './voo.js';
import { mostrarOnde } from './ruas/painel.js';
import { htmlPerformance } from './performance.js';
import * as C from './calc.js';
import { cronometro, tabelaVoltas } from './cronometro.js';
import * as H from './historico.js';
import { estado, salvar } from './estado.js';
import * as gravador from './tela-sessao.js';
import { htmlGuardado, ligarGuardado } from './guardado.js';
import { apagarDaSessao } from './armazem.js';
import { gerarExemplo } from './demo.js';
import { barras, linha } from './graficos.js';
import { NOME_INTENSIDADE, NOME_TIPO, $, lerNum, seg, chips } from './ui.js';

const VISTAS = [{ id: 'panorama', nome: 'Estatísticas' }, { id: 'sessoes', nome: 'Sessões' }, { id: 'ranking', nome: 'Ranking' }];
const NOME_ORIGEM = { treino: 'Treino', plano: 'Prova', livre: 'Livre' };
const NOME_FONTE = { gps: 'GPS', esteira: 'esteira', simulacao: 'simulação' };
const NOME_ATIV = { corrida: 'Corrida', esteira: 'Esteira', caminhada: 'Caminhada', ciclismo: 'Ciclismo', natacao: 'Natação' };
const NOME_TERMINO = { tempo: 'tempo', distancia: 'distância', manual: 'comando manual', encerrada: 'sessão encerrada' };

let raiz;
let vista = 'panorama';
let rankDist = 5000;
let excluirArmado = null;

export function montar(el) {
  raiz = el;
  gravador.montar(el);
  el.addEventListener('click', ev => {
    if (ev.target.closest('[data-ir-rank]')) { ev.preventDefault?.(); vista = 'ranking'; irPara('#volta'); return; }
    const v = ev.target.closest('[data-grupo="vista"] [data-valor]');
    if (v) { vista = v.dataset.valor; irPara('#volta'); return; }
    const r = ev.target.closest('[data-grupo="rank"] [data-valor]');
    if (r) { rankDist = r.dataset.valor === 'dist' ? 'dist' : Number(r.dataset.valor); render(); return; }
    const a = ev.target.closest('[data-acao]');
    if (!a) return;
    const acao = a.dataset.acao;
    if (acao === 'exemplo') carregarExemplo();
    else if (acao === 'tirar-exemplo') { estado.historico = estado.historico.filter(h => !h.exemplo); salvar(); render(); }
    else if (acao === 'usar-teste') usarComoTeste(a.dataset.id);
    else if (acao === 'cal-esteira-h') calibrarEsteira(a.dataset.id);
    else if (acao === 'excluir') excluir(a.dataset.id, a);
    else if (acao === 'animar') {
      const h = estado.historico.find(x => x.id === location.hash.split('/')[2]);
      if (h) abrirConclusao(h, estado.historico, estado.contrato);
    }
    else if (acao === 'perspectiva') {
      const mapa=raiz.querySelector('#mapa-sessao');
      const inclinado=mapa.classList.toggle('inclinado');
      a.setAttribute('aria-pressed',String(inclinado));
      const h=estado.historico.find(x => x.id === location.hash.split('/')[2]);
      if(h?.rota && !mapa._parar) desenharMapa(mapa,h.rota);
    }
    else if (acao === 'voar') {
      const h = estado.historico.find(x => x.id === location.hash.split('/')[2]);
      if (h?.rota) abrirVoo(h);
    }
    else if (acao === 'demonstrar') {
      const h = estado.historico.find(x => x.id === location.hash.split('/')[2]);
      if (h?.rota) reproduzir(raiz.querySelector('#mapa-sessao'), h.rota, a);
    }
  });
}

function irPara(hash) {
  if (location.hash === hash) render(); else location.hash = hash;
}

export function sair() {
  pararEstatisticas();
  gravador.fecharCamera();
}

export function render() {
  sair();
  if (gravador.ativo()) return gravador.renderVivo();
  const [, sub, id] = location.hash.slice(1).split('/');
  if (sub === 'estatisticas') vista = 'panorama';
  if (sub === 'gravar') return gravador.renderPreparo();
  if (sub === 'simulador') return gravador.renderPreparo(true);
  if (sub === 's' && id) {
    const item = estado.historico.find(h => h.id === id);
    if (item) return renderSessao(item);
  }
  renderLista();
}

// ---------- ações ----------
function carregarExemplo() {
  const ex = gerarExemplo({ teste: estado.corrida.teste });
  estado.historico = [...estado.historico.filter(h => !h.exemplo), ...ex].sort((a, b) => b.data.localeCompare(a.data));
  salvar();
  vista = 'panorama';
  render();
}
function usarComoTeste(id) {
  const h = estado.historico.find(x => x.id === id);
  if (!h) return;
  estado.corrida.teste = { tipo: 'prova', dist_m: Math.round(h.resumo.dist), tempo_s: Math.round(h.resumo.decorrido) };
  salvar();
  $('#msg-cal', raiz).textContent = `Calibragem de corrida atualizada: ${C.fmtDist(h.resumo.dist)} em ${C.fmtTempo(h.resumo.decorrido)}.`;
}
function calibrarEsteira(id) {
  const h = estado.historico.find(x => x.id === id);
  const inp = $('#rel-km', raiz);
  const km = lerNum(inp?.value);
  if (!h || !(km > 0) || !(h.distPainel > 0)) { inp?.closest('.campo')?.classList.add('erro'); return; }
  estado.esteira.distEsteira_m = h.distPainel;
  estado.esteira.distReal_m = km * 1000;
  salvar();
  $('#msg-cal', raiz).textContent = `Fator da esteira atualizado para ${C.fmtNum((km * 1000) / h.distPainel, 3)}.`;
}
function excluir(id, botao) {
  if (excluirArmado !== id) {
    excluirArmado = id;
    botao.classList.add('armado');
    botao.textContent = 'Toque de novo para excluir';
    return;
  }
  excluirArmado = null;
  estado.historico = estado.historico.filter(h => h.id !== id);
  salvar();
  apagarDaSessao(id).catch(() => {});            // leva junto a cópia completa e as filmagens guardadas
  vista = 'sessoes';
  irPara('#volta');
}

// ---------- formatação ----------
const dataCurta = iso => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '');
const dataLonga = iso => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaMes = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const km = (m, c = 1) => C.fmtNum(m / 1000, c);
function variacao(atual, anterior, { menorMelhor = false, unid = '%', fmt } = {}) {
  if (!(anterior > 0) || !isFinite(atual)) return '<span class="comp">sem base de comparação</span>';
  const d = unid === '%' ? (atual / anterior - 1) * 100 : atual - anterior;
  if (Math.abs(d) < 0.5) return '<span class="comp">igual ao período anterior</span>';
  const melhor = menorMelhor ? d < 0 : d > 0;
  const txt = fmt ? fmt(Math.abs(d)) : `${C.fmtNum(Math.abs(d), 0)}${unid}`;
  return `<span class="comp"><span class="${melhor ? 'sobe' : 'desce'}">${d > 0 ? '▲' : '▼'} ${txt}</span> vs período anterior</span>`;
}
function stat(rot, valor, unid = '', comp = '', forte = false) {
  return `<div class="stat${forte ? ' forte' : ''}"><span class="sobre">${rot}</span><span class="v num">${valor}${unid ? `<small>${unid}</small>` : ''}</span>${comp}</div>`;
}
function selosRecorde(item) {
  return H.recordesDaSessao(estado.historico, item, 3).map(r =>
    `<span class="selo ${['', 'ouro', 'prata', 'bronze'][r.pos]}">${r.pos === 1 ? 'Recorde' : `${r.pos}º melhor`} · ${r.nome}</span>`).join('');
}

// ---------- lista ----------
function renderLista() {
  const hist = estado.historico;
  const temExemplo = hist.some(h => h.exemplo);
  let corpo;
  if (!hist.length) {
    corpo = `<div class="vazio" style="padding:36px 22px">
      <p style="font-size:17px;color:var(--text);font-weight:700;margin-bottom:6px">Nenhuma sessão ainda</p>
      <p>Grave a primeira, ou carregue 12 semanas de exemplo para ver o panorama, as séries, a progressão e o ranking.</p>
      <div class="acoes" style="justify-content:center;margin-top:18px;max-width:440px;margin-inline:auto">
        <a class="btn volta" href="#volta/gravar">Gravar sessão</a>
        <button class="btn" type="button" data-acao="exemplo">Carregar exemplo</button>
      </div></div>${vista === 'panorama' ? htmlEstatisticas(hist) : ''}`;
  } else if (vista === 'sessoes') corpo = htmlSessoes(hist);
  else if (vista === 'ranking') corpo = htmlRanking(hist);
  else corpo = htmlPanorama(hist);

  raiz.innerHTML = `
    <header class="cab">
      <span class="sobre">Volta · histórico</span>
      <h1 class="titulo">${vista === 'ranking' ? 'Ranking de corridas' : vista === 'sessoes' ? 'Suas sessões' : 'Panorama geral'}</h1>
    </header>
    <div class="topo-hist">
      ${seg('vista', VISTAS, vista)}
      <a class="btn volta" href="#volta/gravar" style="min-height:42px;padding:9px 18px">Gravar sessão</a>
    </div>
    ${corpo}
    ${temExemplo ? `<p class="nota" style="margin-top:22px">Há sessões de exemplo no histórico. <button class="perigo-suave" type="button" data-acao="tirar-exemplo">Remover exemplos</button></p>` : ''}`;
  if (vista === 'panorama') ligarEstatisticas(raiz, hist);
}

// ---------- panorama ----------
function htmlPanorama(hist) {
  const p = H.panorama(hist);
  const sem = p.estaSemana, ant = p.semanaPassada;
  const colunas = p.semanas.map((s, i) => ({
    rot: diaMes(s.ini), valor: s.dist, txt: s.dist ? km(s.dist) : '', destaque: i === p.semanas.length - 1,
  }));
  const comRitmo = p.semanas.filter(s => s.n && isFinite(s.ritmo));
  const pontos = comRitmo.map((s, i) => ({ valor: C.velDeRitmo(s.ritmo), rot: diaMes(s.ini), txt: C.fmtRitmo(s.ritmo), destaque: i === comRitmo.length - 1 }));
  const recentes = new Set(p.recordesRecentes.map(r => `${r.m}:${r.id}`));

  // progressão por treino (só os que se repetiram)
  const treinos = C.TREINOS.map(t => ({ t, prog: H.progressaoTreino(hist, t.id) })).filter(x => x.prog.length >= 2);

  return `<div class="pilha">
    ${htmlEstatisticas(hist)}
    <h2 class="sobre">Resumo geral · Todas as atividades</h2>
    <div class="destaques">
      ${stat('Esta semana', km(sem.dist), 'km', variacao(sem.dist, ant.dist), true)}
      ${stat('Últimos 30 dias', km(p.ult30.dist), 'km', variacao(p.ult30.dist, p.ant30.dist))}
      ${stat('Sessões em 30 dias', p.ult30.n, '', variacao(p.ult30.n, p.ant30.n))}
      ${stat('Tempo em movimento', C.fmtTempo(p.ult30.mov), '', '<span class="comp">últimos 30 dias</span>')}
      ${stat('Ritmo médio', C.fmtRitmo(p.ult30.ritmo), '/km', variacao(p.ult30.ritmo, p.ant30.ritmo, { menorMelhor: true, unid: 's', fmt: d => `${Math.round(d)} s/km` }))}
    </div>
    <div class="grade metade">
      <div class="cartao"><h2>Volume semanal <span class="nota">km · 12 semanas</span></h2>
        <div class="barras-wrap">${barras(colunas, { altura: 150 }).replace('class="barras"', 'class="barras muitas"')}</div>
      </div>
      <div class="cartao"><h2>Progressão do ritmo <span class="nota">média em movimento por semana</span></h2>
        ${pontos.length >= 2 ? linha(pontos, { altura: 150 }) : '<p class="nota">Aparece com duas semanas de sessões.</p>'}
      </div>
    </div>
    <div class="cartao"><h2>Recordes pessoais <a class="nota" href="#volta" data-ir-rank>ver ranking</a></h2>
      ${p.recordes.length ? `<div class="recordes">${p.recordes.map(r => `
        <a class="recorde${recentes.has(`${r.m}:${r.melhor.id}`) ? ' novo' : ''}" href="#volta/s/${r.melhor.id}">
          <span class="sobre">${r.nome}${recentes.has(`${r.m}:${r.melhor.id}`) ? ' · novo' : ''}</span>
          <span class="t num">${C.fmtTempo(r.melhor.tempo)}</span>
          <span class="nota">${C.fmtRitmo(r.melhor.ritmo)}/km · ${diaMes(r.melhor.data)}</span>
        </a>`).join('')}</div>` : '<p class="nota">Os recordes aparecem a partir de sessões com 400 m ou mais.</p>'}
    </div>
    <div class="grade metade">
      <div class="cartao"><h2>Progressão dos treinos</h2>
        ${treinos.length ? `<div class="tabela-rola"><table>
          <thead><tr><th>Treino</th><th class="n">Vezes</th><th class="n">Primeira</th><th class="n">Última</th><th class="n">Ganho</th></tr></thead>
          <tbody>${treinos.map(({ t, prog }) => {
            const a = prog[0].r.ritmo, b = prog.at(-1).r.ritmo, d = a - b;
            return `<tr><td><a href="#volta/s/${prog.at(-1).id}"><b>${t.nome}</b></a></td><td class="n">${prog.length}</td>
              <td class="n">${C.fmtRitmo(a)}</td><td class="n">${C.fmtRitmo(b)}</td>
              <td class="n ${d > 0 ? 'menos' : 'mais'}">${d >= 0 ? '−' : '+'}${Math.abs(Math.round(d))} s/km</td></tr>`;
          }).join('')}</tbody></table></div>
          <p class="nota" style="margin-top:10px">Ritmo médio das séries de trabalho (sem aquecimento e recuperação).</p>`
          : '<p class="nota">Repita um treino para ver a progressão dele.</p>'}
      </div>
      <div class="cartao"><h2>Distribuição <span class="nota">desde o início</span></h2>
        <div class="tabela-rola"><table><tbody>
          ${['treino', 'plano', 'livre'].map(o => `<tr><td><span class="selo ${o}">${NOME_ORIGEM[o]}</span></td><td class="n">${p.porOrigem[o].n} sessões</td><td class="n"><b>${km(p.porOrigem[o].dist)} km</b></td><td class="n">${C.fmtRitmo(p.porOrigem[o].ritmo)}/km</td></tr>`).join('')}
          <tr><td><b>Total</b></td><td class="n">${p.total.n} sessões</td><td class="n"><b>${km(p.total.dist)} km</b></td><td class="n">${C.fmtTempo(p.total.mov)}</td></tr>
        </tbody></table></div>
      </div>
    </div>
  </div>`;
}

// ---------- sessões ----------
function htmlSessoes(hist) {
  const grupos = new Map();
  for (const h of hist) {
    const k = H.inicioSemana(h.data).getTime();
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(h);
  }
  return [...grupos.entries()].map(([k, itens]) => {
    const dist = itens.reduce((s, h) => s + h.resumo.dist, 0);
    return `<div class="semana-cab"><span class="sobre">Semana de ${diaMes(k)}</span><span class="nota">${itens.length} sessões · ${km(dist)} km</span></div>
      ${itens.map(cartaoSessao).join('')}`;
  }).join('');
}
function cartaoSessao(h) {
  const rs = H.resumoSeries(h);
  return `<a class="sess" href="#volta/s/${h.id}">
    <span><span class="sess-nome">${h.nome}</span><br>
      <span class="sess-meta">${dataCurta(h.data)} · ${hora(h.data)} · ${NOME_ATIV[h.atividade] || h.atividade} · ${NOME_FONTE[h.fonte] || h.fonte}</span></span>
    <span class="sess-nums"><span class="d num">${km(h.resumo.dist, 2)}</span> <span class="muted">km</span>
      <span class="nota">${C.fmtTempo(h.resumo.decorrido)} · ${C.fmtRitmo(h.resumo.ritmoMov)}/km</span></span>
    <span class="selos">
      <span class="selo ${h.origem}">${NOME_ORIGEM[h.origem]}</span>
      ${rs ? `<span class="selo">${rs.n} séries · ${C.fmtRitmo(rs.ritmo)}/km</span>` : ''}
      ${h.resumo.pausas ? `<span class="selo">${h.resumo.pausas} pausa${h.resumo.pausas > 1 ? 's' : ''}</span>` : ''}
      ${selosRecorde(h)}
      ${h.exemplo ? '<span class="selo exemplo">exemplo</span>' : ''}
    </span>
  </a>`;
}

// ---------- ranking ----------
function htmlRanking(hist) {
  const opcoes = H.ESFORCOS.filter(e => hist.some(h => h.esforcos?.[e.m])).map(e => ({ id: String(e.m), nome: e.nome }));
  opcoes.push({ id: 'dist', nome: 'Mais longas' });
  if (rankDist !== 'dist' && !opcoes.some(o => Number(o.id) === rankDist)) rankDist = Number(opcoes[0]?.id) || 'dist';
  const atual = rankDist === 'dist' ? 'dist' : String(rankDist);
  let tabela;
  if (rankDist === 'dist') {
    const lista = H.rankingDistancia(hist, 15);
    tabela = `<table><thead><tr><th>#</th><th class="n">Distância</th><th class="n">Tempo</th><th class="n">Ritmo</th><th>Sessão</th></tr></thead><tbody>
      ${lista.map((h, i) => `<tr><td>${posicao(i + 1)}</td><td class="n"><b>${km(h.resumo.dist, 2)} km</b></td><td class="n">${C.fmtTempo(h.resumo.decorrido)}</td><td class="n">${C.fmtRitmo(h.resumo.ritmoMov)}</td>
        <td><a href="#volta/s/${h.id}">${h.nome}</a> <span class="nota">${diaMes(h.data)}</span></td></tr>`).join('')}</tbody></table>`;
  } else {
    const lista = H.ranking(hist, rankDist, 15);
    tabela = `<table><thead><tr><th>#</th><th class="n">Tempo</th><th class="n">Ritmo</th><th>Sessão</th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr><td>${posicao(i + 1)}</td><td class="n"><b>${C.fmtTempo(x.tempo)}</b></td><td class="n">${C.fmtRitmo(x.ritmo)}</td>
        <td><a href="#volta/s/${x.id}">${x.nome}</a> <span class="nota">${diaMes(x.data)}</span></td></tr>`).join('')}</tbody></table>`;
  }
  return `<div class="cartao">
    ${chips('rank', opcoes, atual, 'peq')}
    <div class="tabela-rola">${tabela}</div>
    <p class="nota" style="margin-top:12px">${rankDist === 'dist'
      ? 'Sessões mais longas, com o tempo decorrido e o ritmo em movimento.'
      : 'O melhor trecho daquela distância dentro de cada sessão, medido pelo tempo decorrido: paradas no meio do trecho contam, como numa prova. Cada sessão entra uma vez.'}</p>
  </div>`;
}
const posicao = n => `<span class="pos${n <= 3 ? ` p${n}` : ''}">${n}</span>`;

// ---------- sessão aberta ----------
function renderSessao(h) {
  const r = h.resumo;
  const recordes = H.recordesDaSessao(estado.historico, h, 3);
  raiz.innerHTML = `
    <a class="voltar" href="#volta" data-vista-volta>← Sessões</a>
    <header class="cab">
      <span class="sobre">${NOME_ORIGEM[h.origem]} · ${NOME_ATIV[h.atividade] || h.atividade} · ${NOME_FONTE[h.fonte] || h.fonte}${h.exemplo ? ' · exemplo' : ''}</span>
      <h1 class="titulo">${h.nome}</h1>
      <p class="nota">${dataLonga(h.data)}, ${hora(h.data)}</p>
      ${recordes.length ? `<div class="selos" style="margin-top:4px">${selosRecorde(h)}</div>` : ''}
    </header>
    <div class="pilha">
      <button class="btn larga" type="button" data-acao="animar">Ver animação da conclusão</button>
      ${htmlDesempenho(h)}
      <div class="destaques">
        ${stat('Distância', km(r.dist, 2), 'km', '', true)}
        ${stat('Em movimento', cronometro(r.movimento))}
        ${stat('Decorrido', cronometro(r.decorrido))}
        ${stat('Ritmo em movimento', C.fmtRitmo(r.ritmoMov), '/km')}
        ${stat('Ritmo de prova', C.fmtRitmo(r.ritmoDec), '/km', '<span class="comp">conta as paradas</span>')}
      </div>
      ${r.parado >= 1 ? `<div class="explica"><b>Por que há dois ritmos?</b> Você ficou ${C.fmtTempo(r.parado)} parado em ${r.pausas} pausa${r.pausas > 1 ? 's' : ''}. Em movimento o ritmo foi ${C.fmtRitmo(r.ritmoMov)}/km; do início ao fim foi ${C.fmtRitmo(r.ritmoDec)}/km. Treino olha o primeiro; prova, recorde e ranking usam o segundo.</div>` : ''}
      ${h.rota ? `<div class="cartao"><h2>Percurso GPS <button class="chip" type="button" data-acao="perspectiva" aria-pressed="false">Perspectiva</button></h2>
        <div class="mapa" id="mapa-sessao"></div><button class="btn larga" type="button" data-acao="voar" style="margin-top:10px">Sobrevoar em 3D</button><button class="btn larga" type="button" data-acao="demonstrar" style="margin-top:10px">Percorrer rota</button></div>` : ''}
      ${h.rota ? '<div class="cartao onde-passou" id="onde-passou" hidden></div>' : ''}
      ${h.series?.length ? htmlSeries(h) : ''}
      ${h.treinoId ? htmlProgressaoTreino(h) : ''}
      ${htmlParciais(h)}
      ${tabelaVoltas(h.voltas)}
      <div class="grade metade">
        ${htmlEsforcos(h)}
        ${htmlPausasERecalibrar(h)}
      </div>
      ${htmlGuardado(h)}
      <div><button class="perigo-suave" type="button" data-acao="excluir" data-id="${h.id}">Excluir sessão</button></div>
    </div>`;
  ligarGuardado(raiz.querySelector('[data-guardado]'), h);
  if (h.rota) desenharMapa(raiz.querySelector('#mapa-sessao'), h.rota);
  if (h.rota) mostrarOnde(raiz.querySelector('#onde-passou'), h, estado.historico);
  excluirArmado = null;
  const v = raiz.querySelector('[data-vista-volta]');
  if (v) v.onclick = () => { vista = 'sessoes'; };
}

// painel de desempenho: a curva é a velocidade de cada quilômetro (mais alto = mais rápido)
function htmlDesempenho(h) {
  const p = h.parciais;
  if (p.length < 2) return '';
  const vel = p.map(x => 3600 / x.tempo);
  const min = Math.min(...vel), melhor = vel.indexOf(Math.max(...vel)), muitos = p.length > 8;
  return htmlPerformance({
    titulo: 'Desempenho por quilômetro',
    numeros: [{ v: km(h.resumo.dist, 2), rot: 'km' }, { v: C.fmtTempo(h.resumo.movimento), rot: 'em movimento' }, { v: C.fmtRitmo(h.resumo.ritmoMov), rot: 'por km' }],
    pontos: p.map((x, i) => ({ v: vel[i] - min + 0.3, rot: muitos && i % 2 ? '' : `${x.n}`, txt: muitos && i !== melhor ? '' : C.fmtRitmo(x.tempo) })),
    destaque: melhor,
  });
}

function htmlSeries(h) {
  const rs = H.resumoSeries(h);
  const trab = h.series.filter(s => H.TRABALHO.has(s.tipo) && s.dist > 0);
  const colunas = trab.map(s => ({
    rot: s.totalRep ? `${s.rep}` : NOME_TIPO[s.tipo],
    valor: C.velDeRitmo(s.ritmo), alvo: C.velDeRitmo(s.alvoRitmo), txt: C.fmtRitmo(s.ritmo),
    destaque: rs && s.i === rs.melhor.i,
  }));
  const classe = s => H.TRABALHO.has(s.tipo) ? 'serie-trab' : s.tipo === 'recuperacao' ? 'serie-rec' : 'serie-aq';
  const alvoTxt = s => s.alvo?.tipo === 'tempo' ? C.fmtTempo(s.alvo.valor) : s.alvo?.tipo === 'distancia' ? C.fmtDist(s.alvo.valor) : '—';
  const leitura = rs ? `<ul class="leitura">
      <li><b>${rs.n} séries</b> a ${C.fmtRitmo(rs.ritmo)}/km de média, para um alvo de ${C.fmtRitmo(rs.alvo)}/km (${rs.ritmo <= rs.alvo + 1 ? '<span class="sobe">dentro do alvo</span>' : `<span class="desce">${Math.round(rs.ritmo - rs.alvo)} s/km mais lento</span>`}).</li>
      <li>Mais rápida: <b>série ${rs.melhor.rep || rs.melhor.i + 1}</b> (${C.fmtRitmo(rs.melhor.ritmo)}/km). Mais lenta: <b>série ${rs.pior.rep || rs.pior.i + 1}</b> (${C.fmtRitmo(rs.pior.ritmo)}/km).</li>
      ${rs.n >= 2 ? `<li>Da primeira para a segunda metade: ${Math.abs(rs.queda) < 2 ? '<b>ritmo estável</b>' : rs.queda > 0 ? `<b class="desce">caiu ${Math.round(rs.queda)} s/km</b> (cansaço)` : `<b class="sobe">acelerou ${Math.round(-rs.queda)} s/km</b>`}.</li>` : ''}
    </ul>` : '';
  return `<div class="cartao"><h2>Séries <span class="nota">ordem, repetição e motivo da troca</span></h2>
    ${leitura}
    ${colunas.length ? `${barras(colunas, { altura: 130, piso: 'auto' })}
      <div class="legenda"><span><b></b>ritmo da série (mais alto = mais rápido)</span><span><i></i>alvo</span></div>` : ''}
    <div class="tabela-rola" style="margin-top:14px"><table>
      <thead><tr><th>#</th><th>Etapa</th><th class="n">Alvo</th><th class="n">Feito</th><th class="n">Ritmo</th><th class="n">vs alvo</th><th>Trocou por</th></tr></thead>
      <tbody>${h.series.map(s => {
        const d = s.ritmo != null ? s.ritmo - s.alvoRitmo : null;
        return `<tr class="${classe(s)}">
          <td>${s.i + 1}</td>
          <td><b>${NOME_TIPO[s.tipo]}</b>${s.totalRep ? ` <span class="muted">${s.rep}/${s.totalRep}</span>` : ''}<br><span class="nota">${NOME_INTENSIDADE[s.intensidade]}</span></td>
          <td class="n">${alvoTxt(s)}<br><span class="nota">${C.fmtRitmo(s.alvoRitmo)}/km</span></td>
          <td class="n">${C.fmtTempo(s.tempo)}<br><span class="nota">${C.fmtDist(s.dist)}</span></td>
          <td class="n"><b>${s.ritmo ? C.fmtRitmo(s.ritmo) : '—'}</b></td>
          <td class="n ${d == null ? '' : d > 2 ? 'mais' : d < -2 ? 'menos' : ''}">${d == null ? '' : `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(Math.round(d))} s`}</td>
          <td>${NOME_TERMINO[s.termino] || s.termino}</td>
        </tr>`;
      }).join('')}</tbody></table></div>
    <p class="nota" style="margin-top:10px">Cada etapa termina pela duração quando tem uma; sem duração, pela distância. Uma série interrompida pelo fim da sessão aparece na lista e fica fora da média.</p>
  </div>`;
}

function htmlProgressaoTreino(h) {
  const prog = H.progressaoTreino(estado.historico, h.treinoId);
  if (prog.length < 2) return `<div class="cartao"><h2>Progressão deste treino</h2><p class="nota">Esta é a primeira vez que você fez este treino. Repita para ver a evolução.</p></div>`;
  const pontos = prog.map(p => ({ valor: C.velDeRitmo(p.r.ritmo), rot: diaMes(p.data), txt: C.fmtRitmo(p.r.ritmo), destaque: p.id === h.id }));
  const atualIdx = prog.findIndex(p => p.id === h.id);
  const ant = atualIdx > 0 ? prog[atualIdx - 1] : null, atual = prog[atualIdx];
  const d = ant ? ant.r.ritmo - atual.r.ritmo : 0;
  return `<div class="cartao"><h2>Progressão deste treino <span class="nota">${prog.length} vezes</span></h2>
    ${ant ? `<p class="nota" style="margin-bottom:4px">Comparado à vez anterior (${diaMes(ant.data)}): <b class="${d >= 0 ? 'sobe' : 'desce'}">${d >= 0 ? `${Math.round(d)} s/km mais rápido` : `${Math.round(-d)} s/km mais lento`}</b> nas séries.</p>` : '<p class="nota">Primeira vez deste treino no histórico.</p>'}
    ${linha(pontos, { altura: 130 })}
    <div class="tabela-rola" style="margin-top:14px"><table>
      <thead><tr><th>Data</th><th class="n">Séries</th><th class="n">Ritmo</th><th class="n">Alvo</th><th class="n">Queda</th></tr></thead>
      <tbody>${[...prog].reverse().map(p => `<tr${p.id === h.id ? ' class="atual"' : ''}>
        <td><a href="#volta/s/${p.id}">${dataCurta(p.data)}</a></td><td class="n">${p.r.n}</td>
        <td class="n"><b>${C.fmtRitmo(p.r.ritmo)}</b></td><td class="n">${C.fmtRitmo(p.r.alvo)}</td>
        <td class="n">${p.r.n >= 2 ? `${p.r.queda > 0 ? '+' : p.r.queda < 0 ? '−' : ''}${Math.abs(Math.round(p.r.queda))} s` : '—'}</td></tr>`).join('')}</tbody></table></div>
  </div>`;
}

function htmlParciais(h) {
  if (!h.parciais.length) return '';
  const pl = h.planejadas;
  const melhor = h.parciais.reduce((a, b) => (b.tempo < a.tempo ? b : a));
  const colunas = h.parciais.map(p => ({
    rot: String(p.n), valor: C.velDeRitmo(p.tempo), txt: C.fmtRitmo(p.tempo),
    alvo: pl?.[p.n - 1] ? C.velDeRitmo(C.ritmo(pl[p.n - 1].dist, pl[p.n - 1].tempo)) : null,
    destaque: p.n === melhor.n,
  }));
  let meta = '';
  if (h.meta?.tempo) {
    const dm = h.resumo.decorrido - h.meta.tempo;
    meta = `<p class="explica" style="margin-bottom:14px"><b>Meta:</b> ${C.fmtDist(h.meta.dist)} em ${C.fmtTempo(h.meta.tempo)}. <b>Realizado:</b> ${C.fmtTempo(h.resumo.decorrido)} (<span class="${dm <= 0 ? 'sobe' : 'desce'}">${dm <= 0 ? '−' : '+'}${C.fmtTempo(Math.abs(dm))}</span>). A tabela separa o que foi planejado para cada quilômetro do que foi feito nele.</p>`;
  }
  return `<div class="cartao"><h2>Parciais por km</h2>
    ${meta}
    <p class="nota">Velocidade por quilômetro · a barra mais longa indica o trecho mais rápido.</p>
    ${linhasKm(colunas)}
    ${pl ? '<div class="legenda"><span><b></b>realizado</span><span><i></i>planejado</span></div>' : ''}
    <div class="tabela-rola" style="margin-top:14px"><table>
      <thead><tr><th>Km</th><th class="n">Trecho</th><th class="n">Passagem</th>${pl ? '<th class="n">Planejado</th><th class="n">Passagem plan.</th><th class="n">Δ</th>' : ''}</tr></thead>
      <tbody>${h.parciais.map(p => {
        const q = pl?.[p.n - 1];
        const d = q ? p.tempo - q.tempo : null;
        return `<tr><td><b>${p.n}</b></td><td class="n"><b>${C.fmtTempo(p.tempo)}</b></td><td class="n">${C.fmtTempo(p.acumulado)}</td>
          ${pl ? `<td class="n">${q ? C.fmtTempo(q.tempo) : ''}</td><td class="n">${q ? C.fmtTempo(q.acumulado) : ''}</td>
          <td class="n ${d > 2 ? 'mais' : d < -2 ? 'menos' : ''}">${d == null ? '' : `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(Math.round(d))} s`}</td>` : ''}</tr>`;
      }).join('')}</tbody></table></div>
    <p class="nota" style="margin-top:10px">Tempo de cada quilômetro em movimento. Quando a marca cai entre duas leituras, o instante é estimado entre elas.</p>
  </div>`;
}

function htmlEsforcos(h) {
  const lista = H.ESFORCOS.filter(e => h.esforcos?.[e.m]);
  if (!lista.length) return '<div class="cartao"><h2>Melhores esforços</h2><p class="nota">Sessão curta demais para os esforços padrão.</p></div>';
  return `<div class="cartao"><h2>Melhores esforços <span class="nota">nesta sessão</span></h2>
    <div class="tabela-rola"><table>
      <thead><tr><th>Distância</th><th class="n">Tempo</th><th class="n">Ritmo</th><th class="n">Na época</th></tr></thead>
      <tbody>${lista.map(e => {
        const pos = H.posicaoNaEpoca(estado.historico, h, e.m);
        return `<tr><td><b>${e.nome}</b></td><td class="n">${C.fmtTempo(h.esforcos[e.m])}</td><td class="n">${C.fmtRitmo(C.ritmo(e.m, h.esforcos[e.m]))}</td>
          <td class="n">${pos === 1 ? '<span class="selo ouro">Recorde</span>' : pos <= 3 ? `<span class="selo ${pos === 2 ? 'prata' : 'bronze'}">${pos}º</span>` : `${pos}º`}</td></tr>`;
      }).join('')}</tbody></table></div>
    <p class="nota" style="margin-top:10px">“Na época” compara só com as sessões feitas até este dia. Um recorde entra no ranking automaticamente.</p>
  </div>`;
}

function htmlPausasERecalibrar(h) {
  const pausas = h.pausas.length ? `<div class="tabela-rola"><table><tbody>${h.pausas.map(p => `
      <tr><td>${p.motivo === 'automatica' ? 'Automática' : 'Manual'}</td><td class="n">aos ${C.fmtTempo(p.inicio)}</td><td class="n">em ${C.fmtDist(p.dist)}</td><td class="n"><b>${C.fmtTempo(p.dur)}</b></td></tr>`).join('')}</tbody></table></div>`
    : '<p class="nota">Sem pausas.</p>';
  const naEsteira = h.distPainel > 0;
  const podeTeste = h.resumo.dist >= 3000;
  return `<div class="pilha">
    <div class="cartao"><h2>Pausas</h2>${pausas}</div>
    <div class="cartao"><h2>Recalibrar com esta sessão</h2>
      <div class="campos">
        ${naEsteira ? `<div class="campo"><label for="rel-km">Quanto o relógio (ou a pista) marcou?</label>
          <input id="rel-km" inputmode="decimal" placeholder="${C.fmtNum(h.distPainel / 1000, 2)}"><span class="unid">km · o painel da esteira somou ${C.fmtNum(h.distPainel / 1000, 2)} km</span></div>
          <button class="btn" type="button" data-acao="cal-esteira-h" data-id="${h.id}">Calibrar a esteira</button>` : ''}
        ${podeTeste ? `<button class="btn" type="button" data-acao="usar-teste" data-id="${h.id}">Usar como teste de corrida</button>
          <p class="nota">${C.fmtDist(h.resumo.dist)} em ${C.fmtTempo(h.resumo.decorrido)}, pelo tempo decorrido, como numa prova.</p>` : '<p class="nota">Sessões a partir de 3 km podem virar teste de calibragem.</p>'}
        <span class="ok-msg" id="msg-cal" aria-live="polite"></span>
      </div>
    </div>
  </div>`;
}
