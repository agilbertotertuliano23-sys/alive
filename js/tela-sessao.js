// Alive · gravador da aba Volta: preparo e sessão ao vivo (o histórico e a sessão aberta ficam em tela-volta.js)
import { nome } from './preferencias.js';
import * as C from './calc.js';
import { leitura, registrarVolta, tabelaVoltas } from './cronometro.js';
import { estado, salvar, registrarSessao } from './estado.js';
import { montarItem, amostrar } from './historico.js';
import { abrirConclusao } from './conclusao.js';
import { addPonto, totalPontos } from './rota.js';
import * as ruas from './ruas/ao-vivo.js';
import { desenharMapa } from './mapa.js';
import { htmlGuia, atualizarGuia, ritmarVideo } from './guia.js';
import { MIDIA } from './midia-esportes.js';
import { NOME_INTENSIDADE, NOME_TIPO, $, chips, aoEscolher } from './ui.js';
import { planoAtual, treinoAtual, vmaAtual, esteiraAtual } from './tela-plano.js';
import { pedirPersistencia, limparOrfaos, guardarCorrida, vincularClipes } from './armazem.js';

const ORIGENS = [{ id: 'plano', nome: 'Plano de prova' }, { id: 'treino', nome: 'Treino' }, { id: 'livre', nome: 'Livre' }];
const FONTES = [{ id: 'esteira', nome: 'Esteira' }, { id: 'gps', nome: 'GPS ao ar livre' }, { id: 'simulacao', nome: 'Simulação ×10' }];
const NEUTRA = { fator: 1, velMax: 30, inclMax: 40, inclBase: 0 };

let raiz;
let s = null;          // sessão em andamento
let camera;
export function fecharCamera() { camera?.fechar(); camera = null; }
const comDupla = () => ['corrida','esteira','caminhada'].includes(s?.atividade || estado.atividade);
async function abrirCamera(b, previa=false) {
  if (camera || (!previa && !comDupla())) return;
  b.disabled = true;
  try {
    const { abrir } = await import('./camera/painel.js');
    const teste = previa && await import('./camera/simulador.js');
    if (!b.isConnected || raiz.hidden || camera) return;
    if (teste) {
      if (s) return;
      camera = abrir(teste.simulador(() => {
        fecharCamera();
        if (location.hash === '#volta/simulador') location.hash = '#volta/gravar';
      }));
      return;
    }
    camera = abrir({
      fonte: s?.fonte || estado.fonte, sessao: () => s, iniciar,
      pausar: alternarPausa, encerrar: finalizarAgora, ajustarVel, marcarVolta, fechar: fecharCamera,
    });
  } catch (erro) {
    console.error(erro);
    b.textContent = 'Câmera indisponível · tentar novamente';
  } finally { b.disabled = false; }
}

export function montar(el) {
  raiz = el;
  // o iOS solta a trava de tela quando o app sai da frente; pede de novo na volta
  globalThis.document?.addEventListener?.('visibilitychange', () => { if (s && document.visibilityState === 'visible') pedirTelaAcesa(); });
  aoEscolher(el, 'origem', v => {
    if (v === 'meta') return;
    estado.origem = v; estado.metaCarreira = null; salvar(); renderPreparo();
  });
  aoEscolher(el, 'fonte', v => { estado.fonte = v; salvar(); renderPreparo(); });
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-acao]');
    if (!b) return;
    const acao = b.dataset.acao;
    if (acao === 'camera') abrirCamera(b);
    else if (acao === 'iniciar') iniciar();
    else if (acao === 'pausa') alternarPausa();
    else if (acao === 'proxima') pularEtapa();
    else if (acao === 'encerrar') finalizarAgora();
    else if (acao === 'volta-manual') marcarVolta();
    else if (acao === 'mais') ajustarVel(0.1);
    else if (acao === 'menos') ajustarVel(-0.1);
    else if (acao === 'seguir') { s.seguir = !s.seguir; atualizarVivo(); }
    else if (acao === 'voz') { estado.voz = !estado.voz; salvar(); b.setAttribute('aria-pressed', String(estado.voz)); }
  });
}

