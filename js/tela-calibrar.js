// Alive · aba Impulso: calibragem por atividade
import * as C from './calc.js';
import { estado, salvar } from './estado.js';
import { ATIVIDADES, COR_ZONA, $, lerNum, campo, seg, destaque, aoEscolher } from './ui.js';
import { MIDIA, htmlVideo, tocarVideos, src, poster } from './midia-esportes.js';

let raiz;

// nome do campo -> [ler do estado, gravar no estado]
const CAMPOS = {
  'c.tempo': [() => C.fmtTempo(estado.corrida.teste.tempo_s), v => { const t = C.lerTempo(v); if (t > 0) estado.corrida.teste.tempo_s = t; return t > 0; }],
  'c.vma': [() => C.fmtNum(estado.corrida.teste.vma ?? 15), v => { const n = lerNum(v); if (n >= 6 && n <= 30) estado.corrida.teste.vma = n; return n >= 6 && n <= 30; }],
  'e.distEsteira': [() => C.fmtNum(estado.esteira.distEsteira_m / 1000, 2), v => num(v, 0.2, 100, n => { estado.esteira.distEsteira_m = n * 1000; })],
  'e.distReal': [() => C.fmtNum(estado.esteira.distReal_m / 1000, 2), v => num(v, 0.2, 100, n => { estado.esteira.distReal_m = n * 1000; })],
  'e.velMax': [() => C.fmtNum(estado.esteira.velMax), v => num(v, 4, 30, n => { estado.esteira.velMax = n; })],
  'e.inclMax': [() => C.fmtNum(estado.esteira.inclMax), v => num(v, 0, 40, n => { estado.esteira.inclMax = n; })],
  'e.inclBase': [() => C.fmtNum(estado.esteira.inclBase), v => num(v, 0, 3, n => { estado.esteira.inclBase = n; })],
  'w.passos': [() => estado.caminhada.passos, v => num(v, 50, 100000, n => { estado.caminhada.passos = n; })],
  'w.dist': [() => estado.caminhada.dist_m, v => num(v, 50, 100000, n => { estado.caminhada.dist_m = n; })],
  'w.tempo': [() => C.fmtTempo(estado.caminhada.tempo_s), v => { const t = C.lerTempo(v); if (t > 0) estado.caminhada.tempo_s = t; return t > 0; }],
  'b.pot20': [() => estado.ciclismo.pot20, v => num(v, 30, 2000, n => { estado.ciclismo.pot20 = n; })],
  'b.peso': [() => C.fmtNum(estado.ciclismo.peso), v => num(v, 25, 250, n => { estado.ciclismo.peso = n; })],
  'n.t400': [() => C.fmtTempo(estado.natacao.t400), v => { const t = C.lerTempo(v); const ok = t > 0; if (ok) estado.natacao.t400 = t; return ok; }],
  'n.t200': [() => C.fmtTempo(estado.natacao.t200), v => { const t = C.lerTempo(v); const ok = t > 0; if (ok) estado.natacao.t200 = t; return ok; }],
};
function num(v, min, max, gravar) {
  const n = lerNum(v);
  const ok = n >= min && n <= max;
  if (ok) gravar(n);
  return ok;
}
const val = nome => CAMPOS[nome][0]();

export function montar(el) {
  raiz = el;
  el.addEventListener('click', ev => {
    const ver = ev.target.closest('[data-ver]');
    if (ver) { abrirLupa(ver.dataset.ver); return; }
    const d = ev.target.closest('dialog');
    if (d && (ev.target === d || ev.target.closest('[data-fechar]'))) { d.querySelector('video')?.pause(); d.close(); }
  });
  aoEscolher(el, 'teste', v => {
    const t = estado.corrida.teste;
    estado.corrida.teste = v === 'vma'
      ? { tipo: 'vma', vma: t.vma ?? Math.round(C.calibrarCorrida(t).vma * 10) / 10, dist_m: t.dist_m, tempo_s: t.tempo_s }
      : { ...t, tipo: 'prova', dist_m: t.dist_m ?? 5000, tempo_s: t.tempo_s ?? 1500 };
    salvar(); render();
  });
  el.addEventListener('input', ev => {
    const inp = ev.target;
    if (inp.name === 'c.dist') { estado.corrida.teste.dist_m = Number(inp.value); }
    else if (CAMPOS[inp.name]) {
      const ok = CAMPOS[inp.name][1](inp.value);
      inp.closest('.campo')?.classList.toggle('erro', !ok);
      if (!ok) return;
    } else return;
    salvar();
    resultado();
  });
}

