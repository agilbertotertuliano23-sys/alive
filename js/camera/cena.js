import * as T from 'three'
import { lateral } from './formacao.js'
import { projetar } from './direcao.js'
import { carregarPersonagens, PARADO } from '../arena/personagens.js'
import { UE_PARA_MIXAMO } from '../arena/mapas-ossos.js'

const V = T.Vector3, Q = T.Quaternion
const pos = o => o.getWorldPosition(new V())
const rot = o => o.getWorldQuaternion(new Q())
const cor = [0x9dff32, 0xff7047]
const meio = (a,b,t) => T.MathUtils.lerp(a,b,t)

// As peças são montadas com os modelos em repouso. O attach compensa os
// eixos locais de cada esqueleto e mantém o equipamento preso à articulação.
function vestir(p, i) {
  const ossos = {}
  p.modelo.traverse(o => {
    if (o.isBone) ossos[(i ? UE_PARA_MIXAMO[o.name] : o.name)?.replace('mixamorig','') || o.name] = o
  })
  p.lado.position.set(0,0,0)
  p.lado.updateMatrixWorld(true)
  const k = i ? .58 : 1
  function peca(osso, forma, tinta, centro, tam) {
    const o = new T.Mesh(forma, new T.MeshStandardMaterial({color:tinta,roughness:.64}))
    o.scale.set(...tam).multiplyScalar(k)
    o.position.copy(centro)
    osso.attach(o)
    return o
  }
  const bola = () => new T.SphereGeometry(1,16,10)
  const caixa = () => new T.BoxGeometry()
  for (const lado of ['Right','Left']) {
    const pe = ossos[lado+'Foot'], mao = ossos[lado+'Hand']
    const ponto = (o,x,y,z) => pos(o).add(new V(x,y,z).multiplyScalar(k))
    const sinal = lado==='Left' ? 1 : -1
    peca(pe,bola(),0xf4f9ff,ponto(pe,0,-.026,.033),[.039,.014,.082])
    peca(pe,bola(),0x182038,ponto(pe,0,-.006,.033),[.038,.029,.078])
    peca(pe,bola(),cor[i],ponto(pe,0,-.005,.075),[.037,.023,.038])
    peca(pe,caixa(),cor[i],ponto(pe,0,.008,-.019),[.042,.037,.016])
    const pulso = ponto(mao,-.028*sinal,0,0)
    peca(ossos[lado+'ForeArm'],new T.CylinderGeometry(1,1,1,16),cor[i],pulso,[.028,.05,.028]).rotateZ(Math.PI/2)
    if(lado==='Right') continue
    peca(ossos[lado+'ForeArm'],caixa(),0x101628,ponto(mao,-.028*sinal,.025,0),[.04,.016,.041])
    peca(ossos[lado+'ForeArm'],caixa(),0x54f6ff,ponto(mao,-.028*sinal,.034,.003),[.024,.003,.022])
  }
  function membro(lado) {
    const [braco,baixo,mao,dedo] = ['Arm','ForeArm','Hand','HandMiddle1'].map(n => ossos[lado+n])
    const dedos = []
    mao.traverse(o => { if(o.isBone && o!==mao) dedos.push([o,o.quaternion.clone()]) })
    return {braco,baixo,mao,dedo,dedos,base:rot(mao),sinal:lado==='Left'?1:-1}
  }
  const dentro=membro(i?'Right':'Left'),fora=membro(i?'Left':'Right')
  return {...dentro,fora,ossos}
}