// ---------- o que vai ser corrido ----------
function alvoDaSessao() {
  const est = (estado.fonte === 'esteira' || estado.atividade === 'esteira') && estado.fonte !== 'gps' ? esteiraAtual() : NEUTRA;
  if (estado.origem === 'plano') {
    const { parciais } = planoAtual();
    const p = estado.plano;
    return { tipo: 'plano', nome: `${C.fmtDist(p.dist_m)} em ${C.fmtTempo(p.tempoAlvo_s)}`, parciais, dist: p.dist_m, est };
  }
  if (estado.origem === 'treino') {
    const { treino } = treinoAtual();
    return { tipo: 'treino', nome: treino.nome, treinoId: treino.id, plano: C.expandirTreino(treino, vmaAtual(), est), est };
  }
  const vel = C.velIntensidade(vmaAtual(), 'endurance');
  const m = estado.metaCarreira;
  return { tipo: 'livre', nome: m?.nome || 'Sessão livre', pontoCarreira: m?.ponto,
    meta_m: m?.km ? m.km * 1000 : 0, meta_s: m?.segundos || 0, vel, est };
}

// alvo do momento: velocidade real, painel e rótulo
function alvoAgora() {
  const a = s.alvo;
  if (a.tipo === 'treino') {
    const e = a.plano[Math.min(s.reg.etapaIdx, a.plano.length - 1)];
    return { vel: e.vel, painel: e.painel, rotulo: `${NOME_TIPO[e.tipo]} · ${NOME_INTENSIDADE[e.intensidade]}`, e };
  }
  if (a.tipo === 'plano') {
    const i = Math.min(Math.floor(s.reg.dist / 1000), a.parciais.length - 1);
    const p = a.parciais[i];
    return { vel: p.vel, painel: C.painelEsteira(p.vel, p.inclinacao, a.est), rotulo: `Km ${p.n} · trecho em ${C.fmtTempo(p.tempo)}`, p };
  }
  return { vel: a.vel, painel: C.painelEsteira(a.vel, 0, a.est), rotulo: 'Ritmo de endurance' };
}

// ---------- ciclo ----------
function iniciar() {
  if (s) return;
  const alvo = alvoDaSessao();
  if (alvo.tipo === 'plano' && !alvo.parciais.length) return;
  s = {
    alvo, atividade: estado.atividade, relogio: estado.relogio, fonte: estado.fonte, mult: estado.fonte === 'simulacao' ? 10 : 1,
    reg: C.novaSessao(), seguir: true, painelVel: 0, distPainel: 0,
    velReal: 0, ultimo: Date.now(), instante: performance.now(), avisado: new Set(), anuncio: '', inicioMs: Date.now(),
    rota: [], quebrar: false, voltou: 0, aviso: '', desenhados: 0,
    gps: { id: null, ultimo: null, recebido: 0, pendente: 0, vel: 0, erro: '' },
  };
  s.painelVel = alvoAgora().painel.vel;
  pedirPersistencia();                          // pede ao navegador para não apagar a corrida e as filmagens guardadas
  limparOrfaos().catch(() => {});
  if (s.fonte === 'gps') ligarGps();
  pedirTelaAcesa();
  s.timer = setInterval(passo, 250);
  falar(`Começando. ${alvoAgora().rotulo}.`);
  s.amostras = [];
  amostrar(s.amostras, s.reg, true);
  marcarNav(true);
  renderVivo();
  animarRelogio();
}

function animarRelogio() {
  if (!s || !globalThis.requestAnimationFrame) return;
  if (!camera && !raiz.hidden) mostrarTempo();
  s.quadro = requestAnimationFrame(animarRelogio);
}

function mostrarTempo() {
  const [inteiro, cs] = leitura(s).principal.split(',');
  por('decorrido', inteiro);
  por('centesimos', ',' + cs);
}

