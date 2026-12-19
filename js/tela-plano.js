// Alive · aba Ritmo: plano de prova (parciais) e treinos em etapas
import * as C from './calc.js';
import { estado, salvar } from './estado.js';
import { NOME_INTENSIDADE, NOME_TIPO, $, lerNum, campo, chips, seg, destaque, svgRelevo, aoEscolher } from './ui.js';

let raiz;
const DIST_RAPIDAS = [
  { id: '5000', nome: '5 km' }, { id: '10000', nome: '10 km' }, { id: '15000', nome: '15 km' },
  { id: '21097.5', nome: 'Meia' }, { id: '42195', nome: 'Maratona' },
];
const PERFIS = Object.entries(C.PERFIS).map(([id, p]) => ({ id, nome: p.nome }));
const ESTRATEGIAS = [
  { id: 'esforco', nome: 'Mesmo esforço' }, { id: 'uniforme', nome: 'Ritmo uniforme' }, { id: 'negativa', nome: 'Negativa' },
];

// ---------- dados usados também pela sessão ----------
export const vmaAtual = () => C.calibrarCorrida(estado.corrida.teste).vma;
export const esteiraAtual = () => C.calibrarEsteira(estado.esteira);
export const usaEsteira = () => estado.atividade === 'esteira';
export function planoAtual() {
  return C.planejarParciais({ ...estado.plano });
}
export function treinoAtual() {
  const t = C.TREINOS.find(x => x.id === estado.treinoId) || C.TREINOS[0];
  return { treino: t, plano: C.expandirTreino(t, vmaAtual(), esteiraAtual()) };
}

export function montar(el) {
  raiz = el;
  aoEscolher(el, 'modo', v => { estado.modoPlano = v; salvar(); render(); });
  aoEscolher(el, 'dist', v => { estado.plano.dist_m = Number(v); salvar(); render(); });
  aoEscolher(el, 'perfil', v => { estado.plano.perfil = v; salvar(); render(); });
  aoEscolher(el, 'estrategia', v => { estado.plano.estrategia = v; salvar(); render(); });
  el.addEventListener('click', ev => {
    const t = ev.target.closest('[data-treino]');
    if (t) { estado.treinoId = t.dataset.treino; salvar(); render(); return; }
    const ir = ev.target.closest('[data-correr]');
    if (ir) { estado.origem = ir.dataset.correr; estado.metaCarreira = null; salvar(); location.hash = '#volta/gravar'; }
  });
  el.addEventListener('input', ev => {
    const inp = ev.target;
    let ok = true;
    if (inp.name === 'p.km') {
      const n = lerNum(inp.value); ok = n >= 0.4 && n <= 250;
      if (ok) estado.plano.dist_m = n * 1000;
    } else if (inp.name === 'p.tempo') {
      const t = C.lerTempo(inp.value); ok = t > 0;
      if (ok) estado.plano.tempoAlvo_s = t;
    } else return;
    inp.closest('.campo')?.classList.toggle('erro', !ok);
    if (!ok) return;
    salvar();
    if (inp.name === 'p.km') marcarDist();
    resultadoProva();
  });
}

function marcarDist() {
  raiz.querySelectorAll('[data-grupo="dist"] [data-valor]').forEach(b => {
    b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.valor) - estado.plano.dist_m) < 1));
  });
}

export function render() {
  const a = estado.atividade;
  const porRitmo = ['corrida', 'esteira', 'caminhada'].includes(a);
  raiz.innerHTML = `
    <header class="cab">
      <span class="sobre">Ritmo · planejamento</span>
      <h1 class="titulo">Meta, parcial e etapa</h1>
      <p class="nota">Defina a prova e o app distribui o tempo por quilômetro pelo relevo, ou escolha um treino em etapas calibrado pelo seu teste.</p>
    </header>
    ${porRitmo ? `<div style="margin-bottom:18px">${seg('modo', [{ id: 'prova', nome: 'Prova' }, { id: 'treino', nome: 'Treino' }], estado.modoPlano)}</div>
      <div id="plano-corpo"></div>`
      : `<div class="vazio">O plano por quilômetro e os treinos em etapas valem para corrida, esteira e caminhada.<br>
         As zonas de ${a === 'ciclismo' ? 'potência' : 'nado'} estão na aba Calibrar.<br><br>
         <button class="btn prim" type="button" data-grupo="atividade-plano">Usar corrida</button></div>`}`;
  if (!porRitmo) {
    raiz.querySelector('[data-grupo="atividade-plano"]').onclick = () => { estado.atividade = 'corrida'; salvar(); render(); };
    return;
  }
  const corpo = $('#plano-corpo', raiz);
  if (estado.modoPlano === 'treino') corpo.innerHTML = htmlTreino();
  else { corpo.innerHTML = htmlProva(); resultadoProva(); }
}

