import { estado, salvar } from './estado.js';
import * as C from './calc.js';
import { ATIVIDADES } from './ui.js';
import { poster, src } from './midia-esportes.js';
import { FONTES, METAS, fontes, metas, escala, nome, novaEscolha, definir, resumo, aplicar } from './preferencias.js';
import { previa } from './previa.js';

const icones = {
  voltar: 'M15 5l-7 7 7 7', proximo: 'M4 12h15m-6-6 6 6-6 6', fechar: 'M6 6l12 12M6 18 18 6',
  abrir: 'M6 9l6 6 6-6', ok: 'M4 12l5 5L20 6', pausa: 'M9 6v12M15 6v12', tocar: 'M7 5l11 7-11 7z',
  voz: 'M11 4 5 9H2v6h3l6 5z M15 9q3 3 0 6m3-9q6 6 0 12', mudo: 'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
  gps: 'M12 22s7-7 7-13a7 7 0 1 0-14 0c0 6 7 13 7 13z M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  esteira: 'M2 18h20v3H2z M18 18l-3-14h6M16 9H8',
  simulacao: 'M3 5l9 7-9 7zM12 5l9 7-9 7z',
  distancia: 'M4 21v-18M4 4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
  tempo: 'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 14l3-4M10 2h4m4 5 2-2',
  plano: 'M2 17h4l4-12 4 15 3-10 2 7h3',
  treino: 'M4 19V9m5 10V4m5 15V13m5 6V6',
};
const ico = id => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icones[id]}"/></svg>`;
const foto = id => `<img src="${poster(id + '-capa')}" alt="">`;
const botao = (chave, id, texto, valor = e[chave]) => `<button data-campo="${chave}" data-opcao="${id}" aria-pressed="${id === valor}">${texto}</button>`;
const grupo = (rotulo, opcoes) => `<div class="pre-opcoes" role="group" aria-label="${rotulo}">${opcoes.join('')}</div>`;
let raiz, e, etapa, pausado;
const el = sel => raiz.querySelector(sel);

function seletores() {
  return `<button class="pre-seletor" data-lista="atividade" aria-haspopup="dialog">${foto(e.atividade)}
    <span><small>Quero praticar</small>${nome(e.atividade)}</span>${ico('abrir')}</button>
    <button class="pre-seletor" data-lista="fonte" aria-haspopup="dialog">${ico(e.fonte)}
    <span><small>Como medir</small>${FONTES[e.fonte]}</span>${ico('abrir')}</button>`;
}

function abrirLista(chave) {
  const d = el('dialog');
  const esporte = chave === 'atividade';
  const opcoes = esporte ? ATIVIDADES.map(a => a.id) : fontes(e.atividade);
  d.innerHTML = `<header><h2 id="pre-lista">${esporte ? 'Modalidade' : 'Como medir'}</h2>
    <button data-fechar aria-label="Fechar">${ico('fechar')}</button></header>
    ${opcoes.map(id => botao(chave, id, `${esporte ? foto(id) : ico(id)}<span>${esporte ? nome(id) : FONTES[id]}</span>${ico('ok')}`)).join('')}`;
  d.showModal();
  d.querySelector('[aria-pressed="true"]').focus();
}

function objetivos() {
  return `<div class="pre-metas">${metas(e.atividade).map(id =>
    botao('meta', id, `${ico(id)}<b>${METAS[id][0]}</b><small>${METAS[id][1]}</small>${ico('ok')}`)).join('')}</div>`;
}

function faixa(chave, rotulo, min, max, passo, valor, texto) {
  return `<label class="pre-faixa">${rotulo}<output>${texto}</output>
    <input aria-label="${rotulo}" type="range" name="${chave}" min="${min}" max="${max}" step="${passo}" value="${valor}"
      aria-valuetext="${texto}" style="--nivel:${100 * (valor-min)/(max-min)}%"></label>`;
}
function valorFaixa() {
  if (e.meta === 'plano') return C.fmtRitmo(C.ritmo(e.plano.dist_m, e.plano.tempoAlvo_s)) + '/km';
  return resumo(e)[0];
}

