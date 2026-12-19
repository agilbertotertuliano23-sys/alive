import { dados, recorte, palmas, encontro, largada, detector } from './medidas.js'
import { fundo, compor } from './compor.js'
import { gravador } from './clipe.js'
import { guardarClipe } from '../armazem.js'
import { sensor } from './movimento.js'
import { cronometro, tabelaVoltas } from '../cronometro.js'
import { acompanhar, padrao, previa } from './formacao.js'
import { criarRastreador } from './pose.js'

const fonte={gps:'GPS',esteira:'ESTEIRA',simulacao:'SIMULAÇÃO ×10'}
export function abrir(api) {
  const dialog=document.createElement('dialog')
  dialog.className='dupla'
  dialog.setAttribute('aria-label','Correr com Mordecai e Rigby')
  dialog.innerHTML=`
    <div class="dupla-app">
      <div class="dupla-barra">
        <button data-id="sair" aria-label="Fechar câmera">×</button>
        <button data-id="lente">Virar</button>
        <button data-id="fx" aria-pressed="true">Efeitos</button>
        <button data-id="sensor" aria-pressed="false" title="Usar acelerômetro na pausa automática" hidden>Sensor</button>
        <button data-id="rec" aria-pressed="false" disabled>● Gravar</button>
      </div>
      <div class="dupla-tela">
        <canvas width="720" height="1280" aria-label="Toque nas mãos dos dois corredores"></canvas>
        <video playsinline muted loop></video>
        <div class="dupla-clipes"></div>
      </div>
      <p role="status" data-id="aviso">Carregando a dupla…</p>
      <div class="dupla-barra" data-id="painel" hidden>
        <button data-id="menos" aria-label="Diminuir velocidade">−</button>
        <b data-id="vel"></b>
        <button data-id="mais" aria-label="Aumentar velocidade">+</button>
        <button data-id="fator" aria-label="Alternar velocidade do cronômetro" hidden>×1</button>
      </div>
      <div class="dupla-barra">
        <button data-id="fundo">Demonstração</button>
        <button data-id="volta" hidden>Volta</button>
        <button data-id="principal" disabled>Preparando…</button>
        <button data-id="fim" hidden>Concluir</button>
      </div>
    </div>`
  const el=id=>dialog.querySelector('[data-id="'+id+'"]')
  const video=dialog.querySelector('video'), canvas=dialog.querySelector('canvas')
  const ctx=canvas.getContext('2d',{alpha:false})
  const aviso=txt=>{el('aviso').textContent=txt}
  const lista=dialog.querySelector('.dupla-clipes')
  const anterior=document.querySelector('.dupla-clipes')
  if(anterior) {lista.append(...anterior.children);anterior.remove()}
  // só filmagem de corrida de verdade entra no aparelho; o simulador "sem salvar" não guarda nada
  const clip=gravador(canvas,el('rec'),aviso,lista,(blob,tipo,duracao)=>api.sessao()&&!api.previa?guardarClipe({blob,tipo,duracao}):null)
  document.body.append(dialog)
  dialog.showModal()
  let fechado=false, cena, stream, mao, carregando=false, falhou=false
  let selfie=true, demo=false, efeitos=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let pedido=0, frame=0, anteriorT=0, leitura=0, detectadas=[], pontos=[]
  let partida=null, inicio=-Infinity, km=api.sessao()?.reg.parciais.length||0, festa=-Infinity
  const acertos=[false,false], batidas=[-Infinity,-Infinity]
  const gestos=[-Infinity,-Infinity]
  let corpo=padrao, rastreador, buscando=false, semPose=false, camada
  const ativo=()=>!!api.sessao()
  let movimento=api.sessao()?.sensor
  const sensorBtn=el('sensor')
  sensorBtn.hidden=api.fonte!=='gps'||!globalThis.DeviceMotionEvent
  sensorBtn.setAttribute('aria-pressed',String(!!movimento))
  sensorBtn.onclick=async()=>{
    sensorBtn.disabled=true
    try {
      if(movimento) {
        movimento.fechar()
        movimento=null
      } else {
        movimento=await sensor()
        if(fechado){movimento?.fechar();return}
      }
      if(ativo()) api.sessao().sensor=movimento
      sensorBtn.setAttribute('aria-pressed',String(!!movimento))
      aviso(movimento?'Pausa automática com acelerômetro e GPS.':'Pausa automática pelo GPS.')
    } catch {aviso('Sensor indisponível · pausa automática pelo GPS.')}
    finally {sensorBtn.disabled=false}
  }
  const disponivel=!!(canvas.captureStream && globalThis.MediaRecorder)
  const reduzir=()=>{el('fx').setAttribute('aria-pressed',String(efeitos))}
  reduzir()
  el('fx').onclick=()=>{efeitos=!efeitos;reduzir()}
  el('sair').onclick=api.fechar
  dialog.oncancel=ev=>{ev.preventDefault();api.fechar()}
  el('menos').onclick=()=>api.ajustarVel(-.5)
  el('mais').onclick=()=>api.ajustarVel(.5)
  el('fator').hidden=!api.previa
  el('fator').onclick=()=>{
    api.alternarTempo()
    el('fator').textContent='×'+api.fator
    aviso(api.fator===1?'Tempo real':'Tempo acelerado ×10')
  }
  el('volta').onclick=()=>{
    const v=api.marcarVolta()
    if(v) aviso('Volta '+v.n+' · '+cronometro(v.tempo)+' · '+Math.round(v.dist)+' m')
  }
  el('fim').onclick=()=>{
    const sessao=api.sessao()
    if(!sessao?.reg.pausado) return
    if(!api.previa) return api.encerrar()
    const r=sessao.reg
    cancelAnimationFrame(frame)
    clip.parar()
    desligar()
    const resumo=document.createElement('section')
    resumo.className='dupla-resumo'
    resumo.innerHTML=`<h2>Resultado da simulação</h2>
      <strong>${cronometro(r.movimento)}</strong>
      <p>Em movimento · ${(r.dist/1000).toFixed(2).replace('.',',')} km</p>
      <p>Decorrido ${cronometro(r.decorrido)} · Pausas ${cronometro(r.decorrido-r.movimento)}</p>
      ${tabelaVoltas(r.voltas)}<p>Esta prévia fica fora do histórico.</p>
      <button type="button">Fechar</button>`
    resumo.querySelector('button').onclick=api.fechar
    dialog.append(resumo)
    resumo.append(lista)
    dialog.querySelector('.dupla-app').hidden=true
  }
  el('principal').onclick=()=>{
    if(ativo()) api.pausar()
    else if(partida===null) partida=performance.now()+3000
  }

  function desligar() {
    pedido++
    corpo=padrao
    rastreador?.fechar()
    rastreador=null
    semPose=false
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
    video.pause()
    video.srcObject=null
    video.removeAttribute('src')
    video.load()
    mao?.close()
    mao=null
    detectadas=[]
  }
  async function seguirCorpo() {
    if(!stream||demo||buscando||rastreador||semPose) return
    const id=pedido
    buscando=true
    try {
      const r=await criarRastreador()
      if(fechado||id!==pedido) r.fechar()
      else rastreador=r
    } catch {
      if(id===pedido) semPose=true
    } finally {buscando=false}
  }
  async function rastrear() {
    if(!stream||ativo()||partida!==null||carregando||mao||falhou) return
    carregando=true
    try {
      const m=await detector()
      if(fechado||!stream||ativo()||partida!==null) m.close()
      else mao=m
    } catch {falhou=true}
    finally {carregando=false}
  }
  async function ligar(modo,erro='') {
    desligar()
    const id=pedido
    demo=modo
    el('lente').disabled=demo
    el('fundo').textContent=demo?'Usar câmera':'Demonstração'
    video.muted=true
    try {
      if(demo) {
        video.src='assets/videos/corrida-capa.mp4'
        aviso(erro || (api.previa?'Simulador · ajuste o ritmo com − e +. Sem salvar no histórico.':'Fundo de exemplo · as métricas seguem a fonte escolhida.'))
      } else {
        if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)
          return ligar(true,'Prévia · a câmera precisa de HTTPS ou localhost.')
        aviso('Autorize a câmera ou escolha Demonstração.')
        const novo=await navigator.mediaDevices.getUserMedia({
          audio:false,video:{facingMode:{ideal:selfie?'user':'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}
        })
        if(id!==pedido||fechado){novo.getTracks().forEach(t=>t.stop());return}
        stream=novo
        const trilha=stream.getVideoTracks()[0]
        selfie=(trilha.getSettings?.().facingMode|| (selfie?'user':'environment'))==='user'
        trilha.onended=()=>{if(id===pedido&&!fechado) ligar(true,'Câmera interrompida · prévia de exemplo.')}
        video.srcObject=stream
        aviso(disponivel?'Vídeo opcional · clipes de até 30 s, sem áudio.':'Prévia ao vivo · gravação indisponível.')
      }
      await video.play()
      if(id===pedido&&!fechado) rastrear()
    } catch {
      if(id!==pedido||fechado) return
      if(!demo) return ligar(true,'Sem acesso à câmera · usando vídeo de exemplo.')
      aviso('Fundo indisponível · simulador 3D ativo.')
    }
  }
  el('fundo').onclick=()=>ligar(!demo)
  el('lente').onclick=()=>{selfie=!selfie;ligar(false)}
  function bater(lista,t) {
    for(const i of encontro(lista,pontos,acertos)) {
      acertos[i]=true
      batidas[i]=t
      navigator.vibrate?.(25)
    }
    if(acertos.every(Boolean)&&partida===null) partida=t+3000
  }
  canvas.onpointerdown=ev=>{
    const b=canvas.getBoundingClientRect()
    const x=(ev.clientX-b.left)*720/b.width,y=(ev.clientY-b.top)*1280/b.height
    const agora=performance.now()
    if(ativo()) {
      const i=pontos.findIndex(p=>Math.abs(p.x-x)<p.raio+22&&y>p.y-p.altura-20&&y<p.y+24)
      if(i>=0 && agora-gestos[i]>1200) gestos[i]=agora
    } else if(partida===null) bater([[x,y]],agora)
  }
  function controles(s,info) {
    const controle=el('principal')
    controle.disabled=!s&&partida!==null
    const rotulo=s?(info.pausa?'Retomar':'Pausar'):partida!==null?'Prepare-se':'Pular e iniciar'
    if(controle.textContent!==rotulo) controle.textContent=rotulo
    el('fim').hidden=!info.pausa
    el('volta').hidden=!s||info.pausa
    el('painel').hidden=(!s&&!api.previa)||s?.fonte==='gps'
    el('menos').disabled=el('mais').disabled=!s
    if(!s&&api.previa) el('vel').textContent='10,0 km/h'
    if(s&&s.fonte!=='gps') {
      const v=s.painelVel.toFixed(1).replace('.',',')+' km/h'
      if(el('vel').textContent!==v) el('vel').textContent=v
    }
    if(s&&demo) {
      if(!info.vel) video.pause()
      else {
        video.playbackRate=Math.max(.5,Math.min(1.9,info.vel/10))
        if(video.paused&&video.readyState>=2) video.play().catch(()=>{})
      }
    }
  }

  function quadro(agora) {
    if(fechado)return
    frame=requestAnimationFrame(quadro)
    if(agora-anteriorT<31) return
    const dt=Math.min(.08,(agora-anteriorT)/1000)
    anteriorT=agora
    const fase=largada(agora,partida,ativo())
    const espera=fase==='palmas',contagem=typeof fase==='number'?fase:0
    if(!espera&&mao){mao.close();mao=null;detectadas=[]}
    if(fase==='largou') {
      api.iniciar()
      if(!ativo()) {aviso('Confira seu plano antes de iniciar.');partida=null;acertos.fill(false);return}
      api.sessao().sensor=movimento
      inicio=agora
      aviso('Toque no Mordecai para um aceno ou no Rigby para um salto.')
    }
    const s=api.sessao(), info=dados(s)
    if(info.parcial>km){km=info.parcial;festa=agora}
    const area=video.videoWidth&&video.readyState>=2 ? (demo?previa:recorte(video.videoWidth,video.videoHeight)):null
    const espelho=!demo&&selfie
    if(espera&&mao&&area&&agora-leitura>=105) {
      leitura=agora
      try {
        detectadas=palmas(mao.detectForVideo(video,agora).landmarks,area,espelho)
        bater(detectadas,agora)
      } catch {mao.close();mao=null;detectadas=[];falhou=true}
    }
    fundo(ctx,video,area,espelho)
    let pose
    if(!espera&&area&&!demo) {
      if(!rastreador) seguirCorpo()
      else {
        try { pose=rastreador.ler(canvas,agora) }
        catch {semPose=true;rastreador.fechar();rastreador=null}
      }
    }
    corpo=acompanhar(corpo,pose?.corpo||padrao,dt)
    if(pose?.mascara&&!camada) {
      const c=document.createElement('canvas')
      c.width=720;c.height=1280
      camada=c.getContext('2d')
    }
    const estado={t:agora/1000,dt,info,espera,contagem,vel:info.vel,
      corpo,mascara:pose?.mascara,camada,costas:!demo&&!selfie&&!espera,
      preparo:contagem?Math.max(0,1-(partida-agora)/3000):0,
      gestos:gestos.map(t=>(agora-t)/1000),
      impactos:batidas.map(t=>Math.max(0,1-(agora-t)/430)),acertos,palmas:detectadas,
      festa:agora-festa<1900,largou:agora-inicio<950,efeitos,
      fonte:api.previa?'SIMULAÇÃO ×'+api.fator:(demo?'PRÉVIA  /  ':'')+fonte[api.fonte],
      indicacao:mao?'Mostre a palma nos círculos ou toque neles.':carregando?'Carregando gestos… Você já pode tocar.':'Toque nos dois círculos para largar.'}
    const render=cena.quadro(estado)
    pontos=render.pontos
    compor(ctx,render,estado)
    controles(s,info)
    clip.atualizar(agora)
  }
  function sairDaPagina(){if(!fechado)api.fechar()}
  function suspender(){
    if(document.hidden){
      if(api.previa) api.fechar()
      else sairDaPagina()
    }
  }
  document.addEventListener('visibilitychange',suspender)
  window.addEventListener('pagehide',sairDaPagina)
  ligar(!!api.previa)
  import('./cena.js').then(m=>m.criarCena()).then(c=>{
    if(fechado){c.fechar();return}
    cena=c
    el('rec').disabled=!disponivel
    frame=requestAnimationFrame(quadro)
  }).catch(e=>{
    console.error(e)
    if(fechado)return
    desligar()
    aviso('Não foi possível abrir o 3D. Volte para o treino e verifique o WebGL.')
    el('lente').disabled=el('fundo').disabled=true
  })
  return {fechar(){
    if(fechado)return
    fechado=true
    if(!ativo()) movimento?.fechar()
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange',suspender)
    window.removeEventListener('pagehide',sairDaPagina)
    clip.parar()
    desligar()
    cena?.fechar()
    document.body.append(lista)
    dialog.close()
    dialog.remove()
  }}
}
