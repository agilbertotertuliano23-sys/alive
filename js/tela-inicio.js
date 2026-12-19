// Alive · tela de entrada: modalidades ao vivo, periodização, desempenho da semana e contrato
import { htmlPeriodizacao, montarCalendario } from './periodizacao.js';
import * as K from './carreiras.js';
import * as C from './calc.js';
import { estado, salvar } from './estado.js';
import { htmlPalco, aoClicarPalco, ligarPalco, modoAtual, selecionar } from './palco.js';
import { htmlPerformance } from './performance.js';
import { htmlContrato, aoClicar } from './contrato.js';
import { chamadaMapa } from './trilha.js';
import { abrirVoo } from './voo.js';
import { CIDADE } from './cidade.js';

import { aplicar, fontes } from './preferencias.js';

let raiz, observador;

export function montar(el) {
  raiz = el;
  montarCalendario(el);
  el.addEventListener('click', ev => {
    if (aoClicarPalco(ev, raiz)) return;
    if (ev.target.closest('[data-acao="iniciar-modo"]')) return iniciarModo();
    if (ev.target.closest('[data-acao="voar-cidade"]')) return abrirVoo();
    if (ev.target.closest('[data-acao="maquete"]')) return void import('./regiao/maquete.js').then(m => m.abrirMaquete());
    if (aoClicar(ev)) render(true);
  });
}

export function render(manter = false) {
  const y = manter ? globalThis.scrollY : null;
  if (!manter && estado.preferencia) selecionar(estado.preferencia.atividade);
  const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  raiz.innerHTML = `<div class="hoje-principal">
    <header class="hoje-topo"><h1>Hoje</h1><a href="#preparar">Guia de treino <span>↗</span></a></header>
    ${htmlPalco(dadosPalco())}</div>
    <div class="hoje-rotina">
      <header class="hoje-data">${data}</header>
      ${estado.contrato ? htmlContrato() : chamadaMapa()}
      ${htmlCidade()}
      ${htmlSemana()}${htmlPeriodizacao()}
      ${estado.contrato ? '' : htmlContrato()}
    </div>`;
  ligarPalco(raiz);
  observar();
  if (y != null) globalThis.scrollTo?.(0, y);
}

function dadosPalco() {
  const meta = estado.contrato?.porSemana || 2;
  const q = K.sequencia(estado.historico, meta);
  const sem = K.semanaEmKm(estado.historico);
  return [{ v: C.fmtNum(sem.km), rot: 'km na semana' }, { v: `${q.nesta}/${meta}`, rot: 'sessões' }, { v: q.semanas, rot: 'semanas seguidas' }];
}

const htmlCidade = () => `<section class="bloco cidade-voo">
  <span class="rotulo">Sobrevoo 3D · ${CIDADE.uf}</span>
  <h2 class="cartaz pequeno">${CIDADE.nome}</h2>
  <button type="button" class="botao-cartaz" data-acao="maquete">Maquete da região</button>
  <button type="button" class="pilula" data-acao="voar-cidade">Sobrevoar no satélite</button>
</section>`;

function iniciarModo() {
  const id = modoAtual();
  if (estado.preferencia?.atividade === id) aplicar({ ...estado.preferencia, voz: estado.voz });
  else {
    estado.atividade = id;
    estado.metaCarreira = null;
    estado.origem = 'livre';
    if (!fontes(id).includes(estado.fonte)) estado.fonte = fontes(id)[0];
  }
  salvar();
  location.hash = '#volta/gravar';
}

function htmlSemana() {
  const s = K.semanaEmKm(estado.historico);
  return `<section class="bloco">${htmlPerformance({
    titulo: 'Sua semana',
    foto: (estado.preferencia?.atividade || estado.atividade) + '-capa',
    numeros: [{ v: C.fmtNum(s.km), rot: 'km' }, { v: C.fmtTempo(s.tempo), rot: 'em movimento' }, { v: s.sessoes, rot: 'sessões' }],
    pontos: s.dias.map((v, i) => ({ v, rot: K.NOME_DIA[i], txt: v ? C.fmtNum(v) : '' })),
    destaque: s.hoje,
  })}</section>`;
}

// vídeo fora da tela fica parado, para poupar memória e bateria no celular
function observar() {
  observador?.disconnect();
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    for (const v of raiz.querySelectorAll('video')) v.pause();
    return;
  }
  if (!('IntersectionObserver' in globalThis)) { raiz.querySelector('video')?.play?.()?.catch?.(() => {}); return; }
  observador = new IntersectionObserver(es => {
    for (const e of es) { if (e.isIntersecting) e.target.play?.()?.catch?.(() => {}); else e.target.pause?.(); }
  }, { threshold: 0.2 });
  for (const v of raiz.querySelectorAll('video')) observador.observe(v);
}

export function sair() {
  observador?.disconnect();
  raiz.querySelector('.cal-folha[open]')?.close();
}
