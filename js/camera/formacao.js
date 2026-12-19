// Coordenadas do quadro final, depois do recorte e do espelhamento.
const limitar=(n,a,b)=>Math.max(a,Math.min(b,n))
export const padrao={centro:360,largura:312,chao:1060,altura:760}

export function medirCorpo(p) {
  const visivel=i=>p?.[i] && (p[i].visibility??1)>.55 && (p[i].presence??1)>.45
  if(!visivel(11)||!visivel(12)) return null
  const x=i=>p[i].x*720, y=i=>p[i].y*1280
  const ombros=Math.abs(x(11)-x(12))
  if(ombros<30) return null
  const centro=(x(11)+x(12))/2
  const pes=[27,28,29,30,31,32].filter(visivel).map(y).filter(n=>n>=530&&n<=1280)
  const chao=pes.length ? limitar(Math.max(...pes)+4,620,1136) : padrao.chao
  const topo=visivel(0)?y(0)-ombros*.37:Math.min(y(11),y(12))-ombros*.86
  return {centro:limitar(centro,155,565),largura:limitar(ombros*1.55+38,218,454),
    chao,altura:limitar(chao-topo,305,930)}
}

export function acompanhar(anterior,alvo,dt) {
  const novo={}
  for(const campo of Object.keys(padrao)) {
    const taxa=campo==='centro'?9:campo==='largura'?5:3.4
    novo[campo]=anterior[campo]+(alvo[campo]-anterior[campo])*(1-Math.exp(-dt*taxa))
  }
  return novo
}

// Os dois dividem a mesma linha de apoio. Só muda a largura disponível
// entre o ombro correspondente e a borda do visor.
export function lateral(i,corpo=padrao) {
  const dist=i?720-corpo.centro:corpo.centro
  const faixa=limitar(dist-corpo.largura/2,112,290)
  const meio=Math.min(faixa*.5,139)
  const escala=Math.min(limitar(corpo.altura/760,.47,1.13),faixa/204)
  return {x:i?720-meio:meio,y:corpo.chao,escala}
}

// No vídeo de treino a pessoa ocupa quase a tela inteira. Mantemos a
// proporção original, com os pés na linha da dupla e espaço para os braços.
export const previa={x:108,y:275,w:504,h:896}
