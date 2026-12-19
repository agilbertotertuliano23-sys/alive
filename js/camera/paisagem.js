// Prévia em primeira pessoa. A projeção usa o mesmo ângulo da dupla.
const rad=Math.PI/180
export function paisagem(ctx,angulo,distancia) {
  const giro=angulo*rad, co=Math.cos(giro), si=Math.sin(giro)
  const grad=(y,z,...cores)=>{
    const g=ctx.createLinearGradient(0,y,0,z)
    cores.forEach((c,i)=>g.addColorStop(i/(cores.length-1),c))
    return g
  }
  const poligono=(cor,pontos)=>{
    ctx.fillStyle=cor;ctx.beginPath()
    for(const [x,y] of pontos) ctx.lineTo(x,y)
    ctx.closePath();ctx.fill()
  }
  ctx.fillStyle=grad(0,580,'#243b61','#7194bf','#efac93','#ffd9a6')
  ctx.fillRect(0,0,720,1280)
  const sol=360+748*Math.tan(.235-giro)
  if(Math.abs(giro-.235)<.68) {
    ctx.fillStyle='#fff5c2';ctx.beginPath();ctx.arc(sol,426,51,0,2*Math.PI);ctx.fill()
  }
  for(let k=1;k<=3;k++){
    const pontos=[[0,600]]
    for(let x=0;x<=720;x+=6) {
      const a=giro+Math.atan((x-360)/748)
      const h=76*Math.sin(a*5+k*3)+32*Math.cos(17*a+k)+12*Math.sin(41*a)+5*Math.sin(132*a)
      pontos.push([x,411+48*k+h*(1.2-.23*k)])
    }
    poligono(['','#87718b','#50587a','#274961'][k],[...pontos,[720,600]])
  }
  const horizonte=587
  ctx.fillStyle=grad(horizonte,1280,'#8aa5ae','#3b7389','#123451')
  ctx.fillRect(0,horizonte,720,1280-horizonte)
  for(let j=0;j<52;j++){
    ctx.fillStyle=j%3?'#fff0c650':'#e6f6ff30'
    ctx.fillRect((j*227-angulo*2+1440)%780-60,horizonte+j*j*.19,17+j*1.3,1+j*.02)
  }
  // Interseção dos raios do visor com o chão plano. A estrada continua
  // paralela aos corredores mesmo quando a câmera vira 90 graus.
  const projetar=(x,z)=>{
    const d=x*si+z*co
    return d>.3?[360+748*(x*co-z*si)/d,horizonte+1135/d]:null
  }
  function plano(cor,x1,x2,z1=-200,z2=200) {
    const vertices=[[x1,z1],[x2,z1],[x2,z2],[x1,z2]]
    const pontos=[]
    for(let j=0;j<4;j++) {
      const [x,z]=vertices[j],[u,v]=vertices[(j+1)%4]
      const a=si*x+co*z,b=si*u+co*v
      if(a>.5) pontos.push(projetar(x,z))
      if((a>.5)!==(b>.5)) {
        const f=(.5-a)/(b-a)
        pontos.push(projetar(x+(u-x)*f,z+(v-z)*f))
      }
    }
    if(pontos.length) poligono(cor,pontos)
  }
  plano(grad(590,1280,'#657665','#294432'),-200,4)
  plano('#d5ba87',-3.55,3.55)
  plano(grad(590,1280,'#828392','#464b5d','#272d3b'),-3.4,3.4)
  for(const lado of [-1,1]) plano('#f5e3be',lado*3.18,lado*3.25)
  for(let j=-4;j<40;j++) plano('#ffe396',-.045,.045,j*4-distancia%4,j*4+1.75-distancia%4)
  for(let j=26;j>=-7;j--) {
    const z=j*5-distancia%5
    for(const x of [-5.1,3.72]){
      const p=projetar(x,z)
      if(!p||p[0]<-450||p[0]>1170) continue
      const [u,v]=p, h=(v-horizonte)/1.52
      if(x<0) {
        ctx.fillStyle='#3b3141';ctx.fillRect(u-.09*h,v-3*h,.18*h,3*h)
        for(let k=0;k<3;k++) {
          const w=(1.3-.25*k)*h,y=v-(.75+k*.9)*h
          poligono(['#172e31','#1e403e','#29514b'][k],[[u-w,y],[u,y-2.5*h],[u+w,y]])
        }
      } else {
        ctx.fillStyle='#273740';ctx.fillRect(u-.065*h,v-.86*h,.13*h,.86*h)
        ctx.fillStyle='#e6e4cb';ctx.fillRect(u-.065*h,v-.81*h,.13*h,.18*h)
      }
    }
  }
}
