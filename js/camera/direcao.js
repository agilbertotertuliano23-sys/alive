// Azimute da lente traseira projetada no chão. O alpha sozinho perde o
// sentido quando o aparelho muda de inclinação ou é usado em paisagem.
const rad=Math.PI/180
export const normalizar=a=>((a+180)%360+360)%360-180

export function azimute({alpha,beta,gamma}) {
  if(![alpha,beta,gamma].every(Number.isFinite)) return null
  const x=-Math.sin(gamma*rad), y=Math.sin(beta*rad)*Math.cos(gamma*rad)
  if(Math.hypot(x,y)<.18) return null
  return normalizar(Math.atan2(x,y)/rad-alpha)
}

export function orientacao() {
  let frente=null, atual=null, curso=null, instante=-Infinity, nivel=null, altura=0
  return {
    ler(ev,t) {
      const ang=azimute(ev)
      if(ang==null) return
      const elevacao=Math.asin(-Math.cos(ev.beta*rad)*Math.cos(ev.gamma*rad))
      frente??=ang
      nivel??=elevacao
      const ganho=atual==null||t-instante>500?1:1-Math.exp(-(t-instante)/48)
      atual=normalizar((atual??ang)+normalizar(ang-(atual??ang))*ganho)
      altura+=(elevacao-altura)*ganho
      instante=t
    },
    zerar(){frente=atual;nivel=atual==null?null:altura;curso=null},
    inclinacao(){return nivel==null?0:altura-nivel},
    // Uma curva no percurso muda o rumo dos três, uma virada do punho não.
    rumo(graus,kmh) {
      if(frente==null||!Number.isFinite(graus)||kmh<5) return
      if(curso==null) {curso=graus;return}
      const d=normalizar(graus-curso)
      if(Math.abs(d)<4) return
      const passo=d*.38
      curso=normalizar(curso+passo)
      frente=normalizar(frente+passo)
    },
    angulo(t){return atual==null||t-instante>2200?null:normalizar(atual-frente)}
  }
}

// 0° é a estrada. Os companheiros ficam a ±90°, correndo na direção dela.
// A posição no visor depende do ângulo até o companheiro, não da borda da tela.
export function projetar(graus,inclinacao=0) {
  const i=graus<0?0:1
  const desvio=normalizar((i?90:-90)-graus)
  if(Math.abs(desvio)>=40) return null
  const x=360+748*Math.tan(desvio*rad)
  const y=1064+748*Math.tan(Math.max(-.74,Math.min(.91,inclinacao)))
  return {i,x,y,rumo:normalizar(180+graus)*rad,escala:1.32/Math.cos(desvio*rad)}
}
