// Execute na raiz de app com Node 24. Carrega os GLB reais sem abrir uma câmera.
import assert from 'node:assert/strict'
import {recorte,palmas,encontro,dados,largada} from '../js/camera/medidas.js'
import {amostrador} from '../js/camera/movimento.js'
import {novaSessao,avancar,pausar,retomar} from '../js/calc.js'
import {compor} from '../js/camera/compor.js'
import {simulador} from '../js/camera/simulador.js'
import {cronometro,leitura} from '../js/cronometro.js'

assert.equal(cronometro(3599.999),'59:59,99')
assert.equal(cronometro(3600.011),'01:00:00,01')
assert.equal(leitura({reg:novaSessao(),instante:129,mult:1,relogio:'movimento'},328).principal,'0:00,19')
let relogio=0
const troca=simulador(()=>{},()=>relogio)
troca.iniciar()
relogio=1234
troca.alternarTempo()
relogio+=1000
assert.equal(cronometro(troca.marcarVolta().tempo),'0:11,23')
troca.pausar()
relogio+=1250
assert.equal(troca.marcarVolta(),undefined)
troca.alternarTempo()
troca.pausar()
relogio+=600
assert.equal(cronometro(troca.marcarVolta().tempo),'0:00,60')
assert.equal(cronometro(troca.sessao().reg.decorrido),'0:24,33')

let agora=0, saiu=false
const sim=simulador(()=>{saiu=true},()=>agora)
assert.equal(sim.sessao(),null)
sim.alternarTempo()
sim.iniciar()
agora=36000
assert.equal(dados(sim.sessao()).km,'1,00')
sim.ajustarVel(2)
agora+=30000
assert.equal(dados(sim.sessao()).ritmo,'5:00')
sim.pausar()
agora+=6000
assert.equal(dados(sim.sessao()).tempo,'11:00')
assert.equal(dados(sim.sessao()).outro,'Total 12:00')
sim.pausar()
agora+=15000
assert.equal(dados(sim.sessao()).km,'2,50')
sim.encerrar()
assert.ok(saiu)

const s={reg:novaSessao(),relogio:'movimento',velReal:12}
avancar(s.reg,300,1000)
assert.equal(dados(s).ritmo,'5:00')
pausar(s.reg)
avancar(s.reg,65,50)
assert.equal(dados(s).tempo,'5:00')
assert.equal(dados(s).outro,'Total 6:05')
assert.equal(dados(s).vel,0)
retomar(s.reg)
avancar(s.reg,60,250)
assert.equal(dados(s).ritmo,'4:00')
assert.equal(dados(s).km,'1,25')
assert.deepEqual([0,1,1001,2001,3001].map(t=>largada(t,t?3001:null,false)),['palmas',3,2,1,'largou'])
assert.equal(largada(4000,3001,true),'corrida')
const sensor=amostrador()
for(let t=0;t<=1500;t+=50) sensor.ler({acceleration:{x:0,y:0,z:0}},t)
assert.equal(sensor.velocidadePausa(3,1500),0)
for(let t=1550;t<=3000;t+=50) sensor.ler({acceleration:{x:3,y:0,z:0}},t)
assert.equal(sensor.velocidadePausa(0,3000),3)
assert.equal(sensor.velocidadePausa(0,5000),0)
const corte=recorte(1280,720)
const mao=Array.from({length:21},()=>({x:.55,y:.5}))
assert.deepEqual(palmas([mao],corte,true),[])
for(const i of [8,12,16,20]) mao[i].y=.35
const [palma]=palmas([mao],corte,true)
assert.ok(Math.abs(palma[0]-246.22)<1&&palma[1]===640)

import { registerHooks } from 'node:module'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
registerHooks({resolve(s,c,next){
if(s==='three'||s.startsWith('three/addons/'))return {shortCircuit:true,url:pathToFileURL('assets/vendor/arena/'+(s==='three'?'three.module.min.js':s.slice(6))).href}
return next(s,c)}})
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
GLTFLoader.prototype.loadAsync=function(url){return this.parseAsync(Uint8Array.from(readFileSync(url)).buffer,'')}

const {preparar,mover,passo,posicionar}=await import('../js/camera/cena.js')
const dupla=await preparar(new T.Scene())
assert.deepEqual(dupla.map(c=>c.p.id),['mordecai','rigby'])
const pontos=dupla.map(c=>mover(c,{vel:0,dt:.03,t:0,espera:true,impacto:0}))
assert.deepEqual(encontro([palma],pontos,[false,false]),[0])
assert.deepEqual(encontro([palma],pontos,[true,false]),[])
assert.deepEqual(encontro(pontos.map(p=>p.alvo),pontos,[]),[0,1])
for(const c of dupla) for(const vel of [-1,0,5,7,10,14,20,0]) {
  const caixa=new T.Box3()
  const a=vel===-1
  for(let k=0;k<52;k++) {
    mover(c,{t:k/30,dt:1/30,vel,espera:a,impacto:0,festa:vel===14})
    c.p.lado.updateMatrixWorld(true)
    if(k%4===0) caixa.union(new T.Box3().setFromObject(c.p.lado,true))
  }
  assert.equal(c.p.atual,c.p.acoes[passo(vel)])
  assert.ok(caixa.min.x>0&&caixa.max.x<720&&caixa.min.y>90&&caixa.max.y<945)
  assert.ok(c.i?caixa.min.x>360:caixa.max.x<360)
}
const ctx=new Proxy({},{get:(obj,key)=>obj[key]??(()=>({addColorStop(){}}))})
for(const espera of [true,false]) compor(ctx,{pontos,imagem:{}},{t:1,info:dados(s),espera,
    impactos:[0,1],acertos:[false,true],palmas:[palma],efeitos:true})