// #impulso → categorias (um vídeo de frente por esporte) · #impulso/<esporte> → categoria aberta
export function render() {
  const pedido = location.hash.slice(1).split('/')[1];
  if (!MIDIA[pedido]) return renderCategorias();
  if (estado.atividade !== pedido) { estado.atividade = pedido; salvar(); }
  const a = pedido, m = MIDIA[a];
  const nome = ATIVIDADES.find(x => x.id === a).nome;
  raiz.innerHTML = `
    <a class="voltar" href="#impulso">← Esportes</a>
    <section class="cat-aberta">
      <div class="cat-palco">
        <button type="button" class="cat-video grande" data-ver="${m.capa.id}" aria-label="Ampliar: ${m.capa.rot}">
          ${htmlVideo(m.capa.id, { rot: m.capa.rot })}<span class="cat-rot">${m.capa.rot}</span>
        </button>
        <div class="cat-var">${m.variacoes.map(v => `
          <button type="button" class="cat-video" data-ver="${v.id}" aria-label="Ampliar: ${v.rot}">
            ${htmlVideo(v.id, { rot: v.rot })}<span class="cat-rot">${v.rot}</span>
          </button>`).join('')}
        </div>
      </div>
      <header class="cab cat-cab">
        <span class="sobre">Impulso · calibragem</span>
        <h1 class="titulo">${nome}</h1>
        <p class="nota">${m.resumo}. Toque num vídeo para ver em tela cheia.</p>
      </header>
    </section>
    <div class="grade duas">
      <div class="cartao">${formulario(a)}</div>
      <div class="pilha" id="cal-res"></div>
    </div>
    ${htmlLupa()}`;
  resultado();
  tocarVideos(raiz);
}

function renderCategorias() {
  raiz.innerHTML = `
    <header class="cab">
      <span class="sobre">Impulso · calibragem</span>
      <h1 class="titulo">Escolha o esporte</h1>
      <p class="nota">Cada esporte tem o seu teste. Um teste curto vira ritmos, zonas e previsões, e tudo o que você planeja e corre nas outras abas parte daqui.</p>
    </header>
    <div class="categorias">${ATIVIDADES.map(x => {
      const m = MIDIA[x.id];
      return `<a class="categoria${x.id === estado.atividade ? ' atual' : ''}" href="#impulso/${x.id}">
        ${htmlVideo(m.capa.id, { rot: x.nome })}
        <span class="cat-info">
          <span class="cat-nome">${x.nome}</span>
          <span class="cat-valor num">${resumoAtual(x.id)}</span>
          <span class="cat-mais">${m.variacoes.length + 1} vídeos · abrir →</span>
        </span>
      </a>`;
    }).join('')}</div>`;
  tocarVideos(raiz);
}

// O número que resume a calibragem atual de cada esporte, para o cartão da categoria.
function resumoAtual(id) {
  try {
    if (id === 'corrida') return `VMA ${C.fmtNum(calibragemCorrida().vma)} km/h`;
    if (id === 'esteira') {
      const e = C.calibrarEsteira(estado.esteira);
      return `Fator ${C.fmtNum(e.fator, 3)}`;
    }
    if (id === 'caminhada') return `Passada ${C.fmtNum(C.calibrarCaminhada(estado.caminhada).passada_m * 100, 0)} cm`;
    if (id === 'ciclismo') return `FTP ${Math.round(C.calibrarCiclismo(estado.ciclismo).ftp)} W`;
    const { t400, t200 } = estado.natacao;
    return t400 > t200 ? `CSS ${C.fmtTempo(C.calibrarNatacao(estado.natacao).ritmo100)}/100 m` : 'Sem teste';
  } catch { return 'Sem teste'; }
}

// Tela cheia de um vídeo (diálogo nativo; fecha no X, no Esc ou tocando fora).
function htmlLupa() {
  return `<dialog class="lupa" id="lupa"><button type="button" class="lupa-x" data-fechar aria-label="Fechar">×</button>
    <video muted loop playsinline controls></video><p class="lupa-rot"></p></dialog>`;
}
function abrirLupa(id) {
  const d = raiz.querySelector('#lupa');
  if (!d?.showModal) return;
  const v = d.querySelector('video');
  const todos = [MIDIA[estado.atividade].capa, ...MIDIA[estado.atividade].variacoes];
  v.src = src(id); v.poster = poster(id);
  d.querySelector('.lupa-rot').textContent = todos.find(x => x.id === id)?.rot || '';
  d.showModal();
  v.play?.()?.catch?.(() => {});
}