// ---------- prova ----------
function htmlProva() {
  const p = estado.plano;
  const rapida = DIST_RAPIDAS.find(d => Math.abs(Number(d.id) - p.dist_m) < 1)?.id;
  return `<div class="grade duas">
    <div class="cartao">
      <h2>A prova</h2>
      ${chips('dist', DIST_RAPIDAS, rapida, 'peq')}
      <div class="campos duas">
        ${campo({ id: 'p.km', rot: 'Distância', valor: C.fmtNum(p.dist_m / 1000, p.dist_m % 1000 ? 3 : 0), unid: 'km' })}
        ${campo({ id: 'p.tempo', rot: 'Tempo-alvo', valor: C.fmtTempo(p.tempoAlvo_s), modo: 'numeric', unid: 'h:min:s' })}
      </div>
      <div class="campo" style="margin-top:14px"><span class="rot">Relevo do percurso</span>${chips('perfil', PERFIS, p.perfil, 'peq')}</div>
      <div class="campo"><span class="rot">Estratégia</span>${chips('estrategia', ESTRATEGIAS, p.estrategia, 'peq')}</div>
      <p class="nota">${{
        esforco: 'Mesmo esforço: o relevo decide; subida ganha tempo, descida devolve.',
        uniforme: 'Ritmo uniforme: todos os quilômetros no mesmo tempo, com qualquer relevo.',
        negativa: 'Negativa: a segunda metade cerca de 2% mais rápida que a primeira.',
      }[p.estrategia]}</p>
    </div>
    <div class="pilha" id="prova-res"></div>
  </div>`;
}

function resultadoProva() {
  const alvo = $('#prova-res', raiz);
  if (!alvo) return;
  const p = estado.plano;
  const { parciais, relevo } = planoAtual();
  if (!parciais.length) { alvo.innerHTML = '<div class="vazio">Informe distância e tempo.</div>'; return; }
  const est = usaEsteira() ? esteiraAtual() : null;
  const cal = C.calibrarCorrida(estado.corrida.teste);
  const previsto = C.riegel(cal.t5k, 5000, p.dist_m);
  const dif = (previsto / p.tempoAlvo_s - 1) * 100;
  const ganho = parciais.reduce((s, x) => s + x.ganho, 0);
  const leitura = estado.atividade === 'caminhada' ? ''
    : Math.abs(dif) < 1.5 ? `<div class="explica"><b>Meta alinhada com a calibragem.</b> Seu teste prevê ${C.fmtTempo(previsto)} para esta distância.</div>`
    : dif > 0 ? `<div class="aviso">Seu teste prevê ${C.fmtTempo(previsto)}. A meta pede ${C.fmtNum(dif)}% a mais de velocidade do que a calibragem indica hoje.</div>`
    : `<div class="explica"><b>Meta conservadora.</b> Seu teste prevê ${C.fmtTempo(previsto)}, ${C.fmtNum(-dif)}% mais rápido que o alvo.</div>`;
  const linhas = parciais.map(x => {
    const pn = est ? C.painelEsteira(x.vel, x.inclinacao, est) : null;
    return `<tr>
      <td><b>${x.dist < 1000 ? C.fmtDist(x.ate) : x.n}</b></td>
      <td class="n">${x.ganho >= 0.5 ? `<span class="mais">+${Math.round(x.ganho)}</span>` : ''} ${x.perda >= 0.5 ? `<span class="menos">−${Math.round(x.perda)}</span>` : ''}${x.ganho < .5 && x.perda < .5 ? '<span class="muted">0</span>' : ''}</td>
      <td class="n"><b>${C.fmtTempo(x.tempo)}</b></td>
      <td class="n">${C.fmtTempo(x.acumulado)}</td>
      <td class="n">${C.fmtRitmo(x.ritmo)}</td>
      ${pn ? `<td class="n">${C.fmtNum(pn.vel)}${pn.limitadaVel ? '<span class="mais">*</span>' : ''} · ${C.fmtNum(pn.incl)}%</td>` : ''}
    </tr>`;
  }).join('');
  alvo.innerHTML = `
    <div class="destaques">
      ${destaque('Ritmo médio', C.fmtRitmo(C.ritmo(p.dist_m, p.tempoAlvo_s)), '/km', true)}
      ${destaque('Subida total', Math.round(ganho), 'm')}
      ${destaque('Parciais', parciais.length)}
    </div>
    ${leitura}
    <div class="cartao"><h2>Relevo <span class="nota">${C.PERFIS[p.perfil].nome.toLowerCase()} · terreno de treino gerado</span></h2>${svgRelevo(relevo, parciais)}</div>
    <div class="cartao"><h2>Parciais planejadas</h2>
      <div class="tabela-rola"><table>
        <thead><tr><th>Km</th><th class="n">Relevo m</th><th class="n">Trecho</th><th class="n">Passagem</th><th class="n">Ritmo</th>${est ? '<th class="n">Painel</th>' : ''}</tr></thead>
        <tbody>${linhas}</tbody></table></div>
      <p class="nota" style="margin-top:10px"><b>Trecho</b> é o tempo daquele quilômetro; <b>passagem</b> é o relógio ao chegar na marca. São duas instruções diferentes: “faça o km 4 em ${C.fmtTempo(parciais[Math.min(3, parciais.length - 1)].tempo)}” e “passe no km ${Math.min(4, parciais.length)} com ${C.fmtTempo(parciais[Math.min(3, parciais.length - 1)].acumulado)}”.${est ? ' Painel já corrigido pelo fator da esteira; * = limite de velocidade.' : ''}</p>
    </div>
    <button class="btn volta larga" type="button" data-correr="plano">Correr este plano</button>`;
}

