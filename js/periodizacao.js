import { estado, salvar } from './estado.js';
import { gestosCalendario } from './gestos-calendario.js';
import { ATIVIDADES } from './ui.js';
import { fmtDist } from './calc.js';
import { NOME_DIA, semanaAtual } from './carreiras.js';
import { inicioSemana } from './historico.js';
import { calendario, chave, curta, linkTreino, mudarMes, somar } from './agenda.js';

const meses = 'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
const cores = { todas:'#a59aff', corrida:'#a59aff', esteira:'#ffb363', caminhada:'#61d8ed', ciclismo:'#c6f432', natacao:'#71abff' };
const icone = d => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
const escapar = texto => texto.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let data, filtro = '';

const fotos = {
  corrida: ['Treinos e rodagens ao ar livre','M15 5a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 15 5ZM5 11l3-4 5 1 3 4h4M13 8l-3 6 5 2-1 6M10 14l-3 4H2'],
  esteira: ['Corrida em ambiente interno','M3 17h17a2 2 0 0 1 0 4H4a2 2 0 1 1 0-4Zm12 0 5-12h-4m-4 7h5M4 8h6M3 12h5'],
  caminhada: ['Passos e percursos do dia','M6 4C2 5 2 11 4 14l5-1C10 8 9 3 6 4Zm-1 13 4-1v3a2 2 0 0 1-4-2Zm12-9c4 2 3 7 2 9l-5-1c-1-5 0-9 3-8Zm1 12-4-1a2 2 0 0 0 4 1Z'],
  ciclismo: ['Giros e pedaladas','M5 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm14 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 17l5-8h6l-5 8H5m6 0L8 6H5m14 11L15 5h3'],
  natacao: ['Treinos na água','M2 16q3 3 6 0t6 0 7 0M2 20q3 3 6 0t6 0 7 0M5 13l6-5-3-3L4 6m7 2 5 5m3-4a2 2 0 1 1 0-4 2 2 0 1 1 0 4Z'],
  todas: ['Todas as modalidades','M4 6h16v15H4zM8 3v5m8-5v5M4 11h16M8 15h2m4 0h2M8 18h2']
};
const chama = icone('M12 2c1 5-6 6-4 11 2 0 3-2 4-4 1 3 5 4 4 8m-4 5C1 21 3 11 6 8c0 2 1 3 2 3M12 2c7 6 13 17 0 20');
function titulo(id) {
  const [descricao, path] = fotos[id || 'todas'];
  const nome = ATIVIDADES.find(a=>a.id===id)?.nome || 'Calendário';
  return `<span class="cal-ico">${icone(path)}</span><span class="cal-titulo"><b>${nome}</b><small>${descricao}</small></span>`;
}
const meta = id => estado.metasDia?.[id] ?? (id === 'corrida' ? estado.contrato?.porSemana : null) ?? 3;

function cartoes() {
  const hoje = new Date();
  const modos = new Set(['corrida', estado.preferencia?.atividade, ...estado.historico.map(h=>h.atividade)].filter(id=>ATIVIDADES.some(a=>a.id===id)));
  for (const a of ATIVIDADES) if (modos.size<3) modos.add(a.id);
  return Array.from(modos, id=>{
    const {mapa} = calendario(estado.historico,null,hoje,id,hoje);
    const dias = mapa.filter(d=>d.treino).length;
    const semana = mapa.slice(-7).filter(d=>d.treino).length;
    const concluido = semana >= meta(id);
    return `<button class="cal-habito" data-cal="abrir" data-modo-cal="${id}" style="--tom:${cores[id]}">
      <span class="cal-linha">${titulo(id)}<span class="cal-check${concluido?' feita':''}">${icone('m5 12 4 4L19 6')}</span></span>
      ${densidade(mapa,false)}
      <span class="cal-selos"><span aria-label="${dias} dias ativos">${chama} ${dias}</span><span>${semana} de ${meta(id)} nesta semana</span></span>
    </button>`;
  }).join('');
}

function densidade(mapa, mesesVisiveis = true) {
  const rotulos = mapa.filter((d,i) => i % 7 === 0 && i < 24 * 7 && d.data.getDate() <= 7)
    .map(d => `<span style="grid-column:${mapa.indexOf(d)/7+1} / span 3">${meses[d.data.getMonth()]}</span>`);
  const ativos = mapa.filter(d => d.treino);
  const max = Math.max(1, ...ativos.map(d => d.treino.dist));
  return `${mesesVisiveis ? `<span class="cal-meses">${rotulos.join('')}</span>` : ''}
    <span class="cal-mapa" role="img" aria-label="${ativos.length} dias ativos em 26 semanas. A cor aumenta com a distância.">
      ${mapa.map(({treino, data}) => `<i title="${curta(data)} · ${fmtDist(treino?.dist || 0)}"
        style="opacity:${treino ? (.4 + .6 * treino.dist / max).toFixed(2) : '.1'}"></i>`).join('')}
    </span>`;
}

