// Somente o canvas, sem microfone. O link continua acessível ao fechar a câmera.
// guardar(blob,tipo,segundos) é opcional: devolve uma promessa com o id do clipe guardado no aparelho.
export function gravador(canvas,botao,avisar,alvo,guardar) {
  let rec, prazo, inicio
  if(!canvas.captureStream || !globalThis.MediaRecorder) {
    botao.disabled=true
    botao.title='Este navegador não grava vídeo do canvas'
  }
  function parar() {
    if(rec?.state==='recording') rec.stop()
    clearTimeout(prazo)
  }
  function alternar() {
    if(rec) return parar()
    let fluxo
    try {
      fluxo=canvas.captureStream(30)
      const mimeType=['video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
      const r=new MediaRecorder(fluxo,mimeType?{mimeType}:undefined)
      const partes=[]
      r.ondataavailable=ev=>{if(ev.data.size) partes.push(ev.data)}
      r.onstop=()=>{
        clearTimeout(prazo)
        fluxo.getTracks().forEach(t=>t.stop())
        rec=null
        botao.textContent='● Gravar'
        botao.setAttribute('aria-pressed','false')
        if(!partes.length) return avisar('Não foi possível gravar o clipe.')
        const tipo=r.mimeType||partes[0].type
        const blob=new Blob(partes,{type:tipo})
        const url=URL.createObjectURL(blob)
        const item=document.createElement('div')
        item.className='dupla-salvar'
        item.innerHTML='<a>Baixar clipe</a><button aria-label="Descartar clipe">×</button>'
        const link=item.querySelector('a')
        link.href=url
        link.download='Alive-'+Date.now()+(tipo.includes('mp4')?'.mp4':'.webm')
        const segundos=Math.round((performance.now()-inicio)/1000)
        guardar?.(blob,tipo,segundos)?.then(id=>{if(id) link.textContent='Baixar clipe · guardado no app'}).catch(()=>{})
        item.querySelector('button').onclick=()=>{URL.revokeObjectURL(url);item.remove()}
        const lista=alvo.isConnected?alvo:document.querySelector('.dupla-clipes')
        lista?.append(item)
      }
      r.onerror=()=>{parar();avisar('Falha ao gravar o clipe.')}
      r.start(1000)
      rec=r
      inicio=performance.now()
      botao.setAttribute('aria-pressed','true')
      prazo=setTimeout(parar,30000)
    } catch {
      fluxo?.getTracks().forEach(t=>t.stop())
      avisar('Gravação indisponível neste aparelho.')
    }
  }
  botao.onclick=alternar
  return {parar,atualizar(agora) {
    const texto='■ '+Math.min(30,Math.max(0,Math.ceil((30000-agora+inicio)/1000)))+' s'
    if(rec&&botao.textContent!==texto) botao.textContent=texto
  }}
}
