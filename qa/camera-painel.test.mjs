// Exercita a interface e a captura simuladas. Os modelos são testados em camera.test.mjs.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { abrir } from '../js/camera/painel.js'
import { simulador } from '../js/camera/simulador.js'

const cena='export async function criarCena(){return {fechar(){},quadro(){return {pontos:[{alvo:[200,620]},{alvo:[500,750]}]}}}}'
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
for (const [clientX,clientY] of [[200,620],[500,750]]) el('canvas').onpointerdown({clientX,clientY})
avancar(2960)
assert.equal(api.sessao(),null)
avancar(3040)
assert.equal(botao('principal').textContent,'Pausar')
botao('mais').onclick()
botao('fundo').onclick()
avancar(4040)
assert.equal(api.sessao().velReal,10.5)
botao('volta').onclick()
assert.equal(api.sessao().reg.voltas[0].tempo,10)
botao('principal').onclick()
avancar(5040)
assert.equal(botao('principal').textContent,'Retomar')
assert.equal(api.sessao().reg.movimento,10)
botao('principal').onclick()
avancar(6040)
assert.equal(api.sessao().reg.movimento,20)
botao('principal').onclick()
avancar(6080)
assert.equal(botao('fim').hidden,false)
botao('fim').onclick()
assert.match(el('section').innerHTML,/Resultado da simulação/)
el('button').onclick()
assert.equal(el('dialog').open,false)
assert.equal(fim,true)
assert.ok(el('a').download.endsWith('.mp4'))
URL.revokeObjectURL(el('a').href)
console.log('OK · abertura, duas palmas, contagem, velocidade, pausa, retomada, conclusão e clipe')
