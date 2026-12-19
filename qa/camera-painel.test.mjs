// Exercita a interface e a captura simuladas. Os modelos são testados em camera.test.mjs.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { abrir } from '../js/camera/painel.js'
import { simulador } from '../js/camera/simulador.js'

const cena=`export async function criarCena(){return {fechar(){},quadro(e){
  globalThis.vista=e.vista
  globalThis.vel=e.vel
  const pontos=[{alvo:[200,620]},{alvo:[500,750]}].map((p,i)=>i===e.vista?.i?p:null)
  return {pontos,imagem:e.vista?{}:null}
}}}`
registerHooks({resolve(s,c,next){
  if(s==='./cena.js') return {url:'data:text/javascript,'+encodeURIComponent(cena),shortCircuit:true}
  return next(s,c)
}})
const elementos=new Map()
const ctx=new Proxy({},{get:(_,k)=>()=>({addColorStop(){}})})
const el=k=>{
  if(!elementos.has(k)) elementos.set(k,{
    children:[],append(...filhos){this.children.push(...filhos)},
    setAttribute(){},removeAttribute(){},load(){},pause(){},play(){return Promise.resolve()},
    showModal(){this.open=true},close(){this.open=false},remove(){},querySelector:el,
    getContext:()=>ctx,getBoundingClientRect:()=>({width:720,height:1280,left:0,top:0}),
    captureStream:()=>({getTracks:()=>[{stop(){fim=true}}]}),isConnected:true
  })
  return elementos.get(k)
}
let quadro,agora=0,fim=false
const eventos={addEventListener(){},removeEventListener(){}}
Object.assign(globalThis,{
  matchMedia:()=>({matches:false}),requestAnimationFrame:f=>{quadro=f;return 1},cancelAnimationFrame(){},
  window:{...eventos},document:{...eventos,createElement:el,body:el('body'),querySelector:()=>null},
  MediaRecorder:class {
    static isTypeSupported(){return true}
    start(){this.state='recording'}
    stop(){this.state='inactive';this.ondataavailable({data:new Blob(['video'],{type:'video/mp4'})});this.onstop()}
  }
})
Object.defineProperty(globalThis,'performance',{value:{now:()=>agora},configurable:true})
const api=simulador(()=>painel.fechar(),()=>agora)
const painel=abrir(api)
await new Promise(r=>setImmediate(r))
const botao=k=>el('[data-id="'+k+'"]')
function avancar(t){agora=t;quadro(t)}
avancar(40)
assert.equal(el('dialog').open,true)
assert.equal(botao('principal').disabled,false)
botao('fator').onclick()
assert.equal(api.fator,10)
botao('rec').onclick()
assert.equal(globalThis.vista,null)
botao('esq').onclick()
for(let t=80;t<=800;t+=40) avancar(t)
assert.equal(globalThis.vista.i,0)
el('canvas').onpointerdown({clientX:200,clientY:620})
botao('dir').onclick()
for(let t=840;t<=1600;t+=40) avancar(t)
assert.equal(globalThis.vista.i,1)
el('canvas').onpointerdown({clientX:500,clientY:750})
botao('frente').onclick()
for(let t=1640;t<=2200;t+=40) avancar(t)
avancar(4500)
assert.equal(globalThis.vista,null)
assert.equal(api.sessao(),null)
avancar(4600)
assert.equal(botao('principal').textContent,'Pausar')
botao('mais').onclick()
botao('fundo').onclick()
avancar(5600)
assert.equal(api.sessao().velReal,10.5)
botao('volta').onclick()
assert.equal(api.sessao().reg.voltas[0].tempo,10)
botao('principal').onclick()
avancar(6600)
assert.equal(botao('principal').textContent,'Retomar')
assert.equal(api.sessao().reg.movimento,10)
botao('principal').onclick()
avancar(7600)
assert.equal(api.sessao().reg.movimento,20)
botao('principal').onclick()
avancar(7640)
assert.equal(botao('fim').hidden,false)
botao('fim').onclick()
assert.match(el('section').innerHTML,/Resultado da simulação/)
el('button').onclick()
assert.equal(el('dialog').open,false)
assert.equal(fim,true)
assert.ok(el('a').download.endsWith('.mp4'))
URL.revokeObjectURL(el('a').href)
console.log('OK · abertura, duas palmas, contagem, velocidade, pausa, retomada, conclusão e clipe')