function ajustes() {
  if (e.meta === 'treino') return `<div class="pre-treinos">${C.TREINOS.map(t => botao('treinoId', t.id, t.nome)).join('')}</div>`;
  if (e.meta === 'plano') {
    const p = e.plano, ritmo = Math.round(C.ritmo(p.dist_m, p.tempoAlvo_s));
    return grupo('Distância da prova', [[5000, '5 km'], [10000, '10 km'], [21097.5, 'Meia'], [42195, 'Maratona']]
      .map(([m, txt]) => botao('dist_m', m, txt, p.dist_m))) +
      faixa('ritmo', 'Ritmo médio', Math.min(150, ritmo), Math.max(720, ritmo), 1, ritmo, valorFaixa()) +
      grupo('Relevo simulado', Object.entries(C.PERFIS).map(([id, v]) => botao('perfil', id, v.nome, p.perfil)));
  }
  if (e.meta === 'tempo') return faixa('minutos', 'Duração', 5, 180, 5, e.minutos, valorFaixa()) +
    grupo('Durações', [15, 30, 45, 60].map(m => botao('minutos', m, m + ' min')));
  const [max, passo] = escala(e.atividade);
  const valores = { natacao: [500, 1000, 2000], ciclismo: [10e3, 20e3, 50e3] }[e.atividade] || [3000, 5000, 10000];
  return faixa('metros', 'Distância', 0, max, passo, e.metros, valorFaixa()) +
    grupo('Distâncias', [0, ...valores].map(m => botao('metros', m, m ? C.fmtDist(m) : 'Livre')));
}

function revisar() {
  return `${previa(e)}<b class="pre-label">Relógio principal</b>
    ${grupo('Relógio principal', [botao('relogio', 'movimento', 'Em movimento'), botao('relogio', 'decorrido', 'Decorrido')])}
    <p class="pre-dica">${e.relogio === 'movimento' ? 'O relógio para nas pausas.' : 'O relógio inclui as pausas.'} Os dois tempos ficam no histórico.</p>
    <button class="pre-voz" data-campo="voz" aria-pressed="${e.voz}">${ico(e.voz ? 'voz' : 'mudo')} Orientação por voz<i></i></button>`;
}

function textos() {
  const meta = {
    plano: ['Qual é o ritmo da prova?', 'Escolha a distância, o ritmo médio e o relevo simulado.'],
    treino: ['Qual treino de hoje?', 'Os ritmos de cada etapa usam sua calibragem.'],
    tempo: ['Quanto tempo você tem?', 'As pausas ficam fora da meta. Você decide quando encerrar.'],
    distancia: ['Até onde vamos?', 'Escolha uma distância ou treine livremente. Você decide quando encerrar.'],
  };
  return [
    ['Vamos treinar?', 'Escolha sua modalidade e monte um treino no seu ritmo.'],
    ['O que você vai treinar?', 'Escolha a modalidade e como registrar a sessão.'],
    ['Qual é o seu objetivo?', 'Escolha o que quer acompanhar durante o treino.'],
    meta[e.meta], ['Seu treino', 'Ajuste o que você quer ver e ouvir na sessão.'],
  ][etapa];
}

function mensagem() {
  if (etapa === 1) return e.fonte === 'simulacao' ? 'Simulação em 10×' : `Vamos de ${nome(e.atividade).toLowerCase()}?`;
  if (etapa === 2) return { distancia: 'Cada metro conta.', tempo: 'No seu tempo.', plano: 'Vamos acertar o ritmo.', treino: 'Uma série por vez.' }[e.meta];
  if (etapa === 3) {
    const [titulo, detalhe] = resumo(e);
    return e.meta === 'treino' ? detalhe : titulo;
  }
  return 'Tudo pronto!';
}

function movimento() {
  const video = el('video');
  const id = e.atividade + '-capa';
  if (video.dataset.id !== id) {
    video.dataset.id = id;
    video.poster = poster(id);
    video.src = src(id);
  }
  if (pausado || (etapa === 4 && globalThis.matchMedia?.('(max-width: 899px)').matches)) video.pause();
  else video.play()?.catch(() => {});
  const b = el('[data-movimento]');
  b.innerHTML = ico(pausado ? 'tocar' : 'pausa');
  b.setAttribute('aria-label', pausado ? 'Reproduzir vídeo' : 'Pausar vídeo');
}

