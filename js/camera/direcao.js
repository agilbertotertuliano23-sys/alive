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
  let frente=null, atual=null, bruto=null, instante=-Infinity, nivel=null, altura=0
  return {
    ler(ev,t) {
      const ang=azimute(ev)
      bruto=ang
      if(ang==null) {atual=null;return}
      const elevacao=Math.asin(-Math.cos(ev.beta*rad)*Math.cos(ev.gamma*rad))
      frente??=ang
      nivel??=elevacao
      const salto=atual==null||Math.abs(normalizar(ang-atual))>35
      const ganho=salto||t-instante>500?1:1-Math.exp(-(t-instante)/48)
      atual=normalizar((atual??ang)+normalizar(ang-(atual??ang))*ganho)
      altura+=(elevacao-altura)*ganho
      instante=t
    },
    zerar(){frente=atual=bruto;nivel=bruto==null?null:altura},
    inclinacao(){return nivel==null?0:altura-nivel},
    // A referência é a lente no instante de calibrar. O GPS mede a corrida.
    angulo(t){
      if(atual==null||t-instante>600) return null
      const real=normalizar(bruto-frente), suave=normalizar(atual-frente)
      // Ao sair da lateral não deixar o filtro arrastar a imagem para a frente.
      return lado(real)===lado(suave)?suave:real
    }
  }
}

// 0° é a estrada. Os companheiros ficam a ±90°, correndo na direção dela.
// A posição no visor depende do ângulo até o companheiro, não da borda da tela.
function lado(graus) {
  return Math.abs(Math.abs(graus)-90)<24 ? (graus<0?0:1) : null
}
export function projetar(graus,inclinacao=0) {
  if(!Number.isFinite(graus)||!Number.isFinite(inclinacao)) return null
  const i=lado(graus)
  if(i==null) return null
  const desvio=normalizar((i?90:-90)-graus)
  const x=360+748*Math.tan(desvio*rad)
  const perspectiva=1/Math.cos(desvio*rad)
  const y=587+477*perspectiva+748*Math.tan(Math.max(-.74,Math.min(.91,inclinacao)))
  const a=Math.min(1,(24-Math.abs(desvio))/10)
  return {i,x,y,rumo:(i?-1:1)*Math.PI/2,escala:1.5*perspectiva,opacidade:a*a*(3-2*a)}
}
