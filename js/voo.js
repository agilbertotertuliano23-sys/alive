// Alive · sobrevoo 3D em tela cheia: a cidade, o percurso se desenhando e os números no topo
import * as V from './voo-camera.js';
import * as M from './voo-mapa.js';
import * as C from './calc.js';
import { CIDADE } from './cidade.js';

// velocidade da sessão gravada ao passar pela distância d (km/h)
export function velocidadeEm(amostras, d) {
  if (!amostras || amostras.length < 2) return null;
  let i = amostras.findIndex(a => a[2] >= d);
  if (i < 1) i = i === 0 ? 1 : amostras.length - 1;
  const a = amostras[Math.max(0, i - 3)], b = amostras[Math.min(amostras.length - 1, i + 2)];
  return b[1] > a[1] ? ((b[2] - a[2]) / (b[1] - a[1])) * 3.6 : 0;
}

// sem `item` é o passeio pela cidade; com `item`, o percurso daquela sessão
export function abrirVoo(item = null) {
  const doc = globalThis.document;
  if (!doc?.body?.append) return false;
  const pontos = item?.rota ? item.rota.flat() : CIDADE.circuito;
  const rota = V.medir(pontos);
  const sessao = !!item?.amostras;
  const tempos = V.roteiro(rota);
  const naCidade = V.metros(pontos[0], CIDADE.circuito[0]) < 8000;
  const titulo = naCidade ? `${CIDADE.nome} · ${CIDADE.uf}` : item.nome;
  const distancia = item?.resumo.dist || rota.total;
  const lugares = naCidade ? CIDADE.lugares : [];

  doc.querySelector('.voo')?.remove();
  const el = doc.createElement('div');
  el.className = 'voo';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `Sobrevoo: ${titulo}`);
  el.innerHTML = `
    <div class="voo-mapa"></div>
    <header class="voo-topo">
      <strong>${titulo}</strong>
      <div>
        <p><span>${sessao ? 'Velocidade' : 'Percurso'}</span><b data-v="vel">0</b><small>${sessao ? 'km/h' : 'km'}</small></p>
        <p><span>Distância</span><b data-v="dist">0,0</b><small>km</small></p>
        <p><span>Elevação</span><b data-v="alt">—</b><small>m</small></p>
      </div>
    </header>
    <div class="voo-nome" data-v="nome" hidden><h2 class="cartaz">${naCidade ? CIDADE.nome : ''}</h2><span>${naCidade ? CIDADE.uf : ''}</span></div>
    <div class="voo-aviso" data-v="aviso">Carregando o mapa…</div>
    <footer class="voo-barra">
      <button type="button" data-voo="tocar" aria-label="Pausar ou continuar">❚❚</button>
      <input type="range" min="0" max="${tempos.total.toFixed(1)}" step="0.1" value="0" aria-label="Posição do sobrevoo">
      <button type="button" data-voo="ritmo">1x</button>
      <button type="button" data-voo="cidade">Cidade</button>
      <button type="button" data-voo="fechar" aria-label="Fechar">✕</button>
    </footer>`;
  doc.body.append(el);

  const q = k => el.querySelector(`[data-v="${k}"]`);
  const barra = el.querySelector('input');
  let mapa, corredor, marcos = [], t = 0, antes = null, tocando = true, ritmo = 1, rumo = null, vivo = true;

  function fechar() {
    vivo = false;
    mapa?.remove();
    el.remove();
    removeEventListener('hashchange', fechar);
  }
  addEventListener('hashchange', fechar);

  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-voo]');
    if (!b) return;
    const acao = b.dataset.voo;
    if (acao === 'fechar') return fechar();
    if (acao === 'ritmo') { ritmo = ritmo === 1 ? 2 : ritmo === 2 ? 0.5 : 1; b.textContent = `${ritmo}x`; return; }
    if (acao === 'cidade') { t = tempos.total; tocando = true; }
    if (acao === 'tocar') { if (t >= tempos.total) t = 0; tocando = !tocando; }
    el.querySelector('[data-voo="tocar"]').textContent = tocando ? '❚❚' : '▶';
  });
  barra.addEventListener('input', () => { t = Number(barra.value); rumo = null; });

  function quadro(agora) {
    if (!vivo) return;
    const dt = antes == null ? 0 : Math.min(0.1, (agora - antes) / 1000);
    antes = agora;
    if (tocando) t += dt * ritmo;   // depois do fim o relógio segue: a cidade continua girando
    const c = V.quadroEm(rota, t, Math.min(el.clientWidth, el.clientHeight));
    // o rumo acompanha com atraso, para as esquinas não darem tranco
    rumo = rumo == null || c.fase !== 'percurso' ? c.bearing : rumo + ((((c.bearing - rumo) % 360) + 540) % 360 - 180) * (1 - Math.exp(-dt * 1.8));
    const colado = c.fase === 'percurso';
    mapa.jumpTo({ center: [c.lon, c.lat], zoom: c.zoom, pitch: c.pitch, bearing: rumo, padding: { top: colado ? el.clientHeight * 0.3 : 0, bottom: 0, left: 0, right: 0 } });

    const p = V.pontoEm(rota, c.d);
    const acabou = c.fase === 'sobe' || c.fase === 'fim';
    mapa.getSource('feito').setData(M.linha([...pontos.slice(0, p.i + 1).map(x => [x[1], x[0]]), [p.lon, p.lat]]));
    corredor.setLngLat([p.lon, p.lat]);
    for (const m of marcos) m.el.classList.toggle('visivel', !colado || V.metros([p.lat, p.lon], [m.lat, m.lon]) < 260);

    const fr = c.d / rota.total;
    q('dist').textContent = C.fmtNum((fr * distancia) / 1000, 1);
    q('vel').textContent = sessao ? (colado ? C.fmtNum(velocidadeEm(item.amostras, fr * distancia) || 0, 0) : '0') : C.fmtNum(rota.total / 1000, 1);
    const alt = M.altitude(p.lat, p.lon);
    if (alt != null) q('alt').textContent = C.fmtNum(alt, 0);
    q('nome').hidden = !(naCidade && (c.fase === 'cidade' || c.fase === 'fim'));
    if (!barra.matches(':active')) barra.value = Math.min(t, tempos.total);
    el.classList.toggle('terminou', acabou);
    requestAnimationFrame(quadro);
  }

  M.carregarMapa().then(lib => {
    if (!vivo) return;
    const inicial = V.quadroEm(rota, 0, Math.min(el.clientWidth, el.clientHeight));
    mapa = new lib.Map({ container: el.querySelector('.voo-mapa'), style: M.ESTILO, center: [inicial.lon, inicial.lat], zoom: inicial.zoom,
      pitch: inicial.pitch, maxPitch: 75, interactive: false, attributionControl: { compact: true } });
    mapa.on('load', () => {
      M.porRota(mapa, pontos);
      const marca = (classe, texto, lat, lon) => {
        const d = doc.createElement('div');
        d.className = classe;
        d.textContent = texto;
        new lib.Marker({ element: d, anchor: classe === 'voo-corredor' ? 'center' : 'bottom' }).setLngLat([lon, lat]).addTo(mapa);
        return { el: d, lat, lon };
      };
      marcos = lugares.map(l => marca('voo-lugar', l.nome, l.lat, l.lon));
      corredor = new lib.Marker({ element: Object.assign(doc.createElement('div'), { className: 'voo-corredor' }) }).setLngLat([pontos[0][1], pontos[0][0]]).addTo(mapa);
      pontos.filter((_, i) => i % 20 === 0).forEach(x => M.altitude(x[0], x[1]));   // adianta o relevo
      q('aviso').hidden = true;
      requestAnimationFrame(quadro);
    });
  }).catch(() => {
    q('aviso').textContent = 'Não deu para carregar o mapa 3D. O sobrevoo precisa de internet.';
  });
  return true;
}
