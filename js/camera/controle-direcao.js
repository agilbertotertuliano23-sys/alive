import { sensor, ritmoVisual } from './movimento.js'
import { projetar } from './direcao.js'

export function controleDirecao(api,el,aviso) {
  let movimento=api.sessao()?.sensor, fechado=false, inicio=0
  let demo=!!api.previa, calibrado=false
  let angulo=0, alvo=0, origem=0, giroDemo=1, velocidade=0, metros=0, cadencia=0, fase=0, ultimaVista
  const botao=el('sensor'), frente=el('frente')
  botao.hidden=!globalThis.DeviceMotionEvent&&!globalThis.DeviceOrientationEvent
  function indicar() {
    botao.setAttribute('aria-pressed',String(!!movimento))
    botao.textContent=movimento?'Sensor ✓':'Sensores'
    frente.textContent=demo&&!movimento?'Frente':calibrado?'Recentrar':'Fixar frente'
    frente.hidden=!demo&&botao.hidden
    el('esq').hidden=el('dir').hidden=!demo||!!movimento?.giro
  }
  indicar()
  function olhar(destino) {
    if(!demo||movimento?.giro) return
    origem=angulo
    alvo=destino
    giroDemo=0
  }
  function limparGiro() {
    calibrado=false
    origem=angulo=alvo=0
    giroDemo=1
  }
  function centralizar() {
    movimento?.zerar()
    if(demo&&!movimento?.giro) {olhar(0);return}
    limparGiro()
    calibrado=!!movimento?.giro
    indicar()
    aviso(calibrado?'Mordecai a 90° à esquerda e Rigby a 90° à direita. Após uma curva, toque em Recentrar.':
      'Sem orientação. Use Demonstração para ver os corredores.')
  }
  async function alternar() {
    botao.disabled=frente.disabled=true
    try {
      if(movimento) {
        movimento.fechar()
        movimento=null
        limparGiro()
        aviso(demo?'Sensores desligados. Use as setas.':'Sensores desligados. Aponte para o caminho e toque em Fixar frente.')
      } else {
        movimento=await sensor()
        if(fechado){movimento?.fechar();return}
        inicio=performance.now()
        if(movimento) centralizar()
        else aviso(demo?'Sem acesso aos sensores. Use as setas e Iniciar.':'Sem acesso aos sensores. Use Demonstração para ver a dupla.')
      }
      const s=api.sessao()
      if(s) s.sensor=movimento
      indicar()
    } finally {botao.disabled=frente.disabled=false}
  }
  botao.onclick=alternar
  frente.onclick=()=>!demo&&!movimento&&!botao.hidden?alternar():centralizar()
  el('esq').onclick=()=>olhar(-90)
  el('dir').onclick=()=>olhar(90)
  return {
    get movimento(){return movimento},
    abrirLente(simulada){
      demo=simulada
      limparGiro()
      indicar()
    },
    fechar() {
      fechado=true
      if(api.previa||!api.sessao()) movimento?.fechar()
    },
    amostra(t,dt) {
      const giro=calibrado?movimento.angulo(t):null
      const passos=movimento?.passos(t)
      const temGiro=giro!=null
      if(movimento&&inicio&&t-inicio>3200) {
        inicio=0
        if(!temGiro) aviso(demo?'Desligue os sensores para usar as setas.':'Sem orientação. Aponte para o caminho e toque em Fixar frente.')
        else if(passos==null) aviso('Sem leitura de passos. Use Iniciar.')
      }
      if(temGiro) angulo=giro
      else if(demo&&!movimento?.giro) {
        const duracao=Math.abs(alvo-origem)>90 ? .72 : .52
        giroDemo=Math.min(1,giroDemo+dt/duracao)
        angulo=origem+(alvo-origem)*(.5-.5*Math.cos(Math.PI*giroDemo))
      } else angulo=0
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
