import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {retargetar, medirPasso} from './retarget.js'
import {UE_PARA_MIXAMO} from './mapas-ossos.js'

export const PARADO = 'Parado'
export const FADE = .35
export const PASSOS = [
  {id: 'andar', rotulo: 'Andar', clipe: 'Andar'},
  {id: 'trote', rotulo: 'Trote', clipe: 'CorrerPesada'},
  {id: 'correr', rotulo: 'Correr', clipe: 'CorrerDeterminada'},
  {id: 'inclinada', rotulo: 'Corrida inclinada', clipe: 'CorrerInclinada'},
  {id: 'sprint', rotulo: 'Sprint', clipe: 'Sprint'},
]
const FONTE = 'assets/personagens/sousa-vale.glb'      // só empresta o esqueleto e os clipes
const FICHAS = [
  {id: 'mordecai', nome: 'Mordecai', arquivo: 'assets/personagens/mordecai.glb', x: -.45, mapa: null, pes: /(Left|Right)ToeBase$/},
  {id: 'rigby', nome: 'Rigby', arquivo: 'assets/personagens/rigby.glb', x: .45, mapa: UE_PARA_MIXAMO, pes: /^ball_[lr]$/},
]

function montar(cena, ficha, modelo, clipes) {
  const lado = new T.Group()
  lado.add(modelo)
  cena.add(lado)
  modelo.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false } })
  const mixer = new T.AnimationMixer(modelo)
  const acoes = {}
  for (const c of clipes) acoes[c.name] = mixer.clipAction(c)
  const ajuda = new T.SkeletonHelper(modelo)       // linhas dos ossos, desligadas até o botão
  ajuda.material.depthTest = false
  ajuda.material.color.set(0x6fd3a0)
  ajuda.renderOrder = 10
  ajuda.visible = false
  cena.add(ajuda)
  let ossos = 0
  modelo.traverse(o => { if (o.isBone) ossos++ })
  return {...ficha, lado, modelo, mixer, acoes, ajuda, ossos, vnat: {}, atual: null, escalaBase: 1, escala: 1, minY: 0, x: ficha.x, y: 0, z: 0, rumo: 0}
}

export function pousar(p) { p.lado.position.set(p.x, p.y, p.z); p.lado.rotation.y = p.rumo }

// Apoia os pés no chão (mede a malha de verdade, com a pose parada aplicada).
export function apoiar(p) {
  p.acoes[PARADO].reset().play()
  p.mixer.update(0)
  p.lado.position.set(0, 0, 0)
  p.lado.rotation.y = 0
  p.lado.updateMatrixWorld(true)
  const caixa = new T.Box3().setFromObject(p.lado, true)
  p.minY = caixa.min.y / p.lado.scale.x             // altura da sola por unidade de escala
  p.altura = (caixa.max.y - caixa.min.y) / p.lado.scale.x
  p.y = -caixa.min.y
  p.acoes[PARADO].stop()
  pousar(p)
}

// Velocidade de passo de cada clipe em unidades do mundo (já com a escala do personagem).
export function medir(p) {
  p.lado.position.set(0, p.y, 0)
  p.lado.rotation.y = 0
  p.lado.updateMatrixWorld(true)
  for (const m of PASSOS) p.vnat[m.clipe] = medirPasso(p.modelo, p.mixer, p.acoes[m.clipe].getClip(), p.pes)
  pousar(p)
}

export function reescalar(p, fator) {
  p.escala = fator
  p.lado.scale.setScalar(fator)
  p.y = -p.minY * fator
  medir(p)                                          // o passo medido depende da escala
}

export async function carregarPersonagens(cena) {
  const loader = new GLTFLoader()
  const [gFonte, ...gs] = await Promise.all([FONTE, ...FICHAS.map(f => f.arquivo)].map(u => loader.loadAsync(u)))
  const nomes = [PARADO, ...PASSOS.map(m => m.clipe)]
  const clipesFonte = nomes.map(n => gFonte.animations.find(a => a.name === n)).filter(Boolean)
  const todos = FICHAS.map((f, i) => {
    // cada retarget parte de uma cópia limpa da fonte, em T-pose
    const clipes = retargetar(clone(gFonte.scene), gs[i].scene, clipesFonte, {mapa: f.mapa})
    return montar(cena, f, gs[i].scene, clipes)
  })
  todos.forEach(apoiar)
  todos.forEach(medir)
  return todos
}
