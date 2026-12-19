import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {carregarPersonagens, pousar, PASSOS, PARADO, FADE} from './personagens.js'
import {ligarEntrada} from './entrada.js'
import {ligarControles} from './controles.js'
import {janelaArrastavel} from './janela.js'

const $ = id => document.getElementById(id)
const params = new URLSearchParams(location.search)

// ---------- cena ----------
const renderer = new T.WebGLRenderer({antialias: true, alpha: true})
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
document.body.appendChild(renderer.domElement)

const scene = new T.Scene()
scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture
scene.fog = new T.Fog(0x14171d, 7, 26)
const sol = new T.DirectionalLight(0xffffff, 1.8)
sol.castShadow = true
sol.shadow.mapSize.set(1024, 1024)
Object.assign(sol.shadow.camera, {left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: .5, far: 9})
sol.shadow.bias = -.0015
sol.shadow.normalBias = .012
scene.add(sol, sol.target)

// Plano em malha: a sombra e a grade acompanham quem anda (a grade pula de unidade em unidade,
// por isso parece parada no mundo). Quadrado fino = 1/4 de unidade; linha forte = 1 unidade,
// que é a altura do Mordecai. Os eixos X (vermelho) e Z (azul) cruzam na origem e ficam fixos.
const sombra = new T.Mesh(new T.PlaneGeometry(10, 10), new T.ShadowMaterial({opacity: .34, depthWrite: false}))
sombra.rotation.x = -Math.PI / 2
sombra.receiveShadow = true
scene.add(sombra)
const piso = new T.Group()
const fina = new T.GridHelper(40, 160, 0x9fb0c8, 0x9fb0c8)
Object.assign(fina.material, {transparent: true, opacity: .22})
const forte = new T.GridHelper(40, 40, 0x9fb0c8, 0x9fb0c8)
Object.assign(forte.material, {transparent: true, opacity: .55})
fina.position.y = .001
forte.position.y = .0015
piso.add(fina, forte)
scene.add(piso)
const tinta = (cor, o) => new T.MeshBasicMaterial({color: cor, transparent: true, opacity: o, side: T.DoubleSide})
const eixoX = new T.Mesh(new T.PlaneGeometry(400, .03), tinta(0xe5645a, .8))
const eixoZ = new T.Mesh(new T.PlaneGeometry(.03, 400), tinta(0x5a8fe5, .8))
for (const e of [eixoX, eixoZ]) { e.rotation.x = -Math.PI / 2; e.position.y = .003; scene.add(e) }

const camera = new T.PerspectiveCamera(30, innerWidth / innerHeight, .05, 80)
const controls = new OrbitControls(camera, renderer.domElement)
Object.assign(controls, {enableDamping: true, autoRotateSpeed: 2, minDistance: 1, maxDistance: 12, maxPolarAngle: Math.PI / 2 - .02})
controls.target.set(0, .5, 0)

// ---------- personagens ----------
const todos = await carregarPersonagens(scene)
const estado = {controle: 'ambos', passo: PASSOS[0], mult: 1, vAtual: 0, tpose: false}
const controlados = () => estado.controle === 'ambos' ? todos : todos.filter(p => p.id === estado.controle)

// ---------- câmera ----------
const centro = new T.Vector3(), centroAntes = new T.Vector3()
let meta = null
function calcularCentro(lista) {
  centro.set(0, 0, 0)
  for (const p of lista) { centro.x += p.x; centro.z += p.z }
  centro.x /= lista.length; centro.z /= lista.length
  return centro
}
function enquadrar(nome, pular) {
  const lista = controlados()
  const c = calcularCentro(lista)
  const az = lista[0].rumo + {tres: Math.PI - .45, tras: Math.PI, frente: 0, lado: Math.PI / 2, topo: 0}[nome]
  const raio = 4.2 * Math.max(1, .9 / camera.aspect)
  const alvo = new T.Vector3(c.x, .45, c.z)
  const pos = nome === 'topo'
    ? new T.Vector3(c.x, raio * 1.1, c.z + .01)
    : new T.Vector3(c.x + Math.sin(az) * raio, .7, c.z + Math.cos(az) * raio)
  meta = {alvo, pos}
  if (pular) { controls.target.copy(alvo); camera.position.copy(pos) }
  centroAntes.copy(c)
  document.querySelectorAll('button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === nome))
}
controls.addEventListener('start', () => { meta = null; document.querySelectorAll('button[data-v]').forEach(b => b.classList.remove('on')) })
function reiniciar() {
  for (const p of todos) { p.x = p.xInicial; p.z = 0; p.rumo = 0; pousar(p) }
  enquadrar('tres', true)
}
todos.forEach(p => { p.xInicial = p.x })

// ---------- interface ----------
const teclas = ligarEntrada({passos: PASSOS, escolherPasso: id => ui.escolherPasso(id)})
const ui = ligarControles({todos, estado, enquadrar, reiniciar, controls})
janelaArrastavel($('hud'), $('hudTopo'), $('hudMin'), 'alive-arena-hud')
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
})
ui.escolherPasso(params.get('passo') || 'andar')
enquadrar(params.get('v') || 'tres', true)
$('msg').textContent = 'Setas ou WASD andam · Shift corre · arraste para girar a câmera'