function formulario(a) {
  if (a === 'corrida') {
    const t = estado.corrida.teste;
    const corpo = t.tipo === 'vma'
      ? campo({ id: 'c.vma', rot: 'Velocidade do último estágio completo', valor: val('c.vma'), unid: 'km/h · teste de rampa em pista ou esteira' })
      : `<div class="campo"><label for="c-dist">Distância corrida</label>
          <select id="c-dist" name="c.dist">${opcoesDist(t.dist_m)}</select></div>
         ${campo({ id: 'c.tempo', rot: 'Tempo total', valor: val('c.tempo'), modo: 'numeric', dica: '25:00', unid: 'min:s ou h:min:s, com as paradas' })}`;
    return `<h2>Teste de corrida ${seg('teste', [{ id: 'prova', nome: 'Prova' }, { id: 'vma', nome: 'Rampa' }], t.tipo)}</h2>
      <div class="campos">${corpo}</div>
      <p class="nota" style="margin-top:12px">${t.tipo === 'vma'
        ? 'Rampa: comece leve e suba 0,5 km/h por minuto até não sustentar. Anote a velocidade do último minuto inteiro.'
        : 'Use um esforço máximo recente. Um contrarrelógio de 3 a 10 km calibra melhor que uma rodagem.'}</p>`;
  }
  if (a === 'esteira') {
    return `<h2>Calibrar a esteira</h2>
      <div class="campos duas">
        ${campo({ id: 'e.distEsteira', rot: 'Painel marcou', valor: val('e.distEsteira'), unid: 'km' })}
        ${campo({ id: 'e.distReal', rot: 'Distância real', valor: val('e.distReal'), unid: 'km · relógio com sensor ou contagem' })}
        ${campo({ id: 'e.velMax', rot: 'Velocidade máxima', valor: val('e.velMax'), unid: 'km/h' })}
        ${campo({ id: 'e.inclMax', rot: 'Inclinação máxima', valor: val('e.inclMax'), unid: '%' })}
        ${campo({ id: 'e.inclBase', rot: 'Inclinação base', valor: val('e.inclBase'), unid: '% · 1% compensa o ar parado' })}
      </div>
      <p class="nota" style="margin-top:12px">Corra uns 3 km num ritmo fixo e compare o painel com o relógio. Se a esteira marca mais do que você correu, o app pede um pouco mais de velocidade no painel.</p>`;
  }
  if (a === 'caminhada') {
    return `<h2>Passada e cadência</h2>
      <div class="campos duas">
        ${campo({ id: 'w.passos', rot: 'Passos contados', valor: val('w.passos'), modo: 'numeric' })}
        ${campo({ id: 'w.dist', rot: 'Distância', valor: val('w.dist'), modo: 'numeric', unid: 'm · pista = 400 m por volta' })}
        ${campo({ id: 'w.tempo', rot: 'Tempo', valor: val('w.tempo'), modo: 'numeric', unid: 'min:s' })}
      </div>
      <p class="nota" style="margin-top:12px">Caminhe uma distância conhecida no seu passo normal e conte os passos.</p>`;
  }
  if (a === 'ciclismo') {
    return `<h2>Teste de 20 minutos</h2>
      <div class="campos duas">
        ${campo({ id: 'b.pot20', rot: 'Potência média', valor: val('b.pot20'), modo: 'numeric', unid: 'W nos 20 min' })}
        ${campo({ id: 'b.peso', rot: 'Peso', valor: val('b.peso'), unid: 'kg' })}
      </div>
      <p class="nota" style="margin-top:12px">Aqueça 15 min e pedale 20 min no máximo que conseguir sustentar, com medidor de potência ou rolo.</p>`;
  }
  return `<h2>Teste 400 + 200</h2>
    <div class="campos duas">
      ${campo({ id: 'n.t400', rot: 'Tempo dos 400 m', valor: val('n.t400'), modo: 'numeric', unid: 'min:s' })}
      ${campo({ id: 'n.t200', rot: 'Tempo dos 200 m', valor: val('n.t200'), modo: 'numeric', unid: 'min:s' })}
    </div>
    <p class="nota" style="margin-top:12px">Nade 400 m forte, descanse bem e nade 200 m forte. A diferença entre os dois dá o seu ritmo crítico.</p>`;
}

