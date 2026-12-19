import { sensor, ritmoVisual } from './movimento.js'
import { normalizar, projetar } from './direcao.js'

export function controleDirecao(api,el,aviso) {
  let movimento=api.sessao()?.sensor, fechado=false, inicio=0
  let angulo=0, alvo=0, velocidade=0, metros=0, cadencia=0, fase=0, ultimaVista
  const botao=el('sensor'), frente=el('frente')
  botao.hidden=!globalThis.DeviceMotionEvent&&!globalThis.DeviceOrientationEvent
  function indicar() {
    botao.setAttribute('aria-pressed',String(!!movimento))
    botao.textContent=movimento?'Sensor ✓':'Sensores'
    frente.textContent=movimento?'Recentrar':botao.hidden?'Frente':'Fixar frente'
  }
  indicar()
  function centralizar() {
    movimento?.zerar()
    alvo=angulo=0
    aviso(movimento?.mov&&!api.sessao()?'Frente definida. Comece a correr para largar.':'Frente definida. Vire para os lados para ver a dupla.')
  }
  async function alternar() {
    botao.disabled=frente.disabled=true
    try {
      if(movimento) {
        movimento.fechar()
        movimento=null
        alvo=0
        aviso('Sensores desligados. Use os botões para olhar para os lados.')
      } else {
        movimento=await sensor()
        if(fechado){movimento?.fechar();return}
        inicio=performance.now()
        if(movimento) centralizar()
        else aviso('Sem acesso aos sensores. Use as setas e a largada manual.')
      }
      const s=api.sessao()
      if(s) s.sensor=movimento
      indicar()
    } finally {botao.disabled=frente.disabled=false}
  }
  botao.onclick=alternar
  frente.onclick=()=>!movimento&&!botao.hidden?alternar():centralizar()
  el('esq').onclick=()=>{alvo=-90}
  el('dir').onclick=()=>{alvo=90}
  return {
    get movimento(){return movimento},
    fechar() {
      fechado=true
      if(api.previa||!api.sessao()) movimento?.fechar()
    },
    amostra(t,dt) {
      const giro=movimento?.angulo(t)
      const passos=movimento?.passos(t)
      const temGiro=giro!=null
      if(el('esq').hidden!==temGiro) el('esq').hidden=el('dir').hidden=temGiro
      if(movimento&&inicio&&t-inicio>3200) {
        inicio=0
        if(!temGiro||passos==null) aviso(!temGiro&&passos==null?'Sem sinal dos sensores. Use as setas e Iniciar.':
          !temGiro?'Sem orientação. Use as setas. Os passos controlam a corrida.':'Sem leitura de passos. Use Iniciar.')
      }
      if(temGiro) angulo=giro
      else {
        angulo=normalizar(angulo+normalizar(alvo-angulo)*(1-Math.exp(-dt*8)))
        if(Math.abs(angulo-alvo)<.1) angulo=alvo
      }
      const vista=projetar(angulo,temGiro?movimento.inclinacao():0)
      if(ultimaVista!==(vista?.i??-1)) {
        const id=vista?.i??-1
        ultimaVista=id
        for(const [i,n] of ['esq','dir'].entries()) el(n).setAttribute('aria-pressed',String(id===i))
      }
      return {angulo,passos,vista}
    },
    animar(info,passos,dt) {
      const v=ritmoVisual(info,passos)
      velocidade+=(v-velocidade)*(1-Math.exp(-dt*(v>velocidade?9:6)))
      if(velocidade<.3||info.pausa) velocidade=0
      cadencia=passos>0?(cadencia?cadencia+(passos-cadencia)*(1-Math.exp(-5*dt)):passos):0
      metros+=velocidade*dt/3.6
      if(velocidade>=1) fase=(fase+dt*(cadencia||Math.min(198,138+velocidade*3.1))/120)%1
      return {vel:velocidade,cadenciaReal:cadencia,metros,fase}
    }
  }
}