// Orientação em espaço de mundo. Aplica depois do mixer e restaura antes
// do quadro seguinte, inclusive se o mixer não reescrever um canal parado.
function apontar(a,b,direcao,peso) {
  const atual = pos(b).sub(pos(a)).normalize()
  const alvo = new Q().setFromUnitVectors(atual,direcao.normalize()).multiply(rot(a))
  a.quaternion.slerp(rot(a.parent).invert().multiply(alvo),peso)
}
function cumprimentar(r,peso,batida,t,sinal) {
  const {braco,baixo,mao} = r
  apontar(braco,baixo,new V(.82*sinal,-.12+batida*.22,.55),peso)
  apontar(baixo,mao,new V((.28+.07*Math.sin(4*t))*sinal,.88,.4+batida*.55),peso)
  abrirPalma(r,peso)
}
function abrirPalma({mao,dedos,sinal,base},peso,giro=0,aceno=0) {
  const palma = new Q().setFromEuler(new T.Euler(.05,giro-sinal*Math.PI/2,sinal*Math.PI/2,'YZX'))
  palma.premultiply(new Q().setFromAxisAngle(new V(0,0,1),aceno))
  mao.quaternion.slerp(rot(mao.parent).invert().multiply(palma).multiply(base),peso)
  for(const [o,q] of dedos) o.quaternion.slerp(q,peso)
}

export function passo(vel) {
  return vel<1 ? PARADO : vel<5.8 ? 'Andar' : vel<8 ? 'CorrerPesada'
    : vel<13 ? 'CorrerDeterminada' : vel<17 ? 'CorrerInclinada' : 'Sprint'
}

export async function preparar(cena) {
  const dupla=await carregarPersonagens(cena)
  return dupla.map((p,i)=>{
    const rig=vestir(p,i)
    const salvos=Object.values(rig.ossos).map(o=>[o,o.quaternion.clone()])
    return {p,rig,salvos,i,leve:1,celebrar:0,giro:0}
  })
}

// Rotações no referencial do corredor, independentemente dos eixos dos GLB.
const cima=new V(0,1,0)
const curva=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u)}
function articular(o,eixo,angulo) {
  if(!angulo) return
  const q=new Q().setFromAxisAngle(eixo,angulo).multiply(rot(o))
  o.quaternion.copy(rot(o.parent).invert().multiply(q))
}