function detalhe({ treino, plano, k }, hoje) {
  const nota = estado.notasDia?.[k] || '';
  const pode = plano && !plano.feita && plano.semana === semanaAtual(estado.contrato, hoje);
  return `<div class="cal-detalhe">
    <header><strong>${NOME_DIA[(data.getDay()+6)%7]} · ${curta(data)}</strong>
      <button data-cal="nota" aria-label="Editar nota do dia">${icone('M4 16 16 4l4 4L8 20H4zM13 7l4 4')} ${nota ? 'Editar nota' : 'Anotar'}</button></header>
    ${plano ? `<div class="cal-plano">${plano.fase} · ${plano.nome} · ${fmtDist(plano.km * 1000)}
      ${plano.feita ? `<a href="#volta/s/${encodeURIComponent(plano.feita.id)}">Cumprido em ${curta(new Date(plano.feita.data))} ↗</a>`
        : pode ? `<button data-treinar="${plano.indice}">Começar treino ↗</button>` : '<a href="#contrato">Ver plano ↗</a>'}</div>` : ''}
    ${treino ? treino.itens.map(h => linkTreino(h)).join('') : !plano ? '<p class="nota">Nenhum treino neste dia.</p>' : ''}
    <p class="cal-nota">${escapar(nota)}</p>
    <div class="cal-editor" hidden><textarea rows="3" maxlength="600" aria-label="Nota do dia" placeholder="Como foi o treino?">${escapar(nota)}</textarea>
      <button data-cal="salvar">Salvar nota</button></div>
  </div>`;
}

function corpo() {
  const hoje = new Date(), agora = chave(hoje), alvo = chave(data);
  const { mesDias, mapa, selecionado } = calendario(estado.historico, estado.contrato, data, filtro, hoje);
  const inicio = chave(inicioSemana(data)), fim = chave(somar(inicioSemana(data), 6));
  const semana = mesDias.filter(d => d.k >= inicio && d.k <= fim);
  const planos = semana.filter(d=>d.plano);
  const total = mapa.filter(d=>d.treino).length;
  const semanal = semana.filter(d=>d.treino).length;
  const opcoes = [{id:'', nome:'Todas as atividades'}, ...ATIVIDADES];
  return `<article class="cal-cartao" style="--tom:${cores[filtro || 'todas']}">
    <header>${titulo(filtro)}<button data-cal="fechar" aria-label="Fechar calendário">${icone('M6 6l12 12M6 18 18 6')}</button></header>
    ${densidade(mapa)}
    <div class="cal-selos">
      <span>${icone('M12 2a10 10 0 1 0 .01 0M12 6a6 6 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0')} ${filtro ? meta(filtro)+' / sem.' : semanal+' na semana'}</span>
      <span title="Dias ativos em 26 semanas">${chama} ${total}</span>
      <button data-cal="nota" aria-label="Anotar no dia selecionado">${icone('M4 16 16 4l4 4L8 20H4zM13 7l4 4')}</button>
      <button data-cal="ajustes" aria-label="Modalidade e meta semanal" aria-expanded="false">${icone('M9 5l1-3h4l1 3 3 1 3 3-2 3 2 3-3 3-3 1-1 3h-4l-1-3-3-1-3-3 2-3-2-3 3-3zM12 8a4 4 0 1 0 .01 0')}</button>
    </div>
    <div class="cal-filtro" hidden>
      <label>Modalidade<select aria-label="Filtrar calendário por atividade">${opcoes.map(a => `<option value="${a.id}"${a.id === filtro ? ' selected' : ''}>${a.nome}</option>`).join('')}</select></label>
      ${filtro ? `<label>Meta semanal<select data-meta-cal>${NOME_DIA.map((_,i)=>`<option value="${i+1}"${i+1===meta(filtro)?' selected':''}>${i+1} ${i?'dias':'dia'}</option>`).join('')}</select></label>` : ''}
    </div>
    <div class="cal-grade">${NOME_DIA.map(d => `<span>${d}</span>`).join('')}
      ${mesDias.map(({k,data: d,treino,plano}) => {
        const nota = estado.notasDia?.[k];
        const classe = [d.getMonth() !== data.getMonth() && 'fora', treino && 'treinou', plano && 'planejado', nota && 'anotado'].filter(Boolean).join(' ');
        const desc = [d.toLocaleDateString('pt-BR'), treino && fmtDist(treino.dist), plano?.nome, nota && 'com nota'].filter(Boolean).join(', ');
        return `<button data-cal="dia" data-data="${k}" class="${classe}" aria-label="${desc}" aria-pressed="${k === alvo}"${k === agora ? ' aria-current="date"' : ''}>${d.getDate()}</button>`;
      }).join('')}
    </div>
    <div class="cal-nav">
      <button data-cal="hoje" aria-label="${meses[data.getMonth()]} ${data.getFullYear()}, voltar a hoje">${icone(fotos.todas[1])} ${meses[data.getMonth()]} ${data.getFullYear()}</button>
      <button data-cal="anterior" aria-label="Mês anterior">${icone('m14 6-6 6 6 6')}</button>
      <button data-cal="proximo" aria-label="Próximo mês">${icone('m10 6 6 6-6 6')}</button>
    </div>
    <p class="cal-dica">Segure um dia para adicionar uma nota</p>
    ${planos.length ? '<p class="cal-dica">O ponto verde indica um treino do plano.</p>' : ''}
    <div class="cal-info" hidden>${detalhe(selecionado, hoje)}</div>
  </article>`;
}