// Distâncias padrão + a distância de uma sessão usada como teste, se for outra.
function opcoesDist(atual) {
  const lista = C.DISTANCIAS.some(d => d.m === atual) ? C.DISTANCIAS : [...C.DISTANCIAS, { m: atual, nome: `${C.fmtDist(atual)} (sessão)` }];
  return lista.map(d => `<option value="${d.m}"${d.m === atual ? ' selected' : ''}>${d.nome}</option>`).join('');
}

function resultado() {
  const alvo = $('#cal-res', raiz);
  if (!alvo) return;
  const a = estado.atividade;
  if (a === 'corrida') alvo.innerHTML = resCorrida();
  else if (a === 'esteira') alvo.innerHTML = resEsteira();
  else if (a === 'caminhada') alvo.innerHTML = resCaminhada();
  else if (a === 'ciclismo') alvo.innerHTML = resCiclismo();
  else alvo.innerHTML = resNatacao();
}

export function calibragemCorrida() {
  return C.calibrarCorrida(estado.corrida.teste);
}

function resCorrida() {
  const r = calibragemCorrida();
  const lim = r.zonas[3];
  return `
    <div class="destaques">
      ${destaque('VMA', C.fmtNum(r.vma), 'km/h', true)}
      ${destaque('5 km equivalente', C.fmtTempo(r.t5k))}
      ${destaque('Ritmo de limiar', `${C.fmtRitmo(lim.ritmoDe)}–${C.fmtRitmo(lim.ritmoAte)}`, '/km')}
    </div>
    <div class="cartao"><h2>Zonas de treino</h2><div class="zonas">${r.zonas.map(z => `
      <div class="zona" style="--cor:${COR_ZONA[z.z - 1]}">
        <span class="z">Z${z.z}</span>
        <span class="nome">${z.nome}<small class="muted" style="display:block;font-size:12px">${Math.round(z.de * 100)}–${Math.round(z.ate * 100)}% da VMA</small></span>
        <span class="faixa">${C.fmtRitmo(z.ritmoDe)}–${C.fmtRitmo(z.ritmoAte)}<small>${C.fmtNum(z.velDe)}–${C.fmtNum(z.velAte)} km/h</small></span>
      </div>`).join('')}</div></div>
    <div class="cartao"><h2>Previsões de 400 m à maratona</h2>
      <div class="previsoes">${r.previsoes.map(p => `
        <div class="prev"><span class="sobre">${p.nome}</span><span class="t num">${C.fmtTempo(p.tempo_s)}</span><span class="nota">${C.fmtRitmo(p.ritmo_s)}/km</span></div>`).join('')}
      </div>
      <p class="nota" style="margin-top:12px">Previsão de Riegel (expoente 1,06) a partir do seu teste. Quanto mais longe da distância testada, maior a margem de erro.</p>
    </div>`;
}

function resEsteira() {
  const e = C.calibrarEsteira({ distEsteira_m: estado.esteira.distEsteira_m, distReal_m: estado.esteira.distReal_m, ...estado.esteira });
  const r = calibragemCorrida();
  const sentido = Math.abs(e.erroPct) < 0.5 ? 'O painel está correto.'
    : e.erroPct < 0 ? `O painel marca ${C.fmtNum(-e.erroPct)}% a mais do que você corre.` : `O painel marca ${C.fmtNum(e.erroPct)}% a menos do que você corre.`;
  const linhas = r.zonas.map(z => {
    const vel = (z.velDe + z.velAte) / 2;
    const p = C.painelEsteira(vel, 0, e);
    return `<tr><td><b style="color:${COR_ZONA[z.z - 1]}">Z${z.z}</b> ${z.nome}</td><td class="n">${C.fmtNum(vel)}</td><td class="n"><b>${C.fmtNum(p.vel)}</b>${p.limitadaVel ? ' <span class="mais">máx</span>' : ''}</td><td class="n">${C.fmtNum(p.incl)}%</td></tr>`;
  }).join('');
  const z5 = r.zonas[4].velAte / e.fator;
  return `
    <div class="destaques">
      ${destaque('Fator', C.fmtNum(e.fator, 3), '', true)}
      ${destaque('Erro do painel', `${e.erroPct > 0 ? '+' : ''}${C.fmtNum(e.erroPct)}`, '%')}
      ${destaque('Limites', `${C.fmtNum(e.velMax)}`, `km/h · ${C.fmtNum(e.inclMax)}%`)}
    </div>
    <div class="explica"><b>${sentido}</b> O Alive converte cada alvo para o número que você precisa digitar no painel.</div>
    ${z5 > e.velMax ? `<div class="aviso">A sua Z5 pede ${C.fmtNum(z5)} km/h no painel, acima do limite de ${C.fmtNum(e.velMax)} km/h. Nesses trechos o painel fica no máximo; prefira tiros mais longos em Z4 ou corra a Z5 na pista.</div>` : ''}
    <div class="cartao"><h2>Seu ritmo real → o que digitar</h2>
      <div class="tabela-rola"><table>
        <thead><tr><th>Zona</th><th class="n">Real km/h</th><th class="n">Painel km/h</th><th class="n">Incl.</th></tr></thead>
        <tbody>${linhas}</tbody></table></div>
      <p class="nota" style="margin-top:10px">As zonas vêm da sua calibragem de corrida (VMA ${C.fmtNum(r.vma)} km/h).</p>
    </div>`;
}