export function mover(c,{t,dt,vel,espera,impacto=0,contagem,festa,corpo,costas=false,
  preparo=0,gestos=[],largou=false,info,vista,cadenciaReal}) {
  const {p,rig,salvos,i}=c
  const {ossos:b,sinal}=rig
  for(const [o,q] of salvos) o.quaternion.copy(q)
  const nome=passo(espera||contagem||info?.pausa ? 0 : vel)
  const acao=p.acoes[nome]
  if (acao!==p.atual) {
    const anterior=p.atual
    const fase=anterior && anterior!==p.acoes[PARADO] ?
      anterior.time/anterior.getClip().duration : ((i ? .32 : .04)+(c.fase??0))%1
    acao.reset().play()
    if (anterior) acao.crossFadeFrom(anterior,.28,false)
    acao.time=acao.getClip().duration*fase
    p.atual=acao
  }
  const corre=nome!==PARADO
  const cadencia=cadenciaReal||(vel<5.8 ? 95+vel*6 : Math.min(198,138+vel*3.1))
  acao.timeScale=corre ? acao.getClip().duration*cadencia/120*(i?1.08:1) : 1
  p.mixer.update(dt)
  for(const [o,q] of salvos) q.copy(o.quaternion)

  const seguir=(chave,destino,taxa)=>c[chave]=meio(c[chave]??destino,destino,1-Math.exp(-dt*taxa))
  const mao=seguir('leve',espera?1:0,11)
  const curvaGiro=curva((preparo-.07)/.47)
  const giro=seguir('giro',costas?(contagem?curvaGiro:1):0,8)*Math.PI
  const pronto=seguir('pronto',contagem?curva((preparo-.44)/.51):0,13)
  const recuperar=seguir('respirar',info?.pausa?1:0,5)
  const ritmo=seguir('andamento',corre?1:0,9)
  const impulso=seguir('impulso',largou&&corre?1:0,6)
  const celebrar=seguir('celebrar',corre&&festa?1:0,6)
  const tempo=gestos[i]??Infinity
  const toque=curva(tempo/.22)*(1-curva((tempo-.89)/.34))
  const salto=i&&Number.isFinite(tempo)?Math.max(0,(tempo-.18)/.56):0
  const voo=salto>0&&salto<1?4*salto*(1-salto):0
  const respirar=recuperar*(.73+.27*Math.sin(t*4+i))
  const agachar=pronto*.55+respirar*.19+voo*.32
  const aceno=Math.max(celebrar,toque)
  const guia=lateral(i,corpo)
  const lugar=vista?.x??meio(guia.x,i?584:136,mao)
  const base=vista?.y??meio(guia.y,1020,mao)
  const fator=vista?.escala??(meio(guia.escala*.94,.98,mao)*(1-(.24+.14*ritmo)*Math.sin(giro))*(1-.16*pronto))
  const escala=(i?563:408)*fator
  // De perfil, o braço mais próximo da lente é o direito à esquerda da
  // pista e o esquerdo à direita. O tronco segue a pista até na largada.
  const proximo=vista?rig.fora:rig
  const rumo=vista?.rumo??giro*sinal
  const local=(x,y,z)=>new V(x,y,z).applyAxisAngle(cima,rumo)
  const eixo=local(1,0,0)
  const altura=p.altura*escala
  p.lado.scale.setScalar(escala)
  p.lado.rotation.y=rumo
  // Compensa a altura adicionada pelos tênis e conserva a fase aérea da passada.
  const sola=seguir('sola',corre?(i?16:22):(i?8:4),12)*fator
  p.lado.position.set(lugar,1280-base-p.minY*escala+sola+voo*altura*.19,0)

  // Flexão simétrica dos joelhos, tornozelos compensados e solas apoiadas.
  if(agachar>.002) {
    const antes=pos(b.LeftFoot).y
    for(const lado of ['Left','Right']) {
      articular(b[lado+'UpLeg'],eixo,-agachar)
      articular(b[lado+'Leg'],eixo,2*agachar)
      articular(b[lado+'Foot'],eixo,-agachar)
    }
    p.lado.position.y+=antes-pos(b.LeftFoot).y
  }
  articular(b.Spine1,eixo,pronto*.36+respirar*.29+impulso*.14-impacto*.15)
  const pausa=1-ritmo
  if(pausa>.001) for(const lado of ['Left','Right']) {
    const sentido=lado==='Left'?1:-1
    const externo=sentido!==proximo.sinal
    const peso=pausa*(externo?1:1-mao)
    const ataque=pronto*(externo?1:-1)
    bracoEmRepouso(b,lado,local,sentido,peso,ataque,respirar)
  }

  // O cumprimento fica perto do ombro. A resposta à batida vem do cotovelo.
  if(mao>.001) cumprimentar(proximo,mao,impacto,t,sinal)
  if(aceno>.001) {
    const membro=vista?proximo:giro>Math.PI/2?rig.fora:rig
    const {braco:a,baixo:f,sinal:ladoX}=membro
    const balanco=i ? .08 : .29*Math.sin(tempo<1.23?tempo*15:t*14)
    apontar(a,f,local(ladoX*.48,.50,.73),aceno)
    apontar(f,membro.mao,local(ladoX*balanco,1,.16),aceno)
    if(!i) abrirPalma(membro,aceno,rumo,-sinal*balanco)
  }

  // Só a cabeça olha para o corredor. Os quadris continuam em paralelo.
  const ciclo=(t+i*3.65)%9
  const olhar=curva(ciclo/.38)*(1-curva((ciclo-.86)/.42))*ritmo
  const direcaoOlhar=vista?-Math.sign(rumo):sinal*Math.cos(giro)
  articular(b.Head,cima,direcaoOlhar*(.45*olhar+.46*aceno+.23*mao))
  articular(b.Head,eixo,-pronto*.22+impacto*.23+.12*respirar+toque*.13*Math.sin(tempo<1.23?tempo*11:0))
  if(i) b.tail_01.rotateZ((.11+ritmo*.12)*Math.sin(t*(3+ritmo*5)))
  // No meio da troca de lente o passo fica de perfil e ocupa mais largura.
  if(!vista&&giro>.025&&giro<Math.PI-.025) {
    p.lado.updateMatrixWorld(true)
    const caixa=new T.Box3().setFromObject(p.lado,true)
    p.lado.position.x+=Math.max(0,4-caixa.min.x)-Math.max(0,caixa.max.x-716)
  }
  const ponto=pos(proximo.mao).lerp(pos(proximo.dedo),.8)
  if(corre&&vista) {
    const peE=pos(b.LeftToeBase), peD=pos(b.RightToeBase)
    const pe=peE.y<peD.y?peE:peD
    const ladoPe=pe===peE?'E':'D'
    if(ladoPe!==c.apoio&&base-1280+pe.y<altura*.085) {
      c.apoio=ladoPe
      c.batida={instante:t,x:pe.x-p.lado.position.x,y:base,sentido:-sinal}
    }
  } else {c.apoio=null;c.batida=null}
  const batida=c.batida&&{...c.batida,x:lugar+c.batida.x}
  return {x:p.lado.position.x,y:base,altura,batida,raio:132*fator,alvo:[ponto.x,1280-ponto.y],cor:i?'#ff825d':'#c6f432'}
}

