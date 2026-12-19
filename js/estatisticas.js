import { inicioSemana } from './historico.js';
import { fmtDist, fmtTempo, fmtRitmo } from './calc.js';
import { agrupar, chave, curta, linkTreino, somar } from './agenda.js';
import { ATIVIDADES } from './ui.js';
import { paineis, animarPaineis } from './paineis.js';

const janelas = [[7,'7 dias'],[28,'28 dias'],[12,'12 semanas']];
let janela = 12, filtro = '', desligar;
const reduzido = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function serieDoPeriodo(hist, n, hoje = new Date()) {
  const semanal = n === 12;
  const grupos = agrupar(hist, semanal);
  const fim = semanal ? inicioSemana(hoje) : hoje;
  const lista = Array.from({length:n}, (_,i) => {
    const data = somar(fim,(i+1-n)*(semanal ? 7 : 1));
    const ate = i === n-1 ? hoje : somar(data,6);
    const rotulo = semanal ? `${curta(data)} – ${curta(ate)}` : curta(data);
    return { data, rotulo, ...(grupos.get(chave(data)) || {itens:[],dist:0,mov:0}) };
  });
  const maxDist = Math.max(...lista.map(d=>d.dist)), maxMov = Math.max(...lista.map(d=>d.mov));
  return lista.map(d=>({...d, volume:maxDist ? d.dist/maxDist : 0, tempo:maxMov ? d.mov/maxMov : 0}));
}

function leitura(d) {
  const n = d.itens.length;
  const ritmo = d.dist && d.mov ? fmtRitmo(d.mov*1000/d.dist) + '/km' : '—';
  return `<strong>${d.rotulo}</strong><span>${fmtDist(d.dist)}</span><span>${fmtTempo(d.mov)}</span>
    <span>${ritmo}</span><span>${n} ${n === 1 ? 'sessão' : 'sessões'}</span>`;
}

function dados(hist) {
  if (!hist.some(h => h.atividade === filtro)) filtro = '';
  const serie = serieDoPeriodo(filtro ? hist.filter(h=>h.atividade === filtro) : hist, janela);
  const ativos = serie.flatMap((d,i) => d.itens.length ? [i] : []);
  return { serie, ativos, indice: ativos.at(-1) ?? janela-1 };
}

function lista(d) {
  return d.itens.length ? d.itens.map(h=>linkTreino(h,true)).join('') : '<p class="nota">Sem sessões neste intervalo.</p>';
}

function corpo(hist, { serie, ativos, indice }) {
  const opcoes = ATIVIDADES.filter(a=>hist.some(h=>h.atividade===a.id));
  const escolhido = serie[indice];
  const exemplos = serie.some(d=>d.itens.some(h=>h.exemplo));
  return `<header class="rel-topo"><h2>Estatísticas</h2>
    <select aria-label="Modalidade das estatísticas"><option value="">Todas as atividades</option>
    ${opcoes.map(a=>`<option value="${a.id}"${filtro === a.id ? ' selected' : ''}>${a.nome}</option>`).join('')}</select>
    <div class="rel-janelas">${janelas.map(([n,nome])=>`<button data-janela="${n}" aria-pressed="${n === janela}">${nome}</button>`).join('')}</div>
  </header>
  ${exemplos ? '<p class="nota">Este período inclui sessões de exemplo.</p>' : ''}
  <div class="rel-atalhos" role="group" aria-label="Ir ao gráfico">
    ${['Pontos','Volume','Órbitas'].map((nome,i)=>`<button data-grafico="${i}" aria-pressed="${i===0}">0${i+1} ${nome}</button>`).join('')}
  </div>
  <div class="rel-paineis">${paineis(serie,indice)}</div>
  <div class="rel-controle">
    <button data-rel="tocar" aria-label="Reproduzir" ${!ativos.length ? 'disabled' : ''}>▶</button>
    <button data-rel="antes" aria-label="Intervalo anterior">‹</button>
    <input type="range" min="0" max="${janela-1}" value="${indice}" aria-label="${janela===12 ? 'Semana' : 'Dia'}" aria-valuetext="${escolhido.rotulo}">
    <button data-rel="depois" aria-label="Próximo intervalo">›</button>
  </div>
  <div class="rel-leitura">${leitura(escolhido)}</div>
  ${ativos.length ? `<details><summary>Ver sessões do intervalo</summary><div>${lista(escolhido)}</div></details>`
    : '<p class="nota">Sem treinos nesse período. Experimente outro intervalo ou modalidade.</p>'}`;
}

export function htmlEstatisticas(hist) {
  return `<section class="relacoes" aria-label="Estatísticas de atividade">${corpo(hist,dados(hist))}</section>`;
}
export function pararEstatisticas() {
  desligar?.();
  desligar = null;
}