// ---------- laço ----------
const fw = new T.Vector3(), dir = new T.Vector3()
const volta = a => Math.atan2(Math.sin(a), Math.cos(a))
function trocar(p, clipe) {
  const prox = p.acoes[clipe]
  if (prox === p.atual) return
  prox.reset().play()
  if (p.atual) prox.crossFadeFrom(p.atual, FADE, false)
  p.atual = prox
}
todos.forEach(p => trocar(p, PARADO))

function passo(dt) {
  const ctrl = controlados()
  if (estado.tpose) {                                // mostra o esqueleto no repouso (T-pose)
    for (const p of todos) {
      p.mixer.stopAllAction(); p.atual = null
      p.modelo.traverse(o => { if (o.isSkinnedMesh) o.skeleton.pose() })
      p.lado.updateMatrixWorld(true)
    }
    return
  }
  // direção do movimento em relação à câmera (para cima = para longe dela)
  fw.set(controls.target.x - camera.position.x, 0, controls.target.z - camera.position.z)
  if (fw.lengthSq() < 1e-6) fw.set(0, 0, 1)
  fw.normalize()
  const f = (teclas.has('cima') ? 1 : 0) - (teclas.has('baixo') ? 1 : 0)
  const r = (teclas.has('dir') ? 1 : 0) - (teclas.has('esq') ? 1 : 0)
  dir.set(fw.x * f - fw.z * r, 0, fw.z * f + fw.x * r)
  const movendo = dir.lengthSq() > 0
  if (movendo) dir.normalize()

  // Shift acelera para "Correr" se o passo escolhido for mais lento
  let passoUso = estado.passo
  if (teclas.has('correr') && PASSOS.indexOf(passoUso) < 2) passoUso = PASSOS[2]
  // Cada um tem o seu passo natural (o Rigby é menor, o passo é mais curto). Quando andam juntos,
  // a velocidade no chão é a média geométrica dos dois e cada um ajusta a cadência para não patinar.
  const nats = ctrl.map(p => p.vnat[passoUso.clipe]).filter(v => v > 0)
  const vComum = nats.length ? Math.exp(nats.reduce((s, v) => s + Math.log(v), 0) / nats.length) : 0
  const vAlvo = movendo ? vComum * estado.mult : 0
  estado.vAtual += (vAlvo - estado.vAtual) * (1 - Math.exp(-dt * 6))
  if (Math.abs(vAlvo - estado.vAtual) < .002) estado.vAtual = vAlvo

  for (const p of todos) {
    const eu = ctrl.includes(p)
    trocar(p, eu && movendo ? passoUso.clipe : PARADO)
    if (eu && movendo) p.rumo += volta(Math.atan2(dir.x, dir.z) - p.rumo) * (1 - Math.exp(-dt * 10))
    if (eu) {
      p.x += Math.sin(p.rumo) * estado.vAtual * dt
      p.z += Math.cos(p.rumo) * estado.vAtual * dt
    }
    for (const m of PASSOS) {                        // cada pé apoiado anda na velocidade do chão
      const v = p.vnat[m.clipe]
      p.acoes[m.clipe].timeScale = eu && v ? Math.max(.05, estado.vAtual / v) : 1
    }
    p.mixer.update(dt)
    pousar(p)
  }

  // a câmera acompanha quem está sendo controlado
  const c = calcularCentro(ctrl)
  const dx = c.x - centroAntes.x, dz = c.z - centroAntes.z
  centroAntes.copy(c)
  controls.target.x += dx; controls.target.z += dz
  camera.position.x += dx; camera.position.z += dz
  if (meta) { meta.alvo.x += dx; meta.alvo.z += dz; meta.pos.x += dx; meta.pos.z += dz }
  piso.position.set(Math.round(c.x), 0, Math.round(c.z))
  sombra.position.set(c.x, 0, c.z)
  sol.position.set(c.x + 1.6, 2.8, c.z + 2.2)
  sol.target.position.set(c.x, .4, c.z)
  if (meta) {
    controls.target.lerp(meta.alvo, .12)
    camera.position.lerp(meta.pos, .12)
    if (camera.position.distanceTo(meta.pos) < .003) meta = null
  }
}
window.__arena = {passo, estado, todos, teclas, camera, controls, scene, renderer, enquadrar}
let ultimo = performance.now()
renderer.setAnimationLoop(() => {
  const agora = performance.now()
  const dt = Math.min((agora - ultimo) / 1000, .05)
  ultimo = agora
  if (!window.__manual) passo(dt)
  controls.update()
  renderer.render(scene, camera)
})
window.__pronto = true