function resCaminhada() {
  const r = C.calibrarCaminhada(estado.caminhada);
  return `
    <div class="destaques">
      ${destaque('Passada', C.fmtNum(r.passada_m * 100, 0), 'cm', true)}
      ${destaque('Cadência', C.fmtNum(r.cadencia, 0), 'passos/min')}
      ${destaque('Ritmo', C.fmtRitmo(r.ritmo_s), '/km')}
      ${destaque('Velocidade', C.fmtNum(r.vel), 'km/h')}
    </div>
    <div class="cartao"><h2>Para usar no dia a dia</h2>
      <div class="tabela-rola"><table><tbody>
        <tr><td>Passos por quilômetro</td><td class="n"><b>${Math.round(r.passosPorKm)}</b></td></tr>
        <tr><td>Passos para 5 km</td><td class="n"><b>${Math.round(r.passosPorKm * 5).toLocaleString('pt-BR')}</b></td></tr>
        <tr><td>Distância de 10 mil passos</td><td class="n"><b>${C.fmtNum(r.passada_m * 10, 2)} km</b></td></tr>
        <tr><td>Caminhada rápida (cadência +10%)</td><td class="n"><b>${C.fmtRitmo(r.ritmo_s / 1.1)}/km</b></td></tr>
      </tbody></table></div>
      <p class="nota" style="margin-top:10px">Use a passada para corrigir o podômetro do relógio. A caminhada rápida supõe a mesma passada.</p>
    </div>`;
}

function resCiclismo() {
  const r = C.calibrarCiclismo(estado.ciclismo);
  return `
    <div class="destaques">
      ${destaque('FTP', Math.round(r.ftp), 'W', true)}
      ${destaque('Relação', C.fmtNum(r.wkg, 2), 'W/kg')}
    </div>
    <div class="cartao"><h2>Zonas de potência</h2><div class="zonas">${r.zonas.map(z => `
      <div class="zona" style="--cor:${COR_ZONA[z.z - 1]}">
        <span class="z">Z${z.z}</span>
        <span class="nome">${z.nome}<small class="muted" style="display:block;font-size:12px">${Math.round(z.de * 100)}${z.ate ? `–${Math.round(z.ate * 100)}` : '+'}% do FTP</small></span>
        <span class="faixa">${z.wAte ? `${z.wDe}–${z.wAte}` : `${z.wDe}+`} W</span>
      </div>`).join('')}</div>
      <p class="nota" style="margin-top:12px">FTP estimado como 95% da potência média de 20 min.</p>
    </div>`;
}

function resNatacao() {
  const { t400, t200 } = estado.natacao;
  if (!(t400 > t200)) return `<div class="aviso">O tempo dos 400 m precisa ser maior que o dos 200 m.</div>`;
  const r = C.calibrarNatacao(estado.natacao);
  return `
    <div class="destaques">
      ${destaque('Ritmo crítico', C.fmtTempo(r.ritmo100), '/100 m', true)}
      ${destaque('Velocidade', C.fmtNum(r.css, 2), 'm/s')}
    </div>
    <div class="cartao"><h2>Faixas por 100 m</h2><div class="zonas">${r.faixas.map((f, i) => `
      <div class="zona" style="--cor:${COR_ZONA[[0, 1, 3, 4][i]]}"><span class="z">${i + 1}</span><span class="nome">${f.nome}</span><span class="faixa">${C.fmtTempo(f.ritmo100)}</span></div>`).join('')}</div>
      <p class="nota" style="margin-top:12px">Ritmo crítico = 200 m ÷ (T400 − T200). Refaça o teste a cada 6 a 8 semanas.</p>
    </div>`;
}