// Repete o ciclo sem tocar em Iniciar e sem GPS. Um giro do celular não deve
// largar sozinho, e a cadência muda a animação sem alterar o velocímetro.
const canais=new Map()
window.addEventListener=(chave,fn)=>canais.set(chave,fn)
window.removeEventListener=chave=>canais.delete(chave)
globalThis.DeviceMotionEvent=globalThis.DeviceOrientationEvent={requestPermission:async()=>'granted'}
const automatica=simulador(()=>segunda.fechar(),()=>agora)
const segunda=abrir(automatica)
await new Promise(r=>setImmediate(r))
await botao('sensor').onclick()
function pulso(t,alpha,forca) {
  agora=t
  canais.get('deviceorientation')({alpha,beta:90,gamma:0})
  canais.get('devicemotion')({accelerationIncludingGravity:{x:0,y:9.81+forca,z:0}})
  avancar(t)
}
for(let t=8000;t<9400;t+=40) pulso(t,t<8500?10:100,t===8640?6:0)
assert.equal(automatica.sessao(),null)
assert.equal(globalThis.vista.i,0)
for(let t=9400;t<=11560;t+=40) pulso(t,100,t%360<80?4:0)
assert.ok(automatica.sessao())
assert.ok(globalThis.vel>8)
assert.equal(botao('principal').textContent,'Pausar')
for(let t=11600;t<13800;t+=40) pulso(t,10,0)
assert.equal(globalThis.vel,0)
assert.equal(globalThis.vista,null)
for(let t=13800;t<15900;t+=40) pulso(t,280,t%360<80?4:0)
assert.equal(globalThis.vista.i,1)
assert.ok(globalThis.vel>8)
segunda.fechar()
assert.equal(canais.size,0)
console.log('OK · ativação por passos, lados, desaceleração, retomada e remoção dos ouvintes')

// Ao sair da demonstração, o último botão usado não pode comandar a lente.
window.isSecureContext=true
const trilha={stop(){},getSettings:()=>({facingMode:'environment'})}
Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
  getUserMedia:async()=>({getTracks:()=>[trilha],getVideoTracks:()=>[trilha]})
}})
const teste=simulador(()=>terceira.fechar(),()=>agora)
teste.iniciar()
const video=el('video')
Object.assign(video,{videoWidth:720,videoHeight:1280,readyState:4})
const terceira=abrir(teste)
await new Promise(r=>setImmediate(r))
botao('dir').onclick()
for(let t=16000;t<=16720;t+=40) avancar(t)
assert.equal(globalThis.vista.i,1)
await botao('fundo').onclick()
avancar(16760)
assert.equal(globalThis.vista,null)
assert.ok(botao('dir').hidden&&botao('esq').hidden)
await botao('frente').onclick()
pulso(16800,30,0)
assert.equal(globalThis.vista,null)
pulso(16840,120,0)
assert.equal(globalThis.vista.i,0)
pulso(16880,30,0)
assert.equal(globalThis.vista,null)
pulso(16920,300,0)
assert.equal(globalThis.vista.i,1)
video.readyState=0
pulso(16960,300,0)
assert.equal(globalThis.vista,null)
video.readyState=4
pulso(17000,300,0)
assert.equal(globalThis.vista.i,1)
avancar(17620)
assert.equal(globalThis.vista,null)
await botao('lente').onclick()
pulso(17640,300,0)
assert.equal(globalThis.vista,null)
terceira.fechar()
assert.equal(canais.size,0)
console.log('OK · câmera, retorno à frente, sinal interrompido e troca de lente')
