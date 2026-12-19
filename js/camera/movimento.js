// Sinal auxiliar para a pausa na corrida. A distância continua vindo do GPS.
export function amostrador() {
  let buffer=[]
  return {
    ler({acceleration:a,accelerationIncludingGravity:g},t) {
      const livre=Number.isFinite(a?.x)
      const v=livre?a:g
      if(!Number.isFinite(v?.x)) return
      const modulo=Math.abs(Math.hypot(v.x,v.y,v.z)-(livre?0:9.81))
      buffer.push({t,modulo})
      while(buffer[0]?.t<t-1500) buffer.shift()
    },
    velocidadePausa(v,t) {
      if(buffer.length<8 || t-buffer.at(-1).t>700 || t-buffer[0].t<950) return v
      const picos=buffer.filter(b=>b.modulo>1.7).length/buffer.length
      if(picos>.25) return Math.max(v,3)
      if(picos<.04 && v<5) return 0
      return v
    }
  }
}

export async function sensor() {
  const D=globalThis.DeviceMotionEvent
  if(!D || (D.requestPermission && await D.requestPermission()!=='granted')) return null
  const a=amostrador()
  const ouvir=ev=>a.ler(ev,performance.now())
  window.addEventListener('devicemotion',ouvir)
  return {
    velocidade:v=>a.velocidadePausa(v,performance.now()),
    fechar:()=>window.removeEventListener('devicemotion',ouvir)
  }
}
