// Sensores sintéticos, com eventos no mesmo formato do celular.
import assert from 'node:assert/strict'
import { azimute, normalizar, orientacao, projetar } from '../js/camera/direcao.js'
import { amostrador, ritmoVisual } from '../js/camera/movimento.js'
import { controleDirecao } from '../js/camera/controle-direcao.js'

assert.equal(normalizar(359),-1)
assert.equal(azimute({alpha:270,beta:90,gamma:0}),90)
assert.equal(azimute({alpha:90,beta:90,gamma:0}),-90)
assert.equal(azimute({alpha:90,beta:0,gamma:0}),null)
for(const ang of [null,undefined,NaN,Infinity,-Infinity]) assert.equal(projetar(ang),null)
for(let ang=-180;ang<=180;ang++){
  const v=projetar(ang)
  if(Math.abs(ang)<=66||Math.abs(ang)>=114) assert.equal(v,null)
  else {
    assert.equal(v.i,ang<0?0:1)
    assert.ok(v.opacidade>0&&v.opacidade<=1)
    assert.equal(v.rumo,-Math.sign(ang)*Math.PI/2)
  }
}
for (const s of [-1,1]) {
  const lateral=projetar(s*90)
  assert.equal(lateral.x,360)
  assert.equal(lateral.i,s<0?0:1)
  assert.ok(Math.sin(lateral.rumo)*s<-.99)
  assert.ok((projetar(s*70).x-360)*s>0)
  assert.ok((projetar(s*110).x-360)*s<0)
}
assert.ok(projetar(90,-.2).y<1064)
const dir=orientacao()
dir.ler({alpha:359,beta:90,gamma:0},0)
dir.ler({alpha:1,beta:90,gamma:0},250)
assert.ok(Math.abs(dir.angulo(250)+2)<.05)
dir.zerar()
assert.equal(dir.angulo(250),0)
dir.ler({alpha:91,beta:90,gamma:0},500)
assert.equal(projetar(dir.angulo(500)).i,0)
dir.ler({alpha:1,beta:90,gamma:0},510)
assert.equal(projetar(dir.angulo(510)),null,'retorno imediato à frente')
dir.ler({alpha:271,beta:90,gamma:0},800)
assert.equal(projetar(dir.angulo(800)).i,1)
assert.equal(dir.angulo(1500),null,'sinal vencido')
dir.ler({alpha:271,beta:0,gamma:0},1510)
assert.equal(dir.angulo(1510),null,'lente vertical sem azimute')

const passos=amostrador()
assert.equal(passos.passos(0),null)
const ler=(t,pico)=>passos.ler({accelerationIncludingGravity:{x:0,y:9.81+pico,z:0}},t)
for(let t=0;t<=1200;t+=20) ler(t,t===400?5:0)
assert.equal(passos.passos(1200),0)
for(let t=1220;t<=3200;t+=20) ler(t,t%360<70?4:0)
assert.equal(passos.passos(3200),167)
assert.equal(ritmoVisual({vel:0},167)>6,true)
assert.equal(ritmoVisual({vel:12,pausa:true},167),0)
assert.equal(ritmoVisual({vel:12},0),0)
assert.equal(ritmoVisual({vel:12},null),12)
for(let t=3220;t<=5000;t+=20) ler(t,0)
assert.equal(passos.passos(5000),0)
assert.equal(passos.passos(6100),null)

let tempo=0
Object.defineProperty(globalThis,'performance',{value:{now:()=>tempo},configurable:true})
const canais=new Map()
globalThis.window={addEventListener:(k,f)=>canais.set(k,f),removeEventListener:k=>canais.delete(k)}
globalThis.DeviceOrientationEvent=globalThis.DeviceMotionEvent={requestPermission:async()=>'granted'}
const botoes={}
const el=id=>botoes[id]??={setAttribute(){}}
const painel=controleDirecao({sessao:()=>null},el,()=>{})
assert.equal(el('esq').hidden,true)
el('dir').onclick()
assert.equal(painel.amostra(0,1).vista,null)
painel.abrirLente(true)
el('esq').onclick()
assert.equal(painel.amostra(0,1).vista.i,0)
painel.abrirLente(false)
assert.equal(painel.amostra(1,.01).vista,null)
await el('frente').onclick()
for(let t=0;t<2400;t+=20){
  tempo=t
  canais.get('deviceorientation')({alpha:t<800?150:t<1600?240:60,beta:90,gamma:0})
  canais.get('devicemotion')({acceleration:{x:0,y:t%360<70?5:0,z:0}})
  const {vista,passos}=painel.amostra(t,.02)
  if(t===600) assert.equal(vista,null)
  if(t===1400) assert.equal(vista.i,0)
  if(t===2200) {assert.equal(vista.i,1);assert.ok(passos>150)}
}
assert.equal(painel.amostra(3200,.01).vista,null)
assert.equal(el('dir').hidden,true)
painel.abrirLente(false)
tempo=3300
canais.get('deviceorientation')({alpha:60,beta:90,gamma:0})
assert.equal(painel.amostra(tempo,.01).vista,null,'nova lente exige calibrar')
el('frente').onclick()
assert.equal(painel.amostra(tempo,.01).angulo,0)
painel.fechar()
assert.equal(canais.size,0)
console.log('OK · laterais, troca de lente, inclinação, passada, parada e permissões de sensores')