export function htmlPeriodizacao() {
  data = new Date();
  filtro = '';
  return `<section class="bloco periodo">
    <div class="cal-lista">
      <header><h2>Periodização</h2>
        <a href="#volta/estatisticas" aria-label="Estatísticas">${icone('M4 4v16h16M7 14l4-5 4 4 5-7')}</a>
        <button data-cal="abrir" data-modo-cal="" aria-label="Calendário de todas as atividades">${icone(fotos.todas[1])}</button>
      </header>
      <div class="cal-habitos">${cartoes()}</div>
      ${estado.historico.some(h=>h.exemplo) ? '<small class="cal-dica">Inclui sessões de exemplo</small>' : ''}
    </div>
    <dialog class="cal-folha" aria-label="Calendário de treinos"><div class="cal-puxador" aria-hidden="true"></div><div class="cal-conteudo"></div></dialog>
  </section>`;
}

export function montarCalendario(raiz) {
  const painel = () => raiz.querySelector('.cal-conteudo');
  const folha = () => raiz.querySelector('.cal-folha');
  function atualizar(foco, dia=false) {
    painel().innerHTML = corpo();
    const info = painel().querySelector('.cal-info');
    if (dia && info) info.hidden = false;
    painel().querySelector(foco)?.focus({preventScroll:true});
    if (dia) info?.scrollIntoView({block:'nearest'});
  }
  function editar() {
    painel().querySelector('.cal-info').hidden = false;
    painel().querySelector('.cal-editor').hidden = false;
    painel().querySelector('.cal-nota').hidden = true;
    painel().querySelector('textarea').focus();
  }
  function salvarNota() {
    const valor = painel().querySelector('textarea').value.trim();
    if (valor === (estado.notasDia?.[chave(data)] || '')) return;
    estado.notasDia ||= {};
    if (valor) estado.notasDia[chave(data)] = valor;
    else delete estado.notasDia[chave(data)];
    salvar();
  }
  gestosCalendario(raiz,editar);
  raiz.addEventListener('change', ev => {
    if (ev.target.matches('.cal-editor textarea')) salvarNota();
    if (!ev.target.matches('.cal-filtro select')) return;
    if (ev.target.matches('[data-meta-cal]')) {
      estado.metasDia ||= {};
      estado.metasDia[filtro] = +ev.target.value;
      salvar();
      raiz.querySelector('.cal-habitos').innerHTML = cartoes();
    } else filtro = ev.target.value;
    atualizar('[data-cal="ajustes"]');
  });
  raiz.addEventListener('click', ev => {
    const botao = ev.target.closest('[data-cal]');
    if (!botao) {
      if (ev.target === folha()) folha().close();
      return;
    }
    const acao = botao.dataset.cal;
    if (acao === 'fechar') return folha().close();
    if (acao === 'abrir') {
      filtro = botao.dataset.modoCal;
      data = new Date();
      atualizar('[data-cal="fechar"]');
      const modal = folha();
      if (!modal.open) {
        if (raiz.dataset.dupla && matchMedia('(min-width:780px)').matches) modal.show();
        else modal.showModal();
      }
      modal.scrollTop = 0;
      return;
    }
    if (acao === 'ajustes') {
      const opcoes = painel().querySelector('.cal-filtro');
      opcoes.hidden = !opcoes.hidden;
      botao.setAttribute('aria-expanded', String(!opcoes.hidden));
      return;
    }
    if (acao === 'nota') return editar();
    if (acao === 'salvar') salvarNota();
    if (acao === 'anterior' || acao === 'proximo') data = mudarMes(data, acao === 'anterior' ? -1 : 1);
    if (acao === 'hoje') data = new Date();
    if (acao === 'dia') data = new Date(botao.dataset.data + 'T12:00:00');
    atualizar(acao === 'dia' ? '[aria-pressed=true]' : `[data-cal="${acao === 'salvar' ? 'nota' : acao}"]`, acao === 'dia' || acao === 'salvar');
  });
}