import { acompanhar, lateral, medirCorpo, padrao } from '../js/camera/formacao.js'
import { projetar } from '../js/camera/direcao.js'
const p=Array.from({length:33},()=>({visibility:0}))
assert.equal(medirCorpo(p),null)
for(const [i,x,y] of [[11,.25,.37],[12,.45,.37],[0,.35,.3],[30,.34,.8],[31,.36,.71]])
  p[i]={x,y,visibility:.9}
const corpo=medirCorpo(p)
assert.equal(corpo.chao,1028)
assert.equal(corpo.centro,252)
const transicao=acompanhar(padrao,corpo,.04)
assert.ok(transicao.centro>252&&transicao.centro<360)
assert.ok(lateral(0,corpo).x<lateral(0).x)
assert.ok(lateral(1,corpo).x<lateral(1).x)
assert.equal(lateral(1,corpo).y,lateral(0,corpo).y)

// Valida o giro, a largada e as respostas ao toque com os ossos deformando a malha.
for(const c of dupla) {
  let topo=Infinity,normal
  for(let k=0;k<171;k++){
    const contagem=k<80
    const toque=(k-124)/30
    const pt=mover(c,{t:k/30,dt:1/30,vel:12,costas:true,contagem,preparo:k/80,
      largou:k>=80&&k<110,gestos:toque>=0?[toque,toque]:[],corpo})
    assert.equal(pt.y,corpo.chao)
    c.p.lado.updateMatrixWorld(true)
    if(k%3===0) {
      const caixa=new T.Box3().setFromObject(c.p.lado,true)
      assert.ok(caixa.min.x>=0 && caixa.max.x<=720,'personagem recortado em '+k)
      assert.ok(c.i?caixa.min.x>corpo.centro+90:caixa.max.x<corpo.centro-90,'centro invadido')
      if(k===120) normal=1280-caixa.max.y
      if(toque>=0) topo=Math.min(topo,1280-caixa.max.y)
    }
  }
  assert.ok(Math.abs(c.p.lado.rotation.y)>3.13)
  if(c.i) assert.ok(normal-topo>24,'Rigby deve saltar')
}
// A 90° os GLB ficam de perfil, no mesmo sentido do percurso.
for(const c of dupla) {
  const vista=projetar(c.i?90:-90)
  const passos=new Set()
  for(let k=0;k<66;k++) {
    const p=mover(c,{t:10+k/30,dt:1/30,vel:11,espera:false,vista,cadenciaReal:165})
    if(p.batida) passos.add(p.batida.instante)
    assert.ok(Math.abs(Math.cos(c.p.lado.rotation.y))<1e-6)
    assert.ok(c.i?c.p.lado.rotation.y<0:c.p.lado.rotation.y>0)
    if(k%4===0){
      c.p.lado.updateMatrixWorld(true)
      const b=new T.Box3().setFromObject(c.p.lado,true)
      assert.ok(b.min.x>0&&b.max.x<720)
    }
  }
  assert.ok(passos.size>=4,'o movimento dos pés deve acionar os rastros')
}
// O mesmo caminho do renderer cobre a espera, a largada, o treino e a pausa.
let instante=15
for(const angulo of [-90,0,90,55,-80,180,100,0]) {
  const vista=projetar(angulo)
  for(const fase of [{espera:true},{contagem:2,preparo:.8},{vel:11},{info:{pausa:true}}]) {
    instante+=1
    const pts=posicionar(dupla,{angulo,vista,t:instante,dt:1/30,acertos:[],impactos:[0,0],vel:0,...fase})
    assert.equal(pts.filter(Boolean).length,vista?1:0)
    for(const c of dupla) {
      assert.equal(c.p.lado.visible,c.i===vista?.i)
      if(c.i!==vista?.i) continue
      assert.equal(c.p.lado.rotation.y,vista.rumo)
      if(fase.espera&&Math.abs(angulo)===90) {
        const mao=c.rig.fora.mao.getWorldPosition(new T.Vector3())
        assert.ok(mao.z>0)
        assert.ok(Math.abs(pts[c.i].alvo[0]-mao.x)<60)
      }
    }
  }
}
for(const estado of [{},{angulo:0,vista:projetar(-90)},{angulo:-90,vista:projetar(90)}]) {
  assert.deepEqual(posicionar(dupla,estado),[])
  assert.ok(dupla.every(c=>!c.p.lado.visible))
}
const ordem=[]
const camada=new Proxy({},{
  get:(_,k)=>()=>({addColorStop(){}}),
  set:(o,k,v)=>{if(k==='globalCompositeOperation') ordem.push(v);return true}
})
compor(ctx,{pontos,imagem:{}},{t:1,info:dados(s),impactos:[0,0],acertos:[],palmas:[],mascara:{},camada})
assert.deepEqual(ordem,['destination-out'])
console.log('OK · relógios, palmas, posições laterais, giro, salto, máscara e enquadramento dos GLB')