// ---------- treino ----------
function htmlTreino() {
  const { treino, plano } = treinoAtual();
  const r = C.resumoTreino(plano);
  const est = usaEsteira();
  const termino = e => e.termino.tipo === 'tempo' ? C.fmtTempo(e.termino.valor)
    : e.termino.tipo === 'distancia' ? C.fmtDist(e.termino.valor) : 'manual';
  return `<div class="grade duas">
    <div class="pilha">
      <div class="cartao"><h2>Treinos</h2>
        <div class="treinos">${C.TREINOS.map(t => `
          <button type="button" class="treino" data-treino="${t.id}" aria-pressed="${t.id === treino.id}">
            <strong>${t.nome}</strong><span class="nota">${t.foco}</span>
          </button>`).join('')}</div>
      </div>
      <div class="explica"><b>Como cada etapa termina.</b> Se uma etapa tem duração, ela termina pelo relógio, mesmo que também tenha distância. Sem duração, termina pela distância. Sem nenhum dos dois, você encerra manualmente.</div>
    </div>
    <div class="pilha">
      <div class="destaques">
        ${destaque('Duração', C.fmtTempo(r.tempo_s), '', true)}
        ${destaque('Distância est.', C.fmtDist(r.dist_m))}
        ${destaque('Etapas', r.etapas)}
      </div>
      <div class="cartao"><h2>${treino.nome} <span class="nota">${r.aquecimento ? 'com aquecimento' : 'sem aquecimento'} · ${r.desaquecimento ? 'com desaquecimento' : 'sem desaquecimento'}</span></h2>
        <div class="etapas">${plano.map(e => `
          <div class="etapa t-${e.tipo}">
            <span class="i">${e.i + 1}</span>
            <span><b>${NOME_TIPO[e.tipo]}</b>${e.totalRep ? ` <span class="muted">${e.rep}/${e.totalRep}</span>` : ''}<br>
              <span class="nota">${NOME_INTENSIDADE[e.intensidade]} · termina em ${termino(e)}</span></span>
            <span class="alvo">${est ? `${C.fmtNum(e.painel.vel)} km/h<small>${C.fmtNum(e.painel.incl)}% · ${C.fmtRitmo(e.ritmo_s)}/km</small>`
              : `${C.fmtRitmo(e.ritmo_s)}/km<small>${C.fmtNum(e.vel)} km/h${e.inclinacao ? ` · ${e.inclinacao}%` : ''}</small>`}</span>
          </div>`).join('')}</div>
      </div>
      <button class="btn volta larga" type="button" data-correr="treino">Fazer este treino</button>
    </div>
  </div>`;
}
