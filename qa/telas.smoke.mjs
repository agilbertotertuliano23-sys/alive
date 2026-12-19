// node qa/telas.smoke.mjs — monta as telas com um DOM mínimo e roda sessões simuladas pelos mesmos cliques da interface
import assert from 'node:assert/strict';

// ---------- DOM mínimo ----------
const html = [];
class El {
  constructor(sel) { this.sel = sel; this._h = ''; this.ouv = {}; this.dataset = {}; this.style = {}; this.hidden = false; this.textContent = ''; this.value = ''; this.classList = { toggle() {}, add() {} }; }
  set innerHTML(v) { this._h = v; html.push(v); }
  get innerHTML() { return this._h; }
  querySelector(sel) { return el(sel); }
  querySelectorAll() { return []; }
  focus() {} play() {} pause() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  addEventListener(t, fn) { (this.ouv[t] ||= []).push(fn); }
  setAttribute() {} removeAttribute() {} scrollIntoView() {} closest() { return null; }
}
const cache = new Map();
const el = sel => { if (!cache.has(sel)) cache.set(sel, new El(sel)); return cache.get(sel); };
const mem = new Map();
let T = 0, tick = null;
Object.assign(globalThis, {
  document: { querySelector: el, querySelectorAll: () => [] },
  localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) },
  location: { hash: '' },
  window: { isSecureContext: true, scrollTo() {}, addEventListener() {} },
  setInterval: fn => { tick = fn; return 1; },
  clearInterval: () => { tick = null; },
});
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
Date.now = () => T; // o gravador usa o relógio de parede (segue contando com o iPhone suspenso)

const { estado } = await import('../js/estado.js');
const calibrar = await import('../js/tela-calibrar.js');
const plano = await import('../js/tela-plano.js');
const volta = await import('../js/tela-volta.js');
const H = await import('../js/historico.js');

