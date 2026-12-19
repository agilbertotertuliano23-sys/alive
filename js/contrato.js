// Alive · seção do contrato de atividade: escolher a carreira, assinar e cumprir a semana
import { htmlTrilha, clicarTrilha } from './trilha.js';
import * as K from './carreiras.js';
import * as C from './calc.js';
import { estado, salvar } from './estado.js';

export const escolha = { carreiraId: '5k', porSemana: 3, dias: [...K.DIAS_PADRAO[3]], armado: false };
const km = v => `${C.fmtNum(v)} km`;

export function htmlContrato() {
  return estado.contrato ? htmlTrilha(escolha) : htmlProposta();
}

function htmlProposta() {
  const c = K.carreira(escolha.carreiraId);
  const semana = K.planoSemana(c, 0, escolha.porSemana);
  return `<section class="bloco contrato">
    <span class="rotulo">Contrato de atividade</span>
    <h2 class="cartaz pequeno">Escolha sua<br>carreira</h2>
    <div class="carreiras">${K.CARREIRAS.map(x => `
      <button type="button" class="carreira" data-carreira="${x.id}" aria-pressed="${x.id === c.id}">
        <b>${x.nome}</b><span>${x.chamada}</span><i>${x.semanas} semanas</i>
      </button>`).join('')}</div>
    <span class="rotulo">Quantas corridas por semana</span>
    <div class="pilulas">${[2, 3, 4].map(n => `<button type="button" class="pilula" data-vezes="${n}" aria-pressed="${n === escolha.porSemana}">${n}x</button>`).join('')}</div>
    <span class="rotulo">Em quais dias (${escolha.dias.length} de ${escolha.porSemana})</span>
    <div class="pilulas dias">${K.NOME_DIA.map((d, i) => `<button type="button" class="pilula" data-dia="${i}" aria-pressed="${escolha.dias.includes(i)}">${d}</button>`).join('')}</div>
    <span class="rotulo">Sua primeira semana</span>
    <ol class="agenda">${semana.map((s, i) => `<li><span class="dia">${K.NOME_DIA[escolha.dias[i]] ?? '—'}</span><span><b>${s.nome}</b><small>${s.como}</small></span><em>${km(s.km)}</em></li>`).join('')}</ol>
    <p class="termos">Eu me comprometo a correr <b>${escolha.porSemana} vezes por semana</b> durante <b>${c.semanas} semanas</b>, até <b>${km(c.alvo)}</b>. Semana cumprida mantém a sequência.</p>
    <button type="button" class="botao-cartaz" data-acao="assinar"${escolha.dias.length === escolha.porSemana ? '' : ' disabled'}>Assinar contrato</button>
  </section>`;
}

export function htmlAssinado(ct) {
  const c = K.carreira(ct.carreiraId);
  const semanas = K.semanasDoContrato(ct, estado.historico);
  const i = K.semanaAtual(ct);
  const atual = semanas[Math.min(i, semanas.length - 1)];
  const proxima = atual.sessoes.find(s => !s.feita);
  const ultima = atual.n === c.semanas - 1;
  const cumpridas = semanas.filter(s => s.cumprida).length;
  return `<section class="bloco contrato">
    <span class="rotulo">Contrato assinado em ${new Date(ct.assinadoEm).toLocaleDateString('pt-BR')}</span>
    <h2 class="cartaz pequeno">${c.nome}</h2>
    <div class="pilulas info">
      <span class="pilula"><small>Semana</small>${Math.min(i + 1, c.semanas)} de ${c.semanas}</span>
      <span class="pilula"><small>Fase</small>${atual.fase}</span>
      <span class="pilula"><small>Cumpridas</small>${cumpridas}</span>
    </div>
    <ol class="agenda">${atual.sessoes.map((s, n) => `<li class="${s.feita ? 'feita' : ''}">
      <span class="dia">${K.NOME_DIA[s.dia] ?? '—'}</span><span><b>${s.nome}</b><small>${s.como}</small></span><em>${km(s.km)}</em>
      ${s.feita ? '<span class="ok">✓</span>' : `<button type="button" class="pilula" data-treinar="${n}">Correr</button>`}</li>`).join('')}</ol>
    ${proxima ? `<button type="button" class="botao-cartaz" data-treinar="${atual.sessoes.indexOf(proxima)}">Começar: ${proxima.nome} · ${km(proxima.km)}</button>`
      : ultima ? '<p class="termos"><b>Última semana cumprida.</b> Você chegou ao fim do plano.</p>'
      : '<p class="termos"><b>Semana cumprida.</b> O próximo plano abre na segunda-feira.</p>'}
    <button type="button" class="link-discreto" data-acao="encerrar-contrato">${escolha.armado ? 'Toque de novo para encerrar o contrato' : 'Encerrar contrato'}</button>
  </section>`;
}

// devolve true quando o clique era daqui e a tela precisa ser redesenhada
export function aoClicar(ev) {
  if (clicarTrilha(ev, escolha)) return false;
  const alvo = sel => ev.target.closest(sel);
  let b;
  if ((b = alvo('[data-carreira]'))) {
    escolha.carreiraId = b.dataset.carreira;
    escolher(K.carreira(escolha.carreiraId).porSemana);
  } else if ((b = alvo('[data-vezes]'))) escolher(+b.dataset.vezes);
  else if ((b = alvo('[data-dia]'))) {
    const d = +b.dataset.dia;
    if (escolha.dias.includes(d)) escolha.dias = escolha.dias.filter(x => x !== d);
    else if (escolha.dias.length < escolha.porSemana) escolha.dias = [...escolha.dias, d].sort((a, z) => a - z);
  } else if (alvo('[data-acao="assinar"]')) {
    if (escolha.dias.length !== escolha.porSemana) return false;
    estado.contrato = { carreiraId: escolha.carreiraId, porSemana: escolha.porSemana, dias: [...escolha.dias], assinadoEm: new Date().toISOString() };
    salvar();
    escolha.armado = false;
    if (location.hash === '#contrato') { window.scrollTo(0, 0); return true; }
    location.hash = '#contrato';
    return false;
  } else if (alvo('[data-acao="encerrar-contrato"]')) {
    if (escolha.armado) { estado.contrato = null; salvar(); escolha.armado = false; location.hash = '#inicio'; return false; }
    escolha.armado = true;
  } else if ((b = alvo('[data-treinar]'))) { treinar(+b.dataset.treinar); return false; }
  else return false;
  return true;
}

function escolher(n) {
  escolha.porSemana = n;
  escolha.dias = [...K.DIAS_PADRAO[n]];
}

function treinar(n) {
  const semanas = K.semanasDoContrato(estado.contrato, estado.historico);
  const semana = Math.min(K.semanaAtual(estado.contrato), semanas.length - 1);
  const s = semanas[semana].sessoes[n];
  if (!s || s.feita) return;
  estado.metaCarreira = { nome: s.nome, km: s.km,
    ponto: { contrato: estado.contrato.assinadoEm, semana, indice: n } };
  estado.origem = 'livre';
  estado.atividade = 'corrida';
  salvar();
  location.hash = '#volta/gravar';
}
