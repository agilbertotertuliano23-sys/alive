// Sensores sintéticos, com eventos no mesmo formato do celular.
import assert from 'node:assert/strict'
import { azimute, normalizar, orientacao, projetar } from '../js/camera/direcao.js'
import { amostrador, ritmoVisual } from '../js/camera/movimento.js'
import { controleDirecao } from '../js/camera/controle-direcao.js'

assert.equal(normalizar(359),-1)
assert.equal(azimute({alpha:270,beta:90,gamma:0}),90)
assert.equal(azimute({alpha:90,beta:90,gamma:0}),-90)
assert.equal(azimute({alpha:90,beta:0,gamma:0}),null)
for(const ang of [-180,-135,-40,0,45,135,180]) assert.equal(projetar(ang),null)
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
dir.rumo(272,12)
for(let i=0;i<12;i++) dir.rumo(2,12)
assert.ok(Math.abs(dir.angulo(290)+90)<5)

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
painel.fechar()
assert.equal(canais.size,0)
console.log('OK · rumo, curvas, inclinação, passada, parada e permissões de sensores')