const clicar = (raiz, { acao, grupo, valor, id }) => {
  const alvo = { dataset: acao ? { acao, id } : { valor }, setAttribute() {}, classList: { add() {} }, textContent: '' };
  const ev = { target: { closest: sel => (acao && sel === '[data-acao]') || (grupo && sel.includes(`"${grupo}"`)) ? alvo : null } };
  for (const fn of raiz.ouv.click || []) fn(ev);
};
const ultimo = () => html.at(-1);
const limpo = (txt, onde) => {
  const m = txt.match(/.{0,60}(undefined|NaN|\[object|--:--\/km).{0,40}/);
  assert.ok(!m, `${onde}: ${m?.[0]}`);
};
let ok = 0;
const caso = (nome, fn) => { fn(); ok++; console.log('✓', nome); };

// ---------- calibrar ----------
const rC = new El('cal');
calibrar.montar(rC);
caso('calibrar: categorias com vídeo de frente e cada categoria aberta com as variações', () => {
  location.hash = '#impulso'; calibrar.render();
  const cats = ultimo();
  limpo(cats, 'categorias');
  for (const a of ['corrida', 'esteira', 'caminhada', 'ciclismo', 'natacao']) {
    assert.ok(cats.includes(`href="#impulso/${a}"`) && cats.includes(`assets/videos/${a}-capa.mp4`), `categoria ${a}`);
  }
  for (const a of ['corrida', 'esteira', 'caminhada', 'ciclismo', 'natacao']) {
    location.hash = `#impulso/${a}`; calibrar.render();
    assert.equal(estado.atividade, a);
    const tela = html.slice(-2).join('');
    assert.ok(tela.includes(`${a}-capa.mp4`) && tela.includes(`${a}-2.mp4`) && tela.includes(`${a}-3.mp4`), `vídeos de ${a}`);
    limpo(tela, a);
  }
  location.hash = '#impulso/corrida'; calibrar.render();
  clicar(rC, { grupo: 'teste', valor: 'vma' });
  assert.equal(estado.corrida.teste.tipo, 'vma');
  clicar(rC, { grupo: 'teste', valor: 'prova' });
});

// ---------- plano ----------
const rP = new El('plano');
plano.montar(rP);
caso('plano: prova em todos os relevos/estratégias e treinos, com e sem esteira', () => {
  for (const a of ['corrida', 'esteira']) {
    estado.atividade = a;
    estado.modoPlano = 'prova';
    for (const p of ['plano', 'ondulado', 'montanhoso']) for (const e of ['esforco', 'uniforme', 'negativa']) {
      clicar(rP, { grupo: 'perfil', valor: p });
      clicar(rP, { grupo: 'estrategia', valor: e });
      limpo(ultimo(), `${a}/${p}/${e}`);
    }
    clicar(rP, { grupo: 'modo', valor: 'treino' });
    for (const t of ['rodagem', 'limiar', 'vo2', 'tiros', 'subidas', 'teste5k']) {
      estado.treinoId = t; plano.render();
      limpo(ultimo(), `${a}/treino ${t}`);
    }
    clicar(rP, { grupo: 'modo', valor: 'prova' });
  }
  estado.atividade = 'ciclismo'; plano.render();
  assert.ok(ultimo().includes('valem para corrida'));
});

// ---------- volta: gravar e abrir ----------
const rV = new El('volta');
volta.montar(rV);
const rodar = (maxTicks) => { let n = 0; while (tick && n < maxTicks) { T += 250; tick(); n++; } return n; };
const abrirSessaoGravada = () => {
  assert.match(location.hash, /^#volta\/s\//, 'ao encerrar abre a sessão');
  volta.render();
  return estado.historico.find(h => h.id === location.hash.split('/')[2]);
};

caso('histórico vazio oferece gravar ou carregar exemplo', () => {
  location.hash = '#volta'; volta.render();
  assert.ok(ultimo().includes('Nenhuma sessão ainda') && ultimo().includes('Carregar exemplo'));
});

caso('gravar plano 10 km / 50 min (simulação) → abre a sessão com parciais, plano e esforços', () => {
  estado.atividade = 'esteira';
  estado.plano = { dist_m: 10000, tempoAlvo_s: 3000, perfil: 'ondulado', estrategia: 'esforco' };
  estado.origem = 'plano'; estado.fonte = 'simulacao';
  location.hash = '#volta/gravar'; volta.render();
  assert.ok(ultimo().includes('O que fica guardado'));
  clicar(rV, { acao: 'iniciar' });
  rodar(5000);
  assert.equal(tick, null, 'terminou sozinha');
  const h = abrirSessaoGravada();
  assert.equal(h.parciais.length, 10);
  assert.ok(Math.abs(h.resumo.movimento - 3000) < 15, `movimento ${h.resumo.movimento}`);
  assert.ok(h.amostras.length > 250, `${h.amostras.length} amostras`);
  assert.ok(h.esforcos[5000] && h.esforcos[10000]);
  const tela = ultimo();
  assert.ok(tela.includes('Parciais por km') && tela.includes('Passagem plan.') && tela.includes('Melhores esforços'));
  assert.ok(tela.includes('Recorde'), 'primeira sessão vira recorde');
  limpo(tela, 'sessão de plano');
});

caso('gravar treino VO2 com pausa → séries, motivo da troca e dois ritmos', () => {
  estado.atividade = 'corrida'; estado.origem = 'treino'; estado.treinoId = 'vo2'; estado.fonte = 'simulacao';
  location.hash = '#volta/gravar'; volta.render();
  clicar(rV, { acao: 'iniciar' });
  rodar(400);
  clicar(rV, { acao: 'volta-manual' });
  clicar(rV, { acao: 'pausa' });
  rodar(48); // 120 s parado
  clicar(rV, { acao: 'pausa' });
  rodar(4);
  T += 47;
  clicar(rV, { acao: 'volta-manual' });
  rodar(20000);
  const h = abrirSessaoGravada();
  assert.equal(h.voltas.length, 2);
  assert.ok(Math.abs(h.voltas[1].tempo - 10.47) < .001);
  assert.ok(ultimo().includes('Voltas manuais') && ultimo().includes('0:10,47'));
  assert.equal(h.treinoId, 'vo2');
  assert.equal(h.series.length, 14);
  assert.ok(Math.abs(h.resumo.parado - 120) < 0.01);
  const tela = ultimo();
  for (const t of ['Séries', 'Trocou por', 'distância', 'Por que há dois ritmos?', 'Progressão deste treino', '6 séries']) assert.ok(tela.includes(t), t);
  limpo(tela, 'sessão de treino');
});

caso('recalibrar pela sessão aberta', () => {
  const h = estado.historico[0];
  clicar(rV, { acao: 'usar-teste', id: h.id });
  assert.equal(estado.corrida.teste.dist_m, Math.round(h.resumo.dist));
  const esteira = estado.historico.find(x => x.distPainel > 0);
  el('#rel-km').value = '9,8';
  clicar(rV, { acao: 'cal-esteira-h', id: esteira.id });
  assert.equal(estado.esteira.distReal_m, 9800);
  estado.corrida.teste = { tipo: 'prova', dist_m: 5000, tempo_s: 1500 };
});

// ---------- volta: histórico com exemplo ----------
caso('exemplo de 12 semanas: panorama, sessões e ranking sem lixo na tela', () => {
  location.hash = '#volta';
  clicar(rV, { acao: 'exemplo' });
  assert.ok(estado.historico.length >= 38);
  let tela = ultimo();
  for (const t of ['Panorama geral', 'Volume semanal', 'Progressão do ritmo', 'Recordes pessoais', 'Progressão dos treinos', 'Distribuição']) assert.ok(tela.includes(t), t);
  limpo(tela, 'panorama');
  clicar(rV, { grupo: 'vista', valor: 'sessoes' });
  tela = ultimo();
  assert.ok(tela.includes('Semana de') && tela.includes('séries'));
  limpo(tela, 'sessões');
  clicar(rV, { grupo: 'vista', valor: 'ranking' });
  for (const e of H.ESFORCOS) {
    if (!estado.historico.some(h => h.esforcos?.[e.m])) continue;
    clicar(rV, { grupo: 'rank', valor: String(e.m) });
    limpo(ultimo(), `ranking ${e.nome}`);
    assert.ok(ultimo().includes('class="pos p1"'));
  }
  clicar(rV, { grupo: 'rank', valor: 'dist' });
  limpo(ultimo(), 'ranking distância');
});

caso('todas as sessões abrem sem erro', () => {
  for (const h of estado.historico) {
    location.hash = `#volta/s/${h.id}`; volta.render();
    limpo(ultimo(), `${h.nome} ${h.data}`);
    if (h.series) assert.ok(ultimo().includes('Séries'));
  }
});

caso('remover exemplos mantém as sessões gravadas', () => {
  location.hash = '#volta';
  clicar(rV, { acao: 'tirar-exemplo' });
  assert.equal(estado.historico.length, 2);
  const salvo = JSON.parse(mem.get('alive.v1'));
  assert.equal(salvo.historico.length, 2);
  assert.match(salvo.historico[0].data, /^\d{4}-\d\d-\d\dT/);
});

caso('corrida por GPS com a tela apagada no meio → guarda tempo, distância e percurso', () => {
  let gps = null, lat = -8.05;
  navigator.geolocation = { watchPosition: fn => { gps = fn; return 1; }, clearWatch() {} };
  const leitura = (metros, vel) => {
    lat += metros / 111195;
    gps({ timestamp: T, coords: { latitude: lat, longitude: -34.9, accuracy: 8, speed: vel } });
  };
  const correr = segundos => { for (let i = 0; i < segundos; i++) { rodar(4); leitura(3, 3); } };
  estado.atividade = 'corrida'; estado.origem = 'livre'; estado.fonte = 'gps';
  location.hash = '#volta/gravar'; volta.render();
  clicar(rV, { acao: 'iniciar' });
  leitura(0, 0);
  correr(60);
  T += 300000;          // 5 min com o app congelado
  rodar(2);             // volta à tela antes da primeira leitura nova
  leitura(900, 3);
  rodar(2);
  correr(60);
  rodar(4);
  clicar(rV, { acao: 'encerrar' });
  const h = abrirSessaoGravada();
  assert.ok(Math.abs(h.resumo.dist - 1260) < 15, `distância ${h.resumo.dist}`);
  assert.ok(Math.abs(h.resumo.movimento - 422) < 5, `tempo ${h.resumo.movimento}`);
  assert.equal(h.rota.length, 2, 'o buraco separa o percurso em dois trechos');
  assert.ok(ultimo().includes('Percurso'));
});

// ---------- entrada e contrato ----------
const inicio = await import('../js/tela-inicio.js');
const K = await import('../js/carreiras.js');
const palco = await import('../js/palco.js');
const telaContrato = await import('../js/tela-contrato.js');
const rI = new El('inicio');
inicio.montar(rI);
const tocar = (seletor, dataset = {}) => {
  const alvo = { dataset };
  for (const fn of rI.ouv.click) fn({ target: { closest: s => (s === seletor ? alvo : null) } });
};

caso('carreiras: semanas com 2, 3 e 4 corridas; alívio na 4ª e prova no fim', () => {
  for (const c of K.CARREIRAS) for (const v of [2, 3, 4]) {
    assert.equal(K.planoSemana(c, 0, v).length, v);
    assert.equal(K.planoSemana(c, c.semanas - 1, v).at(-1).km, c.alvo);
  }
  const c = K.carreira('10k');
  assert.ok(K.planoSemana(c, 3).at(-1).km < K.planoSemana(c, 2).at(-1).km, 'semana 4 alivia');
});

caso('entrada: modalidades, periodização, semana e contrato assinado com trilha', () => {
  estado.historico = []; estado.contrato = null;
  inicio.render();
  let tela = ultimo();
  for (const t of ['Ao vivo', 'data-modo="natacao"', 'corrida-capa.mp4', 'Periodização', 'Sua semana', 'Escolha sua']) assert.ok(tela.includes(t), t);
  limpo(tela, 'entrada sem contrato');
  tocar('[data-carreira]', { carreira: '10k' });
  tocar('[data-vezes]', { vezes: '2' });
  tocar('[data-acao="assinar"]');
  assert.equal(estado.contrato.carreiraId, '10k');
  assert.equal(estado.contrato.dias.length, 2);
  assert.equal(location.hash, '#contrato', 'assinar abre a tela dedicada');
  const rT = new El('contrato');
  telaContrato.montar(rT);
  telaContrato.render();
  tela = ultimo();
  for (const t of ['Seu contrato', 'O caminho completo', 'Semana 10', 'class="no agora"', 'Começar:']) assert.ok(tela.includes(t), t);
  limpo(tela, 'tela do contrato');
  inicio.render();
  assert.ok(ultimo().includes('Abrir meu contrato') && ultimo().includes('class="no agora"'));
  limpo(ultimo(), 'entrada com contrato');
  tocar('[data-treinar]', { treinar: '0' });
  assert.equal(location.hash, '#volta/gravar');
  assert.ok(estado.metaCarreira.km > 0);
});

caso('palco: ângulos se encadeiam e depois vem a próxima modalidade', () => {
  assert.deepEqual(palco.avancar({ angulo: 1 }), { modo: 0, angulo: 1 });
  palco.avancar({ angulo: 1 });
  assert.deepEqual(palco.avancar({ angulo: 1 }), { modo: 1, angulo: 0 });
  assert.deepEqual(palco.avancar({ modo: -1 }), { modo: 0, angulo: 0 });
  assert.deepEqual(palco.avancar({ modo: -1 }), { modo: 4, angulo: 0 });
});

caso('contrato conta só corrida real; sequência e quadro', () => {
  const agora = new Date(2026, 11, 17, 12);
  const corrida = (dia, extra = {}) => ({ data: new Date(2026, 11, dia, 7).toISOString(), atividade: 'corrida', fonte: 'gps', resumo: { dist: 3000, movimento: 1200 }, ...extra });
  const ct = { carreiraId: '5k', porSemana: 2, dias: [1, 5], assinadoEm: new Date(2026, 11, 14).toISOString() };
  const hist = [corrida(15), corrida(16, { fonte: 'simulacao' }), corrida(16, { exemplo: true })];
  assert.equal(K.semanasDoContrato(ct, hist)[0].feitas, 1);
  assert.equal(K.sequencia([corrida(8), corrida(9), corrida(15)], 2, agora).semanas, 1, 'semana em curso não quebra');
  assert.equal(K.quadro([corrida(15)], 18, agora).flat().filter(d => d.km).length, 1);
});

const preparar = await import('../js/tela-preparar.js');
const rE = new El('entrada');
preparar.montar(rE);
const painel = () => el('.pre-painel').innerHTML;
const acaoEntrada = (acao, dataset = {}) => {
  const button = { dataset, hasAttribute: key => key === 'data-' + acao };
  for (const fn of rE.ouv.click) fn({ target: { closest: () => button } });
  limpo(painel(), 'configuração');
};
const avancar = () => acaoEntrada('avancar');
const trocar = (campo, opcao) => acaoEntrada('campo', { campo, opcao });
const deslizar = (name, value) => {
  const target = { type: 'range', name, value: String(value), min: 0, max: 1000, style: { setProperty() {} }, setAttribute() {} };
  for (const fn of rE.ouv.input) fn({ target });
};

caso('entrada guiada: pular e voltar preservam histórico, contrato e configuração', () => {
  const antes = structuredClone(estado);
  location.hash = '#preparar';
  preparar.render();
  assert.match(painel(), /Vamos treinar/);
  avancar();
  acaoEntrada('lista', { lista: 'atividade' });
  assert.ok(el('dialog').open);
  trocar('atividade', 'natacao');
  assert.equal(el('dialog').open, false);
  assert.match(painel(), /Natação/);
  avancar();
  assert.doesNotMatch(painel(), /Prova|Etapas/);
  trocar('meta', 'tempo');
  avancar();
  deslizar('minutos', 40);
  avancar();
  assert.match(painel(), /40 min/);
  for (let i = 0; i < 4; i++) acaoEntrada('voltar');
  acaoEntrada('sair');
  assert.equal(location.hash, '#inicio');
  assert.deepEqual(estado, { ...antes, entradaVista: true });
});

caso('prova: ritmo, distância e relevo passam pela prévia e chegam ao gravador', () => {
  location.hash = '#preparar/corrida';
  preparar.render();
  avancar();
  trocar('meta', 'plano');
  avancar();
  trocar('dist_m', '5000');
  trocar('perfil', 'montanhoso');
  deslizar('ritmo', 330);
  assert.equal(el('.pre-fala').textContent, '5 km em 27:30');
  avancar();
  assert.match(painel(), /pre-perfil/);
  assert.match(painel(), /5:30\/km · Montanhoso/);
  avancar();
  assert.equal(JSON.parse(mem.get('alive.v1')).preferencia.plano.tempoAlvo_s, 1650);
  inicio.render();
  assert.match(rI.innerHTML, /5 km em 27:30/);
  tocar('[data-acao="iniciar-modo"]');
  volta.render();
  assert.match(rV.innerHTML, /5 parciais · ritmo médio 5:30/);
});

caso('intervalado: intensidade por etapa e repetições na esteira', () => {
  location.hash = '#preparar/esteira';
  preparar.render();
  avancar();
  trocar('meta', 'treino');
  avancar();
  trocar('treinoId', 'vo2');
  avancar();
  assert.equal(painel().match(/class="fase-/g).length, 14);
  avancar();
  assert.equal(estado.fonte, 'esteira');
  assert.equal(estado.treinoId, 'vo2');
  assert.equal(estado.origem, 'treino');
});

caso('sessão por tempo: o relógio de movimento e a meta param durante a pausa', () => {
  location.hash = '#preparar/ciclismo';
  preparar.render();
  acaoEntrada('lista', { lista: 'fonte' });
  trocar('fonte', 'simulacao');
  avancar();
  trocar('meta', 'tempo');
  avancar();
  deslizar('minutos', 5);
  avancar();
  trocar('relogio', 'movimento');
  trocar('voz');
  avancar();
  assert.equal(estado.voz, false);
  inicio.render();
  assert.match(rI.innerHTML, /ciclismo-capa.mp4/);
  tocar('[data-acao="iniciar-modo"]');
  volta.render();
  assert.match(rV.innerHTML, /5:00 em movimento/);
  clicar(rV, { acao: 'iniciar' });
  rodar(80);
  clicar(rV, { acao: 'pausa' });
  rodar(60);
  assert.equal(el('[data-v="decorrido"]').textContent, '3:20');
  assert.equal(el('[data-v="resta"]').textContent, 'Faltam 1:40');
  clicar(rV, { acao: 'pausa' });
  rodar(40);
  assert.equal(el('[data-v="resta"]').textContent, 'Meta alcançada');
  clicar(rV, { acao: 'encerrar' });
  assert.equal(abrirSessaoGravada().atividade, 'ciclismo');
});

caso('distância e modo livre não reaproveitam metas anteriores', () => {
  for (const metros of [3000, 0]) {
    location.hash = '#preparar/caminhada';
    preparar.render();
    avancar();
    trocar('meta', 'distancia');
    avancar();
    trocar('metros', String(metros));
    avancar();
    avancar();
    assert.equal(estado.origem, 'livre');
    assert.equal(estado.metaCarreira?.km ?? 0, metros / 1000);
    if (!metros) assert.equal(estado.metaCarreira, null);
  }
});

console.log(`\n${ok} casos ok`);
