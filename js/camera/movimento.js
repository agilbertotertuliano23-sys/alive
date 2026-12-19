import { orientacao } from './direcao.js'

// Detecta impactos espaçados de forma regular. Girar o telefone devagar ou
// um único solavanco não dispara a largada. Distância continua vindo do GPS.
export function amostrador() {
  const buffer=[], impactos=[]
  let alto=false, ultimo=-Infinity, inicio=null, cadencia=0
  function ler({acceleration:a,accelerationIncludingGravity:g},t) {
    const gravidade=Number.isFinite(g?.x)
    const v=gravidade?g:a
    if(!Number.isFinite(v?.x)) return
    const valor=Math.hypot(v.x,v.y,v.z)-(gravidade?9.81:0)
    if(!Number.isFinite(valor)) return
    if(t-ultimo>650){inicio=t;impactos.length=0;alto=false;cadencia=0}
    ultimo=t
    buffer.push({t,modulo:Math.abs(valor)})
    while(buffer[0]?.t<t-1500) buffer.shift()
    if(valor<1.05) alto=false
    if(alto||valor<2.1) return
    alto=true
    const intervalo=t-(impactos.at(-1)??-Infinity)
    if(intervalo<235) return
    if(intervalo>650) impactos.length=0
    impactos.push(t)
    if(impactos.length>4) impactos.shift()
    if(impactos.length<3) return
    const periodos=impactos.slice(1).map((v,i)=>v-impactos[i])
    const media=(t-impactos[0])/periodos.length
    if(Math.max(...periodos)-Math.min(...periodos)<media*.39)
      cadencia=Math.round(60000/media)
    else cadencia=0
  }
  function passos(t) {
    if(inicio==null||t-ultimo>900||buffer.length<6||t-inicio<350) return null
    return t-impactos.at(-1)<1050 ? cadencia : 0
  }
  function velocidadePausa(v,t) {
    if(passos(t)>0) return Math.max(v,3)
    if(buffer.length<8 || t-ultimo>700 || t-buffer[0].t<950) return v
    const picos=buffer.filter(b=>b.modulo>1.7).length/buffer.length
    if(picos>.25) return Math.max(v,3)
    if(picos<.04 && v<5) return 0
    return v
  }
  return {ler,passos,velocidadePausa}
}

// Somente animação. Esta estimativa nunca entra nas métricas salvas.
export function ritmoVisual(info,passos) {
  if(info.pausa) return 0
  if(passos==null) return info.vel
  if(!passos) return 0
  if(passos<125) return Math.min(5.6,passos*.043)
  return info.vel>=6?info.vel:Math.max(6,Math.min(21,6+(passos-125)*.104))
}

async function autorizar(tipo) {
  if(!tipo) return false
  try {return !tipo.requestPermission || await tipo.requestPermission()==='granted'}
  catch {return false}
}

export async function sensor() {
  // Ambos os pedidos partem diretamente do toque, inclusive no iOS.
  const [mov,giro]=await Promise.all([autorizar(globalThis.DeviceMotionEvent),autorizar(globalThis.DeviceOrientationEvent)])
  if(!mov&&!giro) return null
  const a=amostrador(), d=orientacao()
  const ouvir=ev=>a.ler(ev,performance.now())
  const virar=ev=>d.ler(ev,performance.now())
  if(mov) window.addEventListener('devicemotion',ouvir)
  if(giro) window.addEventListener('deviceorientation',virar)
  return {
    mov,giro,passos:a.passos,angulo:d.angulo,inclinacao:d.inclinacao,zerar:d.zerar,rumo:d.rumo,
    velocidade:v=>a.velocidadePausa(v,performance.now()),
    fechar(){
      window.removeEventListener('devicemotion',ouvir)
      window.removeEventListener('deviceorientation',virar)
    }
  }
}