function passo(comando=false) {
  if (!s) return;
  const agora = Date.now();
  const instante = performance.now();
  const delta = (instante - s.instante) / 1000;
  const parede = (agora - s.ultimo) / 1000;
  const passou = Math.max(0, parede > delta + 10 ? parede : delta);
  // iPhone com a tela apagada congela o app: no GPS vale o tempo real, contado quando chega a leitura nova
  if (s.fonte === 'gps' && passou > 10 && !s.voltou) s.voltou = agora;
  if (!comando && s.voltou && s.gps.recebido < s.voltou && agora - s.voltou < 15000) return;
  const dt = passou * s.mult;
  s.instante = instante;
  s.ultimo = agora;
  const a = s.alvo, reg = s.reg;
  const alvo = alvoAgora();
  let dd = 0;
  if (s.fonte === 'gps') {
    if (s.gps.ultimo && Date.now() - s.gps.ultimo.t > 6000) s.gps.vel = 0;
    s.velReal = s.gps.vel;
    dd = s.gps.pendente; s.gps.pendente = 0;
    if (s.voltou) s.aviso = `O GPS ficou ${C.fmtTempo(dt)} parado (tela apagada ou app fechado). O trecho foi somado em linha reta.`;
    const movimento = s.sensor?.velocidade(s.velReal) ?? s.velReal;
    const r = s.voltou || comando ? null : C.pausaAutomatica(reg, movimento, dt);
    s.voltou = 0;
    if (r === 'pausou') falar('Pausa automática.');
    if (r === 'retomou') falar('Retomando.');
  } else {
    if (s.seguir) s.painelVel = alvo.painel.vel;
    s.velReal = s.painelVel * a.est.fator;
    dd = (s.velReal / 3.6) * dt;
    if (!reg.pausado) s.distPainel += (s.painelVel / 3.6) * dt;
  }
  const eventos = C.avancar(reg, dt, dd, a.tipo === 'treino' ? a.plano : null);
  amostrar(s.amostras, reg);
  for (const ev of eventos) {
    if (ev.tipo === 'parcial') {
      falar(`Quilômetro ${ev.parcial.n}. ${falaTempo(ev.parcial.tempo)}.`);
      renderParciais();
    } else if (ev.tipo === 'etapa') {
      if (ev.fim) { encerrar(); return; }
      const prox = alvoAgora();
      falar(`${prox.rotulo}. ${s.alvo.est === NEUTRA ? '' : `Painel ${falaNum(prox.painel.vel)}, inclinação ${falaNum(prox.painel.incl)}.`}`);
      renderEtapas();
    }
  }
  if (a.tipo === 'plano' && reg.dist >= a.dist) { encerrar(); return; }
  if ((a.meta_s && reg.movimento >= a.meta_s || a.meta_m && reg.dist >= a.meta_m) && !s.avisado.has('meta')) {
    s.avisado.add('meta');
    falar('Meta alcançada. Você pode continuar ou encerrar.');
  }
  anunciarMudanca();
  atualizarVivo();
}

// Aviso antes da próxima troca de alvo (10 s antes).
function anunciarMudanca() {
  const a = s.alvo, reg = s.reg;
  const vel = Math.max(s.velReal, 1) / 3.6;
  let falta = Infinity, chave = '', texto = '';
  if (a.tipo === 'treino' && reg.etapaIdx < a.plano.length - 1) {
    const e = a.plano[reg.etapaIdx], prox = a.plano[reg.etapaIdx + 1];
    falta = e.termino.tipo === 'tempo' ? e.termino.valor - (reg.movimento - reg.etapaIni.t)
      : e.termino.tipo === 'distancia' ? (e.termino.valor - (reg.dist - reg.etapaIni.d)) / vel : Infinity;
    chave = `e${reg.etapaIdx}`;
    texto = `${NOME_TIPO[prox.tipo]} · ${painelTxt(prox.painel, prox.ritmo_s)}`;
  } else if (a.tipo === 'plano') {
    const i = Math.floor(reg.dist / 1000);
    const prox = a.parciais[i + 1];
    if (prox) {
      falta = ((i + 1) * 1000 - reg.dist) / vel;
      chave = `k${i}`;
      const pn = C.painelEsteira(prox.vel, prox.inclinacao, a.est);
      texto = `Km ${prox.n} · ${painelTxt(pn, prox.ritmo)}`;
    }
  }
  if (falta <= 10 && falta > 0 && !reg.pausado) {
    s.anuncio = `Em ${Math.ceil(falta)} s → ${texto}`;
    if (!s.avisado.has(chave)) { s.avisado.add(chave); falar(`Em 10 segundos: ${texto.replace(/·/g, ',')}`); }
  } else s.anuncio = '';
}
function painelTxt(p, ritmo) {
  return s.alvo.est === NEUTRA ? `${C.fmtRitmo(ritmo)}/km` : `${C.fmtNum(p.vel)} km/h · ${C.fmtNum(p.incl)}%`;
}

