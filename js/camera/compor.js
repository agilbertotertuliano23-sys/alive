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
function painel(ctx,e) {
  const {info,fonte,cadenciaReal}=e
  ctx.shadowColor='#000a';ctx.shadowBlur=8
  texto(ctx,'alive',78,52,41,lima,850)
  texto(ctx,info.auto?'PAUSA AUTOMÁTICA':info.pausa?'PAUSADO':fonte,535,48,20,'white',700,312)
  const [inteiro,cs]=info.preciso.split(',')
  texto(ctx,info.nome||'TEMPO',168,99,18,lima,700,254)
  ctx.font='800 '+(inteiro.length>6?42:56)+'px monospace'
  ctx.fillStyle='#fff'
  ctx.fillText(inteiro,142,157,221)
  ctx.font='700 28px monospace'
  ctx.fillStyle=lima
  ctx.fillText(','+cs,inteiro.length===4?237:269,157)
  texto(ctx,'KM',405,99,18,lima)
  texto(ctx,info.km,405,153,44,'white',750,165)
  texto(ctx,'PARCIAL /KM',599,99,18,lima)
  texto(ctx,info.ritmo,599,153,44,'white',750,180)
  const linhas=[info.outro,cadenciaReal?Math.round(cadenciaReal)+' passos/min':''].filter(Boolean)
  if(linhas.length) texto(ctx,linhas.join('     ·     '),360,200,23,'#e9edf5',600)
  if(info.volta) texto(ctx,info.volta,360,236,23,lima)
}

// Pequenos rastros se desprendem da sola em contato com o chão.
function rastros(ctx,p,t) {
  if(!p.batida) return
  const {instante,x,y,sentido}=p.batida
  const f=(t-instante)/.27
  if(f<0||f>1) return
  ctx.save()
  ctx.lineCap='round'
  ctx.globalAlpha*=(1-f)*.88
  for(let i=0;i<6;i++) {
    const d=(18+13*i)*f*sentido
    const h=(i%3+1)*9*Math.sin(f*Math.PI)
    ctx.beginPath()
    ctx.strokeStyle=i%3?p.cor:'#fff'
    ctx.lineWidth=2+i%3
    ctx.moveTo(x+d,y-h)
    ctx.lineTo(x+d+sentido*(9+6*i)*(1-f),y-h*.8)
    ctx.stroke()
  }
  ctx.restore()
}

export function compor(ctx,{pontos,imagem},e) {
  const {t,info,espera,contagem,impactos,acertos,palmas,festa,efeitos,largou}=e
  ctx.save()
  ctx.textAlign='center'
  const sombra=ctx.createLinearGradient(0,0,0,1280)
  sombra.addColorStop(0,'#03060bce');sombra.addColorStop(.22,'#05050a00')
  sombra.addColorStop(.82,'#05050a00');sombra.addColorStop(1,'#04050aa8')
  if(!e.limpo){ ctx.fillStyle=sombra; ctx.fillRect(0,0,720,1280) }
  const camada=e.mascara&&e.camada?e.camada:ctx
  if(camada!==ctx) camada.clearRect(0,0,720,1280)
  const opacidade=e.vista?.opacidade??1
  camada.save()
  camada.globalAlpha=opacidade
  for(const p of pontos.filter(Boolean)) {
    const {x,y,raio=92}=p
    camada.save()
    camada.translate(x,y)
    camada.scale(raio/120,.15*raio/120)
    const piso=camada.createRadialGradient(0,0,0,0,0,132)
    piso.addColorStop(0,'#0009');piso.addColorStop(1,'#0000')
    camada.fillStyle=piso;camada.fillRect(-132,-132,264,264)
    camada.restore()
    if(efeitos&&e.vel>2) rastros(camada,p,t)
  }
  if(imagem) camada.drawImage(imagem,0,0)
  camada.restore()
  if(camada!==ctx) {
    camada.save()
    camada.globalCompositeOperation='destination-out'
    camada.drawImage(e.mascara,0,0,720,1280)
    camada.restore()
    ctx.drawImage(camada.canvas,0,0)
  }
  ctx.globalAlpha=opacidade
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
      ctx.globalAlpha=opacidade*impactos[i]
      circulo(ctx,x,y,36+r*102,cor,7)
      for(let n=0;n<12;n++) {
        const a=n*Math.PI/6+r*.33
        ctx.fillStyle=n%2?'white':cor
        ctx.fillRect(x+Math.cos(a)*(40+r*150),y+Math.sin(a)*(40+r*150),10,10)
      }
      ctx.globalAlpha=opacidade
    }
  }
  for(const [x,y] of palmas) circulo(ctx,x,y,25,'white',6)
  ctx.globalAlpha=1
  if(e.limpo&&!espera&&!contagem&&!largou) {ctx.restore();return}
  if(!e.limpo) painel(ctx,e)
  if(contagem||largou) texto(ctx,contagem||'VAI!',360,1210,80,lima,900)
  else if(festa) texto(ctx,'KM '+info.parcial,360,410,52,lima)
  if(espera&&imagem&&Math.abs(e.vista?.x-360)<178) {
    for(let i=0;i<2;i++) if(pontos[i]) texto(ctx,(acertos[i]?'✓  ':'')+(i?'Rigby':'Mordecai'),pontos[i].x,1108,28,pontos[i].cor)
    texto(ctx,acertos[e.vista?.i]?'Pronto!':'Bate aqui!',360,1154,46)
    if(!acertos[e.vista.i]) texto(ctx,e.indicacao,360,1203,27,'white',600)
  } else if(!espera&&!contagem&&!largou) {
    texto(ctx,info.aviso || (info.pausa?'Respire. A dupla espera por você.':info.vel>0?
      info.vel.toFixed(1).replace('.',',')+' km/h   •   KM '+(info.parcial+1):''),360,1192,29)
  }
  ctx.restore()
}
