// Alive · maquete da região de Princesa Isabel: girar, aproximar, escolher rota e percorrer
import * as T from '../../assets/vendor/three/three.module.min.js';
import { criarRelevo, medirRota, adensar, pares, UNIDADE as U, EXAGERO } from './relevo.js';
import * as G from './malhas.js';
import { CIDADE } from '../cidade.js';
import { abrirVoo } from '../voo.js';
import * as C from '../calc.js';

const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const FOV = 35;

function geometria({ pos, cor, idx, lado }) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(cor), 3));
  if (lado) g.setAttribute('lado', new T.BufferAttribute(new Float32Array(lado), 3));
  if (idx) g.setIndex(new T.BufferAttribute(idx, 1));
  return g;
}

// material das fitas: a largura cresce com a distância da câmera para as vias não sumirem
function materialFita(escala, extra = {}, fator = 1) {
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, ...extra });
  m.onBeforeCompile = s => {
    s.uniforms.uEscala = escala;
    s.vertexShader = `attribute vec3 lado;\nuniform float uEscala;\n${s.vertexShader}`
      .replace('#include <begin_vertex>', `vec3 transformed = position + lado * uEscala * ${fator.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `fita${fator}`;
  return m;
}

// bloco ou cone com as faces já sombreadas, repetido em cada casa ou árvore
function sombreada(base) {
  const g = base.toNonIndexed();
  g.translate(0, 0.5, 0);
  const n = g.getAttribute('normal'), cor = [];
  for (let i = 0; i < n.count; i++) {
    const tom = n.getY(i) > 0.7 ? 1 : 0.55 + 0.25 * Math.max(0, -n.getX(i)) + 0.12 * Math.max(0, n.getZ(i));
    cor.push(tom, tom, tom);
  }
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(cor), 3));
  return g;
}

function repetir(base, lista, relevo, medidas) {
  const mesh = new T.InstancedMesh(sombreada(base), new T.MeshBasicMaterial({ vertexColors: true }), lista.length);
  const boneco = new T.Object3D(), tinta = new T.Color();
  lista.forEach((c, i) => {
    const { escala, cor, giro = 0 } = medidas(c);
    boneco.position.set(c.x / U, relevo.y(c.x, c.z), c.z / U);
    boneco.rotation.set(0, giro, 0);
    boneco.scale.set(...escala);
    boneco.updateMatrix();
    mesh.setMatrixAt(i, boneco.matrix);
    mesh.setColorAt(i, tinta.setRGB(...cor));
  });
  mesh.frustumCulled = false;
  return mesh;
}

const PAREDES = [[0.72, 0.62, 0.55], [0.55, 0.63, 0.74], [0.8, 0.75, 0.66], [0.62, 0.45, 0.4], [0.5, 0.58, 0.55]];

function montarCena(dados, relevo, escala) {
  const cena = new T.Scene();
  cena.fog = new T.Fog(G.COR.fundo, 100, 400);
  cena.add(new T.Mesh(geometria(G.terreno(relevo)), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
  const vias = new T.Mesh(geometria(G.estradas(relevo, dados)), materialFita(escala, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  vias.frustumCulled = false;
  cena.add(vias);

  for (const plano of dados.acudes) {
    const pts = pares(plano).filter(([x, z]) => Math.hypot(x, z) <= relevo.raio);
    if (pts.length < 3) continue;
    const y = pts.reduce((t, [x, z]) => t + relevo.y(x, z), 0) / pts.length + 0.12;
    const faces = T.ShapeUtils.triangulateShape(pts.map(([x, z]) => new T.Vector2(x, z)), []);
    const pos = faces.flat().flatMap(i => [pts[i][0] / U, y, pts[i][1] / U]);
    cena.add(new T.Mesh(geometria({ pos, cor: faces.flat().flatMap(() => G.COR.agua) }), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
  }

  cena.add(repetir(new T.BoxGeometry(1, 1, 1), G.casas(relevo, dados), relevo, c => ({
    giro: c.giro,
    escala: [c.larg / U, (c.alt / U) * EXAGERO, c.prof / U],
    cor: c.real ? [0.95, 0.9, 0.78] : PAREDES[Math.floor(c.tom * PAREDES.length) % PAREDES.length],
  })));
  cena.add(repetir(new T.ConeGeometry(0.5, 1, 5), G.arvores(relevo, dados), relevo, a => ({
    escala: [(a.alt * 1.1) / U, (a.alt / U) * EXAGERO, (a.alt * 1.1) / U],
    cor: [0.2, 0.36 + (a.alt % 3) * 0.03, 0.32],
  })));
  return cena;
}

export async function abrirMaquete() {
  const doc = globalThis.document;
  if (!doc?.body?.append) return false;
  doc.querySelector('.maq')?.remove();
  const el = doc.createElement('div');
  el.className = 'maq';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `Maquete de ${CIDADE.nome} e região`);
  el.innerHTML = `
    <div class="maq-cena"></div>
    <div class="maq-nomes"></div>
    <header class="maq-topo">
      <div><span>Maquete da região</span><h2 class="cartaz pequeno">${CIDADE.nome}</h2></div>
      <button type="button" data-maq="fechar" aria-label="Fechar">✕</button>
    </header>
    <p class="maq-aviso">Montando a maquete…</p>
    <div class="maq-zoom">
      <button type="button" data-maq="mais" aria-label="Aproximar">+</button>
      <button type="button" data-maq="menos" aria-label="Afastar">−</button>
      <button type="button" data-maq="girar" aria-label="Girar">⟳</button>
    </div>
    <footer class="maq-base">
      <div class="maq-vistas">
        <button type="button" data-maq="regiao">Região</button>
        <button type="button" data-maq="cidade">Cidade</button>
        <button type="button" data-maq="flores">Flores</button>
      </div>
      <div class="maq-rotas"></div>
      <div class="maq-acoes" hidden>
        <button type="button" class="botao-cartaz" data-maq="percorrer">Percorrer</button>
        <button type="button" class="pilula" data-maq="satelite">Ver no satélite</button>
      </div>
      <small>Ruas, água e relevo reais (© OpenStreetMap · Mapzen). Casas e mato são ilustrativos.</small>
    </footer>`;
  doc.body.append(el);

  const controle = new AbortController();
  let renderer, quadroPedido = 0, fechado = false;
  function fechar() {
    fechado = true;
    controle.abort();
    cancelAnimationFrame(quadroPedido);
    renderer?.dispose();
    renderer?.forceContextLoss();
    el.remove();
  }
  addEventListener('hashchange', fechar, { signal: controle.signal });
  el.querySelector('[data-maq="fechar"]').addEventListener('click', fechar);
  const aviso = el.querySelector('.maq-aviso');

  let dados;
  try {
    dados = await (await fetch('assets/regiao/regiao.json')).json();
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  } catch {
    aviso.textContent = 'Não deu para montar a maquete neste aparelho.';
    return false;
  }
  if (fechado) return false;

  const relevo = criarRelevo(dados);
  const escala = { value: 1 };
  renderer.outputColorSpace = T.LinearSRGBColorSpace;   // as cores já vêm prontas
  renderer.setClearColor(G.COR.fundo);
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  el.querySelector('.maq-cena').append(renderer.domElement);
  const camera = new T.PerspectiveCamera(FOV, 1, 0.5, 6000);
  const cena = montarCena(dados, relevo, escala);

  // ---------- vistas ----------
  const distRegiao = () => (relevo.raio / U) * 1.02 / (Math.tan((FOV * Math.PI) / 360) * Math.min(1, camera.aspect));
  const emCidade = nome => { const l = dados.lugares.find(x => x[0] === nome); return { x: l[2] / U, z: l[3] / U }; };
  const vistas = {
    regiao: () => ({ x: 0, z: 10, dist: distRegiao(), azim: 0, incl: 0.95 }),
    cidade: () => ({ ...emCidade('Princesa Isabel'), dist: 34, azim: 0.5, incl: 0.66 }),
    flores: () => ({ ...emCidade('Flores'), dist: 34, azim: -0.6, incl: 0.66 }),
  };
  const ajustarTamanho = () => {
    renderer.setSize(el.clientWidth, el.clientHeight, false);
    camera.aspect = el.clientWidth / el.clientHeight;
    camera.updateProjectionMatrix();
  };
  ajustarTamanho();
  let atual = { ...vistas.regiao(), azim: -0.8 }, meta = vistas.regiao(), percurso = null;

  // ---------- rotas ----------
  const rotas = dados.rotas.map(r => ({ ...r }));
  rotas.unshift({ nome: 'Circuito da cidade', pontos: CIDADE.circuito });
  const corredor = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
  corredor.renderOrder = 5;
  corredor.visible = false;
  cena.add(corredor);
  for (const r of rotas) {
    Object.assign(r, medirRota(relevo, r.pontos));
    r.xz = adensar(r.pontos.map(([la, lo]) => relevo.xz(la, lo)), 40);
    const linha = G.fita(G.vazia(), relevo, r.xz, 0.3, [1, 1, 1], 0.2);
    const cor = new T.Color();
    r.malhas = [[2.8, 0.22], [1, 1]].map(([fator, opacidade]) => {
      const mat = materialFita(escala, { transparent: true, opacity: opacidade, depthTest: false, depthWrite: false }, fator);
      const m = new T.Mesh(geometria(linha), mat);
      m.frustumCulled = false;
      m.renderOrder = 3;
      cena.add(m);
      return m;
    });
    r.pintar = sim => r.malhas.forEach(m => {
      m.material.color = sim ? cor.setRGB(1, 0.36, 0.05) : new T.Color(0.45, 0.75, 1);
      m.visible = sim || m === r.malhas[1];
    });
    r.pintar(false);
  }
  let escolhida = null;
  el.querySelector('.maq-rotas').innerHTML = rotas.map((r, i) => `<button type="button" data-rota="${i}">
    <b>${r.nome}</b><span>${C.fmtNum(r.dist / 1000, 1)} km · +${C.fmtNum(r.subida, 0)} m</span></button>`).join('');

  function escolher(i) {
    escolhida = rotas[i];
    percurso = null;
    rotas.forEach(r => r.pintar(r === escolhida));
    el.querySelectorAll('[data-rota]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    el.querySelector('.maq-acoes').hidden = false;
    const xs = escolhida.xz.map(p => p[0]), zs = escolhida.xz.map(p => p[1]);
    const meio = v => (Math.min(...v) + Math.max(...v)) / 2;
    const raio = Math.max(...escolhida.xz.map(([x, z]) => Math.hypot(x - meio(xs), z - meio(zs)))) / U;
    meta = { x: meio(xs) / U, z: meio(zs) / U, azim: 0, incl: 0.95,
      dist: (raio * 1.3) / (Math.tan((FOV * Math.PI) / 360) * Math.min(1, camera.aspect)) };
    corredor.visible = true;
    corredor.userData.f = 0;
    pedir();
  }

  // ---------- nomes ----------
  const caixa = el.querySelector('.maq-nomes');
  const nomes = [
    ...dados.lugares.map(([nome, tipo, x, z]) => ({ nome, tipo, x, z, ate: { town: 1e9, village: 700, hamlet: 260, farm: 90 }[tipo] })),
    ...CIDADE.lugares.map(l => { const [x, z] = relevo.xz(l.lat, l.lon); return { nome: l.nome, tipo: 'ponto', x, z, ate: 60 }; }),
  ].filter(n => Math.hypot(n.x, n.z) <= relevo.raio).map(n => {
    const s = doc.createElement('span');
    s.className = n.tipo;
    s.textContent = n.nome;
    s.hidden = true;
    caixa.append(s);
    return { ...n, el: s };
  });
  const v = new T.Vector3();
  function posicionarNomes() {
    const postos = [], w = el.clientWidth, h = el.clientHeight;
    for (const n of nomes) {
      let visivel = atual.dist < n.ate && !(n.tipo === 'town' && atual.dist < 20);
      if (visivel) {
        v.set(n.x / U, relevo.y(n.x, n.z) + 0.3, n.z / U).project(camera);
        const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, lw = n.nome.length * 6.4 + 14;
        visivel = v.z < 1 && x > 0 && x < w && y > 70 && y < h - 190 && !postos.some(p => Math.abs(p.x - x) < (p.lw + lw) / 2 && Math.abs(p.y - y) < 20);
        if (visivel) { postos.push({ x, y, lw }); n.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
      }
      n.el.hidden = !visivel;
    }
  }

  // ---------- desenho (só quando algo se move) ----------
  function pedir() { if (!quadroPedido && !fechado) quadroPedido = requestAnimationFrame(desenhar); }
  let antes = 0;
  function desenhar(agora) {
    quadroPedido = 0;
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    if (percurso) {
      percurso.t += dt;
      const f = Math.min(1, percurso.t / percurso.dura);
      const pts = escolhida.xz, k = f * (pts.length - 1), i = Math.floor(k), a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
      const longe = pts[Math.min(i + 12, pts.length - 1)];
      corredor.userData.f = f;
      const rumo = Math.atan2(-(longe[0] - a[0]), -(longe[1] - a[1]));
      const volta = ((((rumo - meta.azim) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      meta = { x: (a[0] + (b[0] - a[0]) * (k - i)) / U, z: (a[1] + (b[1] - a[1]) * (k - i)) / U, dist: 16, incl: 0.55, azim: meta.azim + volta * Math.min(1, dt * 1.5) };
      if (f >= 1) percurso = null;
    }
    const m = 1 - Math.exp(-dt * 4);
    let falta = 0;
    for (const k of ['x', 'z', 'azim', 'incl']) { falta += Math.abs(meta[k] - atual[k]); atual[k] += (meta[k] - atual[k]) * m; }
    falta += Math.abs(Math.log(meta.dist / atual.dist)) * 10;
    atual.dist *= (meta.dist / atual.dist) ** m;

    const yAlvo = relevo.y(atual.x * U, atual.z * U);
    camera.position.set(atual.x + atual.dist * Math.cos(atual.incl) * Math.sin(atual.azim), yAlvo + atual.dist * Math.sin(atual.incl),
      atual.z + atual.dist * Math.cos(atual.incl) * Math.cos(atual.azim));
    camera.lookAt(atual.x, yAlvo, atual.z);
    camera.near = Math.max(0.5, atual.dist * 0.05);   // mantém a precisão de profundidade ao afastar
    camera.updateProjectionMatrix();
    escala.value = limitar(atual.dist / 35, 0.8, 9);
    cena.fog.near = atual.dist * 1.1;
    cena.fog.far = atual.dist * 3;
    if (corredor.visible) {
      const pts = escolhida.xz, p = pts[Math.round((corredor.userData.f || 0) * (pts.length - 1))];
      corredor.position.set(p[0] / U, relevo.y(p[0], p[1]) + 0.25, p[1] / U);
      corredor.scale.setScalar(atual.dist * 0.007);
    }
    camera.updateMatrixWorld();
    renderer.render(cena, camera);
    posicionarNomes();
    if (percurso || falta > 0.01) pedir();
  }

  // ---------- controles ----------
  const zoom = f => { meta = { ...meta, dist: limitar(meta.dist * f, 8, distRegiao() * 1.2) }; pedir(); };
  function arrastar(dx, dy) {
    percurso = null;
    const k = (2 * atual.dist * Math.tan((FOV * Math.PI) / 360)) / el.clientHeight;
    const limite = relevo.raio / U;
    const x = meta.x - k * (dx * Math.cos(meta.azim) + (dy / Math.sin(meta.incl)) * Math.sin(meta.azim));
    const z = meta.z - k * (-dx * Math.sin(meta.azim) + (dy / Math.sin(meta.incl)) * Math.cos(meta.azim));
    meta = { ...meta, x: limitar(x, -limite, limite), z: limitar(z, -limite, limite) };
    Object.assign(atual, { x: meta.x, z: meta.z });
    pedir();
  }
  const dedos = new Map();
  const tela = renderer.domElement;
  const par = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), y: (a.y + b.y) / 2 }; };
  tela.addEventListener('pointerdown', ev => { dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, girar: ev.button === 2 || ev.shiftKey }); tela.setPointerCapture(ev.pointerId); });
  tela.addEventListener('pointermove', ev => {
    const p = dedos.get(ev.pointerId);
    if (!p) return;
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
    const antesPar = dedos.size === 2 ? par() : null;
    p.x = ev.clientX; p.y = ev.clientY;
    if (antesPar) {   // dois dedos: pinça aproxima, torção gira, subir e descer inclina
      const d = par();
      const giro = Math.atan2(Math.sin(d.a - antesPar.a), Math.cos(d.a - antesPar.a));
      meta = { ...meta, azim: meta.azim + giro, incl: limitar(meta.incl + (d.y - antesPar.y) * 0.004, 0.25, 1.45) };
      zoom(antesPar.d / (d.d || 1));
    } else if (p.girar) {
      meta = { ...meta, azim: meta.azim - dx * 0.006, incl: limitar(meta.incl + dy * 0.004, 0.25, 1.45) };
      pedir();
    } else arrastar(dx, dy);
  });
  for (const fim of ['pointerup', 'pointercancel']) tela.addEventListener(fim, ev => dedos.delete(ev.pointerId));
  tela.addEventListener('contextmenu', ev => ev.preventDefault());
  tela.addEventListener('wheel', ev => { ev.preventDefault(); zoom(ev.deltaY > 0 ? 1.18 : 1 / 1.18); }, { passive: false });

  el.addEventListener('click', ev => {
    const r = ev.target.closest('[data-rota]');
    if (r) return escolher(Number(r.dataset.rota));
    const acao = ev.target.closest('[data-maq]')?.dataset.maq;
    if (vistas[acao]) { percurso = null; meta = vistas[acao](); pedir(); }
    else if (acao === 'mais') zoom(1 / 1.6);
    else if (acao === 'menos') zoom(1.6);
    else if (acao === 'girar') { meta = { ...meta, azim: meta.azim + Math.PI / 4 }; pedir(); }
    else if (acao === 'percorrer' && escolhida) { percurso = { t: 0, dura: limitar(escolhida.dist / 250, 20, 70) }; pedir(); }
    else if (acao === 'satelite' && escolhida) {
      const item = { nome: escolhida.nome, rota: [escolhida.pontos], resumo: { dist: escolhida.dist } };
      fechar();
      abrirVoo(item);
    }
  });
  addEventListener('resize', () => { ajustarTamanho(); pedir(); }, { signal: controle.signal });
  aviso.hidden = true;
  pedir();
  return true;
}