function finalizarAgora() {
  passo(true);
  if (s) encerrar();
}
function marcarVolta() {
  passo(true);
  if (!s) return;
  const volta = registrarVolta(s.reg);
  if (volta) {
    const box = v('voltas');
    if (box) box.innerHTML = tabelaVoltas(s.reg.voltas);
    falar(`Volta ${volta.n}. ${falaTempo(volta.tempo)}.`);
  }
  return volta;
}
function alternarPausa() {
  passo(true);
  if (!s) return;
  s.quebrar = true;
  if (s.reg.pausado) { C.retomar(s.reg); falar('Retomando.'); }
  else { C.pausar(s.reg, 'manual'); falar('Pausado.'); }
  atualizarVivo();
}
function pularEtapa() {
  if (s.alvo.tipo !== 'treino') return;
  const ev = C.proximaEtapa(s.reg, s.alvo.plano, 'manual');
  if (ev.fim) { encerrar(); return; }
  renderEtapas();
  atualizarVivo();
}
function ajustarVel(d) {
  passo(true);
  if (!s) return;
  s.seguir = false;
  s.painelVel = Math.max(0, Math.min(s.alvo.est.velMax, Math.round((s.painelVel + d) * 10) / 10));
  atualizarVivo();
}

function encerrar() {
  if (!s) return;
  fecharCamera();
  clearInterval(s.timer);
  if (s.quadro != null) cancelAnimationFrame(s.quadro);
  s.sensor?.fechar();
  if (s.gps.id != null) navigator.geolocation.clearWatch(s.gps.id);
  soltarTelaAcesa();
  if (s.reg.pausado) C.retomar(s.reg);
  amostrar(s.amostras, s.reg, true);
  // guarda a sessão inteira antes de resumir: amostras, parciais, séries, pausas e os dois relógios
  const item = montarItem({
    reg: s.reg, alvo: s.alvo, atividade: s.atividade, fonte: s.fonte,
    amostras: s.amostras, distPainel: s.fonte === 'gps' ? 0 : s.distPainel, rota: s.rota,
  });
  const dist = s.reg.dist, inicioMs = s.inicioMs;
  falar(`Sessão encerrada. ${C.fmtNum(dist / 1000, 2).replace(',', ' vírgula ')} quilômetros.`);
  s = null;
  estado.metaCarreira = null;
  marcarNav(false);
  if (dist > 0) {
    registrarSessao(item);
    // cópia completa no aparelho (o histórico solta o percurso se faltar espaço) e as filmagens da corrida passam a ser dela
    guardarCorrida(item).catch(() => {});
    vincularClipes(item.id, inicioMs).catch(() => {});
    location.hash = `#volta/s/${item.id}`;
    abrirConclusao(item, estado.historico, estado.contrato);   // por cima da sessão salva
  } else location.hash = '#volta';
}

