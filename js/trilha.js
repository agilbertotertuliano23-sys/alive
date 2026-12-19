// Um mapa por semana, com o percurso completo ligando as semanas da carreira.
import * as K from './carreiras.js';
import { fmtDist, fmtTempo } from './calc.js';
import { estado } from './estado.js';
import { estrada, pontosDaSemana } from './estrada.js';
import { PAISAGENS } from './cenarios.js';
import { visor } from './cidade/elemento.js';

const km = v => String(v).replace('.', ',') + ' km';
const seta = d => `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const marca = `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19"><path d="M4 12l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const bandeira = `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19"><path d="M5 21V3h14l-3 5 3 5H5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;

export function chamadaMapa() {
  return `<a href="#contrato" class="trilha-acesso">
    <img src="assets/cidade/centro.png" alt="">
    <span><small>Carreiras</small>Explorar o mapa</span>${seta(1)}
  </a>`;
}

export function dadosTrilha(escolha, data = new Date()) {
  const ct = estado.contrato;
  const c = K.carreira((ct || escolha).carreiraId);
  const semanas = ct ? K.semanasDoContrato(ct, estado.historico) :
    Array.from({ length: c.semanas }, (_, n) => ({
      n, fase: K.fase(n, c.semanas),
      sessoes: K.planoSemana(c, n, escolha.porSemana).map((s,i) => ({ ...s, dia: escolha.dias[i] })),
    }));
  const atual = ct ? Math.min(K.semanaAtual(ct, data), semanas.length - 1) : 0;
  const sessoes = semanas.flatMap(sem => sem.sessoes);
  return { semanas, atual, previa: !ct, modelo: K.CARREIRAS.indexOf(c), feitas: sessoes.filter(s => s.feita).length, total: sessoes.length };
}

function controles(sem, total) {
  const n = sem.n;
  return `<header class="trilha-cab">
    <button data-semana="${n-1}" aria-label="Semana anterior" ${n === 0 ? 'disabled' : ''}>${seta(-1)}</button>
    <div><b>Semana ${n+1} <small>de ${total}</small></b>
      <span>${sem.fase} · ${PAISAGENS[sem.fase].nome}</span></div>
    <button data-semana="${n+1}" aria-label="Próxima semana" ${n === total-1 ? 'disabled' : ''}>${seta(1)}</button>
  </header>`;
}

function ponto(s, i, p, agora, selecionado, passada) {
  const classe = s.feita ? 'feita' : agora === i ? 'agora' : passada ? 'perdida' : 'trancada';
  const dia = K.NOME_DIA[s.dia] || 'Dia ' + (i + 1);
  const estadoPonto = s.feita ? 'concluído' : i === agora ? 'próximo treino' : passada ? 'não realizado' : 'planejado';
  return `<button class="no ${classe}" type="button" data-ponto="${i}" aria-pressed="${selecionado === i}"
    aria-label="${dia}, ${s.nome}, ${km(s.km)}, ${estadoPonto}" style="left:${p.x/3.6}%;top:${p.y/4.3}%">
    <span>${s.feita ? marca : s.tipo === 'prova' ? bandeira : passada ? '–' : i+1}</span>
    <b class="${p.x < 180 ? 'esquerda' : 'direita'}"><small>${dia}</small>${km(s.km)}</b>
  </button>`;
}

function ficha(sem, i, dados) {
  const s = sem.sessoes[i];
  const dia = K.NOME_DIA[s.dia] || 'Dia ' + (i + 1);
  const atual = sem.n === dados.atual;
  const rotulo = s.feita ? 'Concluído' : dados.previa ? 'Prévia' : atual ? 'Nesta semana' :
    sem.n > dados.atual ? 'Em breve' : 'Não realizado';
  const feito = s.feita?.resumo;
  const detalhe = feito ? `${fmtDist(feito.dist)} em ${fmtTempo(feito.movimento)}` : s.como;
  let acao = '';
  if (dados.previa) acao = '<button type="button" data-ver-plano>Escolher carreira</button>';
  else if (s.feita) acao = `<a href="#volta/s/${s.feita.id}">Ver sessão</a>`;
  else if (atual && !dados.previa) acao = `<button type="button" data-treinar="${i}">Correr</button>`;
  else acao = `<button type="button" data-semana="${dados.atual}">Voltar à atual</button>`;
  return `<div class="trilha-ficha" aria-live="polite"><div>
    <small>${dia} · ${rotulo}</small><strong>${s.nome} · ${km(s.km)}</strong>
    <span>${detalhe}</span></div>${acao}</div>`;
}

function mapaSemana(dados, n, indice, id) {
  const { semanas, atual, previa } = dados;
  const sem = semanas[n];
  const aqui = n === atual && !previa;
  const agora = aqui ? sem.sessoes.findIndex(s => !s.feita) : -1;
  const atleta = previa ? (indice ?? 0) : !aqui ? -1 : agora < 0 ? sem.sessoes.length - 1 : agora;
  const selecionado = indice ?? (atleta < 0 ? 0 : atleta);
  const pontos = pontosDaSemana(sem);
  const prova = sem.sessoes.at(-1).tipo === 'prova';
  const rotulo = previa ? 'Prévia' : sem.cumprida ? 'Semana cumprida' : prova ? 'Semana da prova' :
    aqui ? 'Você está aqui' : n > atual ? 'Em breve' : 'Semana encerrada';
  return `${controles(sem, semanas.length)}
    <div class="trilha-cena">
      ${estrada(sem,pontos,previa ? atleta : agora,atleta,id)}
      ${visor(dados,n,atleta)}
      <div class="trilha-status">${sem.cumprida ? marca : prova ? bandeira : ''}${rotulo}</div>
      ${sem.sessoes.map((s,i) => ponto(s,i,pontos[i],agora,selecionado,n < atual)).join('')}
    </div>
    ${ficha(sem,selecionado,dados)}`;
}
function percurso(dados, n) {
  const { semanas, atual, feitas, total, previa } = dados;
  const altura = Math.ceil(semanas.length/3)*92 + 10;
  const pontos = semanas.map(({n}) => ({
    x: [55,180,305,305,180,55][n%6], y: Math.floor(n/3)*92 + [43,36,43,43,50,43][n%6],
  }));
  const linhas = pontos.slice(1).map((b,i) => {
    const a = pontos[i], x = (a.x+b.x)/2, dx = a.x === b.x ? (x < 180 ? -49 : 49) : 0;
    const d = `M${a.x} ${a.y} C${x+dx} ${a.y} ${x+dx} ${b.y} ${b.x} ${b.y}`;
    return `<path d="${d}" class="${semanas[i].cumprida ? 'ligada' : 'pendente'}"/>`;
  }).join('');
  return `<section class="trilha-geral">
    <div class="trilha-total"><h2>O caminho completo</h2><span>${previa ? total + ' treinos' : feitas + '/' + total + ' treinos'}</span></div>
    <div class="trilha-fases">${Object.keys(PAISAGENS).map(fase => {
      const i = semanas.findIndex(s => s.fase === fase);
      const foto = { Base:'orla', Construção:'centro', Pico:'serra', Polimento:'estadio' }[fase];
      return i < 0 ? '' : `<button data-semana="${i}" aria-pressed="${semanas[n].fase === fase}">
        <img src="assets/cidade/${foto}.png" loading="lazy" alt="">${fase}</button>`;
    }).join('')}</div>
    <div class="trilha-percurso" style="height:${altura}px">
      <svg viewBox="0 0 360 ${altura}" preserveAspectRatio="none" aria-hidden="true">${linhas}</svg>
      ${semanas.map((sem,i) => {
        const qtd = sem.sessoes.filter(s=>s.feita).length;
        return `<button data-semana="${i}" aria-label="Semana ${i+1}, ${sem.fase}, ${qtd} de ${sem.sessoes.length} treinos concluídos"
          aria-pressed="${i === n}" ${!previa && atual === i ? 'aria-current="step"' : ''}
          style="left:${pontos[i].x/3.6}%;top:${pontos[i].y}px;--parte:${qtd*100/sem.sessoes.length}%">
          <b>${sem.cumprida ? marca : i === semanas.length-1 ? bandeira : i+1}</b>
          <span>${!previa && i === atual ? 'Atual' : i === semanas.length-1 ? 'Prova' : 'Sem. '+(i+1)}</span>
        </button>`;
      }).join('')}
    </div>
  </section>`;
}

export function htmlTrilha(escolha, completo = false, n) {
  const dados = dadosTrilha(escolha);
  const semana = n ?? dados.atual;
  const id = completo ? 'carreira' : 'hoje';
  return `<div class="trilha" data-trilha="${id}" data-indice="${semana}">
    ${completo ? '' : `<div class="trilha-total"><h2>Carreira · ${K.carreira((estado.contrato || escolha).carreiraId).nome}</h2><span>${dados.feitas}/${dados.total} treinos</span></div>`}
    <section class="trilha-semana" aria-label="Mapa da carreira">
      ${mapaSemana(dados, semana, null, id)}
    </section>
    ${completo ? percurso(dados,semana) : '<a class="trilha-tudo" href="#contrato">Abrir meu contrato <span>↗</span></a>'}
  </div>`;
}

export function clicarTrilha(ev, escolha) {
  const b = ev.target.closest('[data-semana], [data-ponto]');
  if (!b) return false;
  const raiz = b.closest('[data-trilha]');
  const n = +raiz.dataset.indice;
  const dados = dadosTrilha(escolha);
  if (b.dataset.ponto != null) {
    const i = +b.dataset.ponto;
    if (dados.previa && !raiz.querySelector('.cidade-ativa')) {
      const sem = dados.semanas[n];
      raiz.querySelector('.trilha-arte').outerHTML = estrada(sem,pontosDaSemana(sem),i,i,raiz.dataset.trilha);
    }
    raiz.querySelectorAll('[data-ponto]').forEach(p => p.setAttribute('aria-pressed', String(p === b)));
    raiz.querySelector('.trilha-ficha').outerHTML = ficha(dados.semanas[n],i,dados);
  } else {
    const destino = +b.dataset.semana;
    if (!dados.semanas[destino]) return true;
    const completo = raiz.dataset.trilha === 'carreira';
    const pai = raiz.parentElement;
    const revelar = !!b.closest('.trilha-geral, .trilha-ficha');
    const direcao = destino > n ? 1 : 0;
    raiz.outerHTML = htmlTrilha(escolha,completo,destino);
    const nova = pai.querySelector('[data-trilha]');
    if (revelar) nova.scrollIntoView({ block:'start', behavior: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    const nav = nova.querySelectorAll('.trilha-cab button');
    const foco = revelar || nav[direcao].disabled ? nova.querySelector('[data-ponto][aria-pressed="true"]') : nav[direcao];
    foco.focus({ preventScroll: true });
  }
  return true;
}