export function ligarEstatisticas(raiz,hist) {
  const el = raiz.querySelector('.relacoes');
  if (!el?.querySelector?.('input') || !el.querySelectorAll('.rel-painel').length) return;
  let modelo = dados(hist), timer, tocando = !reduzido(), visivel = true;
  let animacao = animarPaineis(el,modelo,selecionar);
  const obter = sel => el.querySelector(sel);
  const abort = new AbortController();
  const ouvir = (alvo,tipo,fn) => alvo.addEventListener(tipo,fn,{signal:abort.signal});
  let indiceGrafico = 0;
  function destacar(indice) {
    indiceGrafico = indice;
    el.querySelectorAll('[data-grafico]').forEach((b,i)=>b.setAttribute('aria-pressed', String(i===indice)));
  }
  function mostrarGrafico(indice, suave=false) {
    const faixa = obter('.rel-paineis');
    destacar(indice);
    if (faixa.scrollWidth > faixa.clientWidth) {
      faixa.scrollTo({left:indice*faixa.clientWidth,behavior:suave && !reduzido() ? 'smooth' : 'instant'});
    }
  }
  // O ouvinte em captura continua funcionando ao substituir os painéis de um filtro.
  el.addEventListener('scroll', ev=>{
    const faixa = ev.target;
    if (!faixa.matches('.rel-paineis') || faixa.scrollWidth <= faixa.clientWidth) return;
    const i = Math.max(0,Math.min(2,Math.round(faixa.scrollLeft/faixa.clientWidth)));
    if (indiceGrafico!==i) destacar(i);
  },{capture:true,passive:true,signal:abort.signal});
  ouvir(window,'resize',()=>mostrarGrafico(indiceGrafico));

  function mover(i) {
    const { serie } = modelo;
    modelo.indice = (i + serie.length) % serie.length;
    const d = serie[modelo.indice];
    animacao?.mover(!tocando);
    obter('input').value = modelo.indice;
    obter('input').setAttribute('aria-valuetext',d.rotulo);
    obter('.rel-leitura').innerHTML = leitura(d);
    if (obter('details')) obter('details div').innerHTML = lista(d);
  }
  function reproduzir() {
    clearInterval(timer);
    const botao = obter('[data-rel="tocar"]');
    const rodando = tocando && !botao.disabled;
    botao.textContent = rodando ? 'Ⅱ' : '▶';
    botao.setAttribute('aria-label',rodando ? 'Pausar' : 'Reproduzir');
    const mostrar = visivel && !document.hidden;
    animacao?.tocar(rodando && mostrar);
    el.classList.toggle('parado', !rodando || !mostrar);
    if (!rodando || !mostrar || modelo.ativos.length < 2) return;
    timer = setInterval(() => {
      const { ativos, indice } = modelo;
      mover(ativos.find(i => i>indice) ?? ativos[0]);
    }, 3200);
  }
  function selecionar(i) {
    tocando = false;
    reproduzir();
    mover(i);
  }
  function filtrar(seletor) {
    animacao?.parar();
    modelo = dados(hist);
    el.innerHTML = corpo(hist,modelo);
    animacao = animarPaineis(el,modelo,selecionar);
    mostrarGrafico(indiceGrafico);
    obter(seletor).focus({preventScroll:true});
    reproduzir();
  }
  ouvir(el,'change', ev=>{
    if (ev.target.tagName !== 'SELECT') return;
    filtro = ev.target.value;
    filtrar('select');
  });
  ouvir(el,'input', ev=>{
    if (ev.target.type === 'range') selecionar(+ev.target.value);
  });
  ouvir(el,'click', ev=>{
    const alvo = ev.target.closest('[data-janela],[data-indice],[data-rel],[data-grafico],summary');
    if (!alvo) return;
    const a = alvo.dataset;
    if (a.grafico != null) {
      mostrarGrafico(+a.grafico,true);
    } else if (a.janela) {
      janela = +a.janela;
      filtrar('.rel-janelas [aria-pressed=true]');
    } else if (a.indice != null) selecionar(+a.indice);
    else if (a.rel === 'antes' || a.rel === 'depois') selecionar(modelo.indice + (a.rel === 'antes' ? -1 : 1));
    else {
      tocando = a.rel === 'tocar' && !tocando;
      reproduzir();
    }
  });
  ouvir(document,'visibilitychange',reproduzir);
  let obs;
  if ('IntersectionObserver' in globalThis) {
    obs = new IntersectionObserver(([entrada]) => { visivel = entrada.isIntersecting; reproduzir(); });
    obs.observe(el);
  }
  desligar = () => { abort.abort(); clearInterval(timer); animacao?.parar(); obs?.disconnect(); el.classList.add('parado'); };
  reproduzir();
}