// ---------- GPS, voz e tela acesa ----------
function ligarGps() {
  ruas.zerar();
  if (!('geolocation' in navigator)) { s.gps.erro = 'Este navegador não tem GPS.'; return; }
  if (!window.isSecureContext) s.gps.erro = 'O GPS só funciona em https ou em localhost.';
  s.gps.id = navigator.geolocation.watchPosition(pos => {
    if (!s) return;
    const c = pos.coords;
    if (c.accuracy > 30) return;
    const p = { lat: c.latitude, lon: c.longitude, t: pos.timestamp };
    const ant = s.gps.ultimo;
    s.gps.erro = '';
    s.gps.recebido = Date.now();
    if (ant) {
      const d = C.haversine(ant, p), dtp = (p.t - ant.t) / 1000;
      if (dtp > 0) {
        const v = c.speed != null && c.speed >= 0 ? c.speed * 3.6 : (d / dtp) * 3.6;
        s.gps.vel = v;
        if (v >= 1 && v < 45) s.gps.pendente += d;   // parado, o GPS treme: não conta
      }
    }
    if (s.reg.pausado || (ant && p.t - ant.t > 15000)) s.quebrar = true;
    if (s.quebrar) ruas.interromper();
    if (!s.reg.pausado && (!ant || s.gps.vel >= 1) && addPonto(s.rota, p.lat, p.lon, s.quebrar)) {
      s.quebrar = false;
      ruas.ponto(p.lat, p.lon);
      const frase = ruas.anuncio();
      if (frase) falar(frase);
    }
    if (!s.reg.pausado) s.sensor?.rumo?.(c.heading, s.gps.vel);
    s.gps.ultimo = p;
  }, err => {
    if (s) s.gps.erro = err.code === 1
      ? 'Localização bloqueada. No iPhone: Ajustes > Privacidade > Serviços de Localização > Safari.'
      : err.message || 'Sem sinal de GPS.';
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function falar(txt) {
  if (!estado.voz || !('speechSynthesis' in window) || !txt) return;
  try {
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = 'pt-BR'; u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch { /* sem voz */ }
}
const falaNum = n => C.fmtNum(n).replace(',', ' vírgula ').replace(' vírgula 0', '');
function falaTempo(seg) {
  const m = Math.floor(seg / 60), x = Math.round(seg % 60);
  return `${m} minuto${m === 1 ? '' : 's'}${x ? ` e ${x}` : ''}`;
}
let trava = null;
async function pedirTelaAcesa() { try { trava = await navigator.wakeLock?.request('screen'); } catch { trava = null; } }
function soltarTelaAcesa() { try { trava?.release(); } catch { /* nada */ } trava = null; }
function marcarNav(vivo) { const d = document.querySelector('.nav-vivo'); if (d) d.hidden = !vivo; }

// ---------- telas ----------
export const ativo = () => !!s;

export function renderPreparo(previa=false) {
  const a = alvoDaSessao();
  const meta = a.meta_s || a.meta_m;
  const opcoes = ['ciclismo', 'natacao'].includes(estado.atividade) && a.tipo === 'livre'
    ? ORIGENS.filter(o => o.id === 'livre') : [...ORIGENS];
  if (meta) opcoes.unshift({ id: 'meta', nome: a.meta_s ? 'Tempo' : 'Distância' });
  let detalhe = '';
  if (a.tipo === 'plano') {
    detalhe = `${a.parciais.length} parciais · ritmo médio ${C.fmtRitmo(C.ritmo(estado.plano.dist_m, estado.plano.tempoAlvo_s))}/km · relevo ${C.PERFIS[estado.plano.perfil].nome.toLowerCase()}`;
  } else if (a.tipo === 'treino') {
    const r = C.resumoTreino(a.plano);
    detalhe = `${r.etapas} etapas · cerca de ${C.fmtTempo(r.tempo_s)} · ${C.fmtDist(r.dist_m)}`;
  } else if (a.meta_m || a.meta_s) {
    detalhe = `${a.meta_s ? C.fmtTempo(a.meta_s) + ' em movimento' : C.fmtDist(a.meta_m)} · encerre quando quiser`;
  } else detalhe = `Pacer em ${C.fmtRitmo(C.ritmoDeVel(a.vel))}/km, sem fim marcado`;
  raiz.innerHTML = `
    <a class="voltar" href="#volta">← Histórico</a>
    <header class="cab">
      <span class="sobre">Volta · gravar</span>
      <h1 class="titulo">${nome(estado.atividade)}</h1>
      <p class="nota">Relógio principal em ${estado.relogio === 'movimento' ? 'tempo de movimento' : 'tempo decorrido'}. As pausas e as parciais ficam no histórico.</p>
    </header>
    <div class="grade duas">
      <div class="cartao">
        <h2>Seu treino</h2>
        ${chips('origem', opcoes, meta ? 'meta' : estado.origem, 'peq')}
        <div class="explica"><b>${a.nome}</b><br>${detalhe}</div>
        <h2 style="margin-top:18px">Como medir</h2>
        ${chips('fonte', FONTES, estado.fonte, 'peq')}
        <p class="nota">${{
          esteira: 'Você ajusta a esteira na mão; o app diz o número do painel e avisa 10 s antes de cada troca.',
          gps: 'Distância e percurso pelo GPS, com pausa automática. No iPhone, deixe o app aberto e a tela ligada.',
          simulacao: 'Roda o relógio 10 vezes mais rápido para você ver o fluxo inteiro.',
        }[estado.fonte]}</p>
        ${comDupla() ? '<button type="button" class="dupla-entrada" data-acao="camera"><b>Correr com Mordecai e Rigby</b><span>Abrir câmera ↗</span></button>' : ''}
        <a href="#volta/simulador" class="dupla-teste">Testar simulador sem salvar a corrida →</a>
        <div class="acoes" style="margin-top:16px">
          <button class="chip" type="button" data-acao="voz" aria-pressed="${estado.voz}">Voz</button>
          <button class="btn prim" type="button" data-acao="iniciar">Iniciar</button>
        </div>
      </div>
      <div class="pilha"><div class="cartao"><h2>O que fica guardado</h2>
        <ul class="leitura">
          <li><b>Os dois relógios:</b> tempo em movimento e tempo decorrido, com cada pausa e o motivo dela.</li>
          <li><b>Parciais por km</b>, com o instante estimado entre duas leituras, e a comparação com o plano.</li>
          <li><b>Séries</b> na ordem, com repetição, alvo e o que fez cada etapa terminar.</li>
          <li><b>Melhores esforços</b> de 400 m à maratona, que entram no ranking e viram recorde sozinhos.</li>
        </ul>
        <a class="btn larga" href="#volta">Ver histórico</a></div></div>
    </div>`;
  if (previa) abrirCamera(raiz.querySelector('.dupla-teste'), true);
}

export function renderVivo() {
  const a = s.alvo;
  const comPainel = s.fonte !== 'gps';
  raiz.innerHTML = `
    <div class="grade duas">
      <div class="painel-vivo">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline">
          <span class="sobre">${a.nome}</span><span class="sobre" data-v="estado"></span>
        </div>
        <div class="anuncio" data-v="anuncio" hidden></div>
        ${htmlGuia(s.fonte === 'gps', (MIDIA[s.atividade] || MIDIA.corrida).capa.id)}
        ${comDupla() ? '<button type="button" class="dupla-entrada" data-acao="camera"><b>Abrir câmera</b><span>Mordecai e Rigby ↗</span></button>' : ''}
        <div class="relogio">
          <span class="sobre">${s.relogio === 'movimento' ? 'Em movimento' : 'Tempo decorrido'}</span>
          <span class="grande num" role="timer"><span data-v="decorrido">0:00</span><small data-v="centesimos">,00</small></span>
          <span class="nota" data-v="relogios"></span>
        </div>
        <div class="vivo-linha">
          <div><span class="sobre">Distância</span><div class="v num" data-v="dist"></div></div>
          <div><span class="sobre">Ritmo</span><div class="v num" data-v="ritmo"></div></div>
          <div><span class="sobre">Pacer</span><div class="v num pacer" data-v="pacer"></div></div>
        </div>
        <div class="faixa-etapa">
          <div style="display:flex;justify-content:space-between;gap:8px"><b data-v="rotulo"></b><span class="nota" data-v="resta"></span></div>
          <div class="barra"><i data-v="barra" style="width:0"></i></div>
          <span class="nota" data-v="alvo"></span>
        </div>
        ${comPainel ? `<div>
          <span class="sobre">${a.est === NEUTRA ? 'Velocidade' : 'Painel da esteira'}</span>
          <div class="controle-vel" style="margin-top:6px">
            <button type="button" data-acao="menos" aria-label="Diminuir 0,1 km/h">−</button>
            <div class="meio"><div class="v num" data-v="painel"></div><button class="chip" type="button" data-acao="seguir" data-v="seguir" style="min-height:30px;padding:4px 12px;font-size:12px;margin-top:6px">Seguir o alvo</button></div>
            <button type="button" data-acao="mais" aria-label="Aumentar 0,1 km/h">+</button>
          </div></div>` : '<div class="nota" data-v="gps"></div><div class="onde" data-v="onde"></div><div class="nota" data-v="aviso"></div>'}
        <div class="acoes">
          <button class="btn" type="button" data-acao="pausa" data-v="btnpausa">Pausar</button>
          <button class="btn" type="button" data-acao="volta-manual" data-v="btnvolta">Volta</button>
          ${a.tipo === 'treino' ? '<button class="btn" type="button" data-acao="proxima">Próxima etapa</button>' : ''}
          <button class="btn perigo" type="button" data-acao="encerrar">Encerrar</button>
        </div>
      </div>
      <div class="pilha">
        ${a.tipo === 'treino' ? '<div class="cartao"><h2>Etapas</h2><div class="etapas" id="vivo-etapas"></div></div>' : ''}
        <div data-v="voltas">${tabelaVoltas(s.reg.voltas)}</div>
        <div class="cartao"><h2>Parciais</h2><div id="vivo-parciais"></div></div>
      </div>
    </div>`;
  renderEtapas();
  renderParciais();
  s.desenhados = 0;
  atualizarVivo();
}

function v(nome) { return raiz.querySelector(`[data-v="${nome}"]`); }
function por(nome, txt) { const el = v(nome); if (el && el.textContent !== txt) el.textContent = txt; }

function atualizarVivo() {
  if (!s) return;
  const a = s.alvo, reg = s.reg;
  const alvo = alvoAgora();
  const movimento = s.relogio === 'movimento';
  mostrarTempo();
  const btnVolta = v('btnvolta'); if (btnVolta) btnVolta.disabled = reg.pausado;
  v('decorrido')?.classList.toggle('parado', reg.pausado);
  por('relogios', `${movimento ? 'decorrido' : 'em movimento'} ${C.fmtTempo(movimento ? reg.decorrido : reg.movimento)} · parado ${C.fmtTempo(reg.decorrido - reg.movimento)}`);
  por('estado', reg.pausado ? (reg.pausaAtual?.motivo === 'automatica' ? 'pausa automática' : 'pausado') : s.mult > 1 ? 'simulação ×10' : 'gravando');
  por('dist', C.fmtDist(reg.dist));
  por('ritmo', s.velReal > 1 ? C.fmtRitmo(C.ritmoDeVel(s.velReal)) : '--:--');
  let pacer = '—';
  if (a.tipo === 'plano') {
    const gap = reg.dist - C.posicaoPacer(a.parciais, reg.movimento);
    pacer = `${gap >= 0 ? '+' : '−'}${Math.abs(Math.round(gap))} m`;
  } else if (a.tipo === 'treino' && alvo.e) {
    const gap = (reg.dist - reg.etapaIni.d) - (alvo.e.vel / 3.6) * (reg.movimento - reg.etapaIni.t);
    pacer = `${gap >= 0 ? '+' : '−'}${Math.abs(Math.round(gap))} m`;
  } else if (a.tipo === 'livre') {
    const gap = reg.dist - (a.vel / 3.6) * reg.movimento;
    pacer = `${gap >= 0 ? '+' : '−'}${Math.abs(Math.round(gap))} m`;
  }
  por('pacer', pacer);
  const elP = v('pacer'); if (elP) elP.style.color = pacer.startsWith('−') ? 'var(--warn)' : pacer === '—' ? '' : 'var(--lime)';
  por('rotulo', alvo.rotulo);
  // progresso da etapa ou do km
  let fr = 0, resta = '';
  if (a.tipo === 'treino' && alvo.e) {
    const e = alvo.e;
    if (e.termino.tipo === 'tempo') { const f = reg.movimento - reg.etapaIni.t; fr = f / e.termino.valor; resta = `faltam ${C.fmtTempo(e.termino.valor - f)}`; }
    else if (e.termino.tipo === 'distancia') { const f = reg.dist - reg.etapaIni.d; fr = f / e.termino.valor; resta = `faltam ${C.fmtDist(e.termino.valor - f)}`; }
    resta += ` · ${reg.etapaIdx + 1}/${a.plano.length}`;
  } else if (a.tipo === 'plano') {
    fr = reg.dist / a.dist;
    const i = Math.min(Math.floor(reg.dist / 1000), a.parciais.length - 1);
    resta = `passe no km ${a.parciais[i].n} com ${C.fmtTempo(a.parciais[i].acumulado)}`;
  } else if (a.meta_m || a.meta_s) {
    fr = a.meta_s ? reg.movimento / a.meta_s : reg.dist / a.meta_m;
    resta = fr >= 1 ? 'Meta alcançada' : 'Faltam ' + (a.meta_s ? C.fmtTempo(a.meta_s - reg.movimento) : C.fmtDist(a.meta_m - reg.dist));
  }
  v('barra') && (v('barra').style.width = `${Math.min(100, fr * 100).toFixed(1)}%`);
  por('resta', resta);
  por('alvo', `Alvo ${C.fmtRitmo(C.ritmoDeVel(alvo.vel))}/km · ${C.fmtNum(alvo.vel)} km/h${a.est !== NEUTRA ? ` → painel ${C.fmtNum(alvo.painel.vel)} km/h · ${C.fmtNum(alvo.painel.incl)}%` : ''}`);
  por('painel', `${C.fmtNum(s.painelVel)} km/h`);
  const sg = v('seguir'); if (sg) sg.setAttribute('aria-pressed', String(s.seguir));
  por('btnpausa', reg.pausado ? 'Retomar' : 'Pausar');
  por('gps', s.gps.erro || (s.gps.ultimo ? `GPS ${C.fmtNum(s.gps.vel)} km/h` : 'Procurando GPS…'));
  por('aviso', s.aviso);
  if (s.fonte === 'gps') por('onde', ruas.texto());
  por('gtempo', C.fmtTempo(reg.decorrido));
  ritmarVideo(v('video'), s.velReal, reg.pausado || !!camera);
  atualizarGuia(v('trilho'), passosDoGuia(alvo));
  const mapa = v('mapa'), n = totalPontos(s.rota);
  if (mapa?.clientWidth && n !== s.desenhados) { s.desenhados = n; desenharMapa(mapa, s.rota, { seguir: true }); }
  const an = v('anuncio');
  if (an) { an.hidden = !s.anuncio; if (s.anuncio) por('anuncio', s.anuncio); }
}

// do destino (em cima) até a largada (embaixo)
function passosDoGuia(alvo) {
  const a = s.alvo, reg = s.reg;
  const falta = m => C.fmtDist(Math.max(0, m - reg.dist));
  const km = Math.floor(reg.dist / 1000) + 1;
  let destino = { titulo: 'Sem fim marcado', nota: 'encerre quando quiser' };
  let proximo = { titulo: `Km ${km}`, nota: `em ${falta(km * 1000)}` };
  if (a.tipo === 'plano') destino = { titulo: `Chegada · ${C.fmtDist(a.dist)}`, nota: `faltam ${falta(a.dist)}` };
  else if (a.tipo === 'treino') {
    destino = { titulo: 'Fim do treino', nota: `etapa ${reg.etapaIdx + 1} de ${a.plano.length}` };
    const e = a.plano[reg.etapaIdx + 1];
    proximo = e ? { titulo: NOME_TIPO[e.tipo], nota: `${NOME_INTENSIDADE[e.intensidade]} a ${C.fmtRitmo(e.ritmo_s)}/km` } : { titulo: 'Última etapa', nota: alvo.rotulo };
  } else if (a.meta_s) destino = { titulo: `Meta ${C.fmtTempo(a.meta_s)}`, nota: reg.movimento >= a.meta_s ? 'meta batida' : `faltam ${C.fmtTempo(a.meta_s - reg.movimento)}` };
  else if (a.meta_m) destino = { titulo: `Meta ${C.fmtDist(a.meta_m)}`, nota: reg.dist >= a.meta_m ? 'meta batida' : `faltam ${falta(a.meta_m)}` };
  return [
    destino,
    { ...proximo, forte: true },
    { titulo: s.velReal > 1 ? `${C.fmtRitmo(C.ritmoDeVel(s.velReal))}/km` : 'parado', nota: 'ritmo agora' },
    ...reg.parciais.slice(-1).map(p => ({ titulo: `Km ${p.n}`, nota: C.fmtTempo(p.tempo), feito: true })),
    { titulo: 'Largada', feito: true },
  ];
}

function renderEtapas() {
  const box = $('#vivo-etapas', raiz);
  if (!box || !s || s.alvo.tipo !== 'treino') return;
  const idx = s.reg.etapaIdx;
  box.innerHTML = s.alvo.plano.map(e => `
    <div class="etapa t-${e.tipo}${e.i < idx ? ' feita' : ''}${e.i === idx ? ' agora' : ''}">
      <span class="i">${e.i + 1}</span>
      <span><b>${NOME_TIPO[e.tipo]}</b> <span class="nota">${NOME_INTENSIDADE[e.intensidade]}</span></span>
      <span class="alvo">${e.termino.tipo === 'tempo' ? C.fmtTempo(e.termino.valor) : C.fmtDist(e.termino.valor)}</span>
    </div>`).join('');
  box.querySelector('.agora')?.scrollIntoView({ block: 'nearest' });
}

function tabelaParciais(parciais, planejadas) {
  if (!parciais.length) return '<p class="nota">A primeira parcial fecha no km 1.</p>';
  return `<div class="tabela-rola"><table>
    <thead><tr><th>Km</th><th class="n">Trecho</th><th class="n">Passagem</th><th class="n">Ritmo</th>${planejadas ? '<th class="n">vs plano</th>' : ''}</tr></thead>
    <tbody>${parciais.map(p => {
      const pl = planejadas?.[p.n - 1];
      const d = pl ? p.tempo - pl.tempo : null;
      return `<tr><td><b>${p.n}</b></td><td class="n">${C.fmtTempo(p.tempo)}</td><td class="n">${C.fmtTempo(p.acumulado)}</td><td class="n">${C.fmtRitmo(C.ritmo(1000, p.tempo))}</td>
        ${planejadas ? `<td class="n ${d > 0.5 ? 'mais' : d < -0.5 ? 'menos' : ''}">${d == null ? '' : `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(Math.round(d))} s`}</td>` : ''}</tr>`;
    }).join('')}</tbody></table></div>`;
}
function renderParciais() {
  const box = $('#vivo-parciais', raiz);
  if (!box || !s) return;
  box.innerHTML = tabelaParciais(s.reg.parciais, s.alvo.tipo === 'plano' ? s.alvo.parciais : null);
}