function bracoEmRepouso(b,lado,local,sentido,peso,ataque,respirar) {
  const a=b[lado+'Arm'],f=b[lado+'ForeArm']
  apontar(a,f,local(sentido*.26,-1,-.16+ataque*.78),peso)
  apontar(f,b[lado+'Hand'],local(sentido*(.2-.4*respirar),-.83+Math.abs(ataque)*.98,.5+ataque*.38),peso)
}

export function posicionar(dupla,estado) {
  const {vista,angulo,t}=estado
  const id=vista&&projetar(angulo)?.i===vista.i?vista.i:null
  for(const c of dupla) c.p.lado.visible=c.i===id
  if(id==null) return []
  const c=dupla[id]
  const impacto=estado.impactos[id]
  const espera=(estado.espera&&!estado.acertos[id])||impacto>0
  if(t-(c.ultimo??-Infinity)>.35) {
    c.fase=estado.fase
    c.batida=null
    c.apoio=null
    c.leve=espera?1:0
    c.andamento=estado.vel>0?1:0
    c.p.mixer.stopAllAction()
    c.p.atual=null
  }
  c.ultimo=t
  const pontos=[null,null]
  pontos[id]=mover(c,{...estado,espera,impacto})
  return pontos
}

export async function criarCena() {
  const cena=new T.Scene()
  const cam=new T.OrthographicCamera(0,720,1280,0,1,4000)
  cam.position.z=1800
  const sol=new T.DirectionalLight(0xfff4ec,2.2)
  sol.position.set(-2,5,4)
  const recorte=new T.DirectionalLight(0x8abcff,2)
  recorte.position.set(2,3,-4)
  cena.add(sol,recorte,new T.HemisphereLight(0xffffff,0xc3c2d4,1.9))
  const dupla=await preparar(cena)
  let motor
  function fechar() {
    cena.traverse(o=>{
      o.geometry?.dispose()
      if(o.material) for(const m of [o.material].flat()) {
        for(const v of Object.values(m)) if(v?.isTexture) {v.image?.close?.();v.dispose()}
        m.dispose()
      }
      o.skeleton?.dispose()
    })
    motor?.dispose()
  }
  try {
    motor=new T.WebGLRenderer({alpha:true,antialias:true})
    motor.setSize(720,1280,false)
  } catch(e) {fechar();throw e}
  return {fechar, quadro(estado) {
    // Em frente e atrás não há avatar. Também não reaproveitamos o último quadro.
    const pontos=posicionar(dupla,estado)
    if(!pontos.length) return {pontos,imagem:null}
    motor.render(cena,cam)
    return {pontos,imagem:motor.domElement}
  }}
}