function desenhar(foco) {
  const [titulo, descricao] = textos();
  raiz.dataset.passo = etapa;
  const barra = el('.pre-topo');
  barra.querySelector('div').innerHTML = etapa ? `<button data-voltar aria-label="Voltar">${ico('voltar')}</button>
    <span class="pre-passos" aria-hidden="true">${[1,2,3,4].map(n => `<i class="${n <= etapa ? 'aceso' : ''}"></i>`).join('')}</span>
    <small>${etapa} de 4</small>` : '<span class="pre-marca">alive<i>.</i></span>';
  el('.pre-fala').textContent = etapa ? mensagem() : '';
  const conteudo = [() => '', seletores, objetivos, ajustes, revisar][etapa]();
  const anterior = el('.pre-painel').dataset.etapa;
  el('.pre-painel').dataset.etapa = etapa;
  el('.pre-painel').innerHTML = `<div class="pre-conteudo">
    <h1 tabindex="-1">${titulo}</h1><p>${descricao}</p>${conteudo}</div>
    <footer><button class="pre-cta" data-avancar>${etapa === 4 ? 'Salvar e ir para Hoje' : etapa ? 'Continuar' : 'Montar meu treino'}${ico('proximo')}</button>
    ${!etapa ? '<button data-sair>Ir direto para Hoje</button>' : ''}</footer>`;
  if (anterior !== String(etapa)) {
    if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      el('.pre-conteudo').animate?.([{ opacity: .1, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 310 });
    window.scrollTo(0, 0);
  }
  el(foco || 'h1')?.focus({ preventScroll: true });
  movimento();
}

function finalizar(confirmado) {
  if (confirmado) {
    estado.preferencia = structuredClone(e);
    aplicar(e);
  }
  estado.entradaVista = true;
  salvar();
  location.hash = '#inicio';
}

export function montar(no) {
  raiz = no;
  no.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (ev.target === el('dialog') || b?.hasAttribute('data-fechar')) return el('dialog').close();
    if (!b) return;
    const { campo, opcao, lista } = b.dataset;
    if (lista) return abrirLista(lista);
    if (b.hasAttribute('data-movimento')) { pausado = !pausado; return movimento(); }
    if (b.hasAttribute('data-sair')) return finalizar(false);
    if (b.hasAttribute('data-voltar')) {
      if (etapa === 1 && location.hash.startsWith('#preparar/')) { location.hash = '#inicio'; return; }
      etapa--;
    } else if (b.hasAttribute('data-avancar')) {
      if (etapa === 4) return finalizar(true);
      etapa++;
    } else if (campo) {
      const modal = el('dialog').open;
      if (modal) el('dialog').close();
      definir(e, campo, opcao);
      return desenhar(modal ? `[data-lista="${campo}"]` : `[data-campo="${campo}"]${opcao ? `[data-opcao="${opcao}"]` : ''}`);
    } else return;
    desenhar();
  });
  no.addEventListener('input', ev => {
    const i = ev.target;
    if (i.type !== 'range') return;
    definir(e, i.name, i.value);
    i.style.setProperty('--nivel', `${100 * (i.value - i.min) / (i.max - i.min)}%`);
    const txt = valorFaixa();
    el('output').textContent = txt;
    i.setAttribute('aria-valuetext', txt);
    el('.pre-fala').textContent = mensagem();
    raiz.querySelectorAll(`[data-campo="${i.name}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.opcao === i.value));
  });
}

export function render() {
  const pedido = location.hash.split('/')[1];
  const id = ATIVIDADES.find(a => a.id === pedido)?.id;
  etapa = id ? 1 : 0;
  e = novaEscolha(id);
  pausado = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  raiz.innerHTML = `<div class="pre-cena">
    <div class="pre-pista" aria-hidden="true"></div>
    <video muted loop playsinline preload="none" aria-hidden="true"></video>
    <header class="pre-topo"><div></div><button data-movimento></button></header>
    <div class="pre-fala" aria-live="polite"></div>
  </div><div class="pre-painel"></div><dialog class="pre-lista" aria-labelledby="pre-lista"></dialog>`;
  desenhar();
}
export function sair() {
  el('dialog')?.close();
  el('video')?.pause();
  raiz.replaceChildren();
}
