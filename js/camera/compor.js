// Vídeo, HUD, efeitos e modelos são compostos no mesmo quadro gravável.
export function fundo(ctx,video,area,espelho) {
  ctx.fillStyle=area?.w<720?'#000':'#181e2a'
  ctx.fillRect(0,0,720,1280)
  if(!area) return
  ctx.save()
  if(espelho){ctx.translate(720,0);ctx.scale(-1,1)}
  ctx.drawImage(video,area.x,area.y,area.w,area.h)
  ctx.restore()
}

function texto(ctx,txt,x,y,tam,cor='#fff',peso=750,max=690) {
  ctx.fillStyle=cor
  ctx.font=peso+' '+tam+'px Archivo, sans-serif'
  ctx.fillText(txt,x,y,max)
}
const lima='#c6f432'
function circulo(ctx,x,y,r,cor,largura=3) {
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.lineWidth=largura
  ctx.strokeStyle=cor
  ctx.stroke()
}
function linhas(ctx,t,vel) {
  for(let j=0;j<32;j++) {
    const fase=(t*(.5+vel*.07)+j*.173)%1
    const sinal=j%2?1:-1, x=360+sinal*(200+190*fase)
    const y=670+Math.sin(53*j)*(280+340*fase)
    ctx.strokeStyle=j%3?'white':lima
    ctx.globalAlpha=Math.min(.55,vel*.024)*Math.sin(fase*Math.PI)
    ctx.lineWidth=2+j%4
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+sinal*56,y+(y-670)*.18);ctx.stroke()
  }
  ctx.globalAlpha=1
}

export function compor(ctx,{pontos,imagem},e) {
  const {t,info,espera,contagem,impactos,acertos,palmas,festa,efeitos,largou}=e
  ctx.save()
  ctx.textAlign='center'
  const sombra=ctx.createLinearGradient(0,0,0,1280)
  sombra.addColorStop(0,'#03060bf7');sombra.addColorStop(.28,'#05050a00')
  sombra.addColorStop(.7,'#05050a00');sombra.addColorStop(1,'#04050ae6')
  ctx.fillStyle=sombra; ctx.fillRect(0,0,720,1280)
  const camada=e.mascara&&e.camada?e.camada:ctx
  if(camada!==ctx) camada.clearRect(0,0,720,1280)
  if(imagem&&efeitos&&e.vel>2) linhas(camada,t,e.vel)
  for(const {x,y,cor,raio=92} of pontos.filter(Boolean)) {
    camada.save()
    camada.translate(x,y)
    camada.scale(raio/120,.15*raio/120)
    const piso=camada.createRadialGradient(0,0,0,0,0,132)
    piso.addColorStop(0,'#0009');piso.addColorStop(1,'#0000')
    camada.fillStyle=piso;camada.fillRect(-132,-132,264,264)
    if(efeitos&&e.vel>2) circulo(camada,0,0,95+6*Math.sin(15*t),cor+'90',5)
    camada.restore()
  }
  if(imagem) camada.drawImage(imagem,0,0)
  if(camada!==ctx) {
    camada.save()
    camada.globalCompositeOperation='destination-out'
    camada.drawImage(e.mascara,0,0,720,1280)
    camada.restore()
    ctx.drawImage(camada.canvas,0,0)
  }
  for(const [i,p] of pontos.entries()) {
    if(!p) continue
    const {alvo:[x,y],cor}=p
    if(espera&&!acertos[i]) {
      circulo(ctx,x,y,54,'#10132788',9)
      circulo(ctx,x,y,54,cor,5)
      if(efeitos) circulo(ctx,x,y,64+6*Math.sin(5*t),cor+'a0')
    }
    if(impactos[i]&&efeitos) {
      const r=1-impactos[i]
      ctx.globalAlpha=impactos[i]
      circulo(ctx,x,y,36+r*102,cor,7)
      for(let n=0;n<12;n++) {
        const a=n*Math.PI/6+r*.33
        ctx.fillStyle=n%2?'white':cor
        ctx.fillRect(x+Math.cos(a)*(40+r*150),y+Math.sin(a)*(40+r*150),10,10)
      }
      ctx.globalAlpha=1
    }
  }
  for(const [x,y] of palmas) circulo(ctx,x,y,25,'white',6)
  ctx.shadowColor='#000a';ctx.shadowBlur=10
  texto(ctx,'alive',75,55,44,lima,850)
  texto(ctx,info.auto?'PAUSA AUTOMÁTICA':info.pausa?'PAUSADO':e.fonte,538,51,22,'#fff',700,300)
  texto(ctx,info.nome||'CRONÔMETRO',303,50,19,'#fff',700,200)
  const [inteiro,cs]=info.preciso.split(',')
  const tamanho=inteiro.length>6 ? 86 : 112
  ctx.font='800 '+tamanho+'px monospace'
  ctx.fillStyle='#fff'
  ctx.fillText(inteiro,306,154)
  ctx.font='700 48px monospace'
  ctx.fillStyle=lima
  ctx.fillText(','+cs,356+inteiro.length*tamanho*.301,154)
  texto(ctx,'DISTÂNCIA · KM',178,205,21,lima)
  texto(ctx,'RITMO PARCIAL · /KM',542,205,21,lima)
  texto(ctx,info.km,178,263,55)
  texto(ctx,info.ritmo,542,263,55)
  texto(ctx,info.outro,360,312,25,'#fff',600)
  if(info.volta) texto(ctx,info.volta,360,355,26,lima,700)
  if(contagem||largou) texto(ctx,contagem||'VAI!',360,1210,80,lima,900)
  else if(festa) texto(ctx,'KM '+info.parcial,360,410,52,lima)
  if(espera&&imagem) {
    for(let i=0;i<2;i++) if(pontos[i]) texto(ctx,(acertos[i]?'✓  ':'')+(i?'Rigby':'Mordecai'),pontos[i].x,1108,28,pontos[i].cor)
    texto(ctx,acertos[e.vista?.i]?'Pronto!':'Bate aqui!',360,1154,46)
    texto(ctx,e.indicacao,360,1203,27,'white',600)
  } else if(!espera&&!contagem&&!largou) {
    texto(ctx,info.aviso || (info.pausa?'Respire. A dupla espera por você.':info.vel>0?
      info.vel.toFixed(1).replace('.',',')+' km/h   •   KM '+(info.parcial+1):''),360,1192,29)
  }
  ctx.restore()
}
