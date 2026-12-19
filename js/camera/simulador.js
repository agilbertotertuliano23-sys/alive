import { novaSessao, avancar, pausar, retomar } from '../calc.js'
import { registrarVolta } from '../cronometro.js'

// A prévia usa a mesma matemática da atividade, sem abrir GPS nem mexer no histórico.
export function simulador(fechar, agora=()=>performance.now()) {
  let s=null, ultimo=0, fator=1
  function atualizar() {
    if(!s) return
    const t=agora()
    const dt=Math.max(0,t-ultimo)*fator/1000
    ultimo=t
    avancar(s.reg,dt,s.painelVel*dt/3.6)
    s.velReal=s.painelVel
  }
  return {
    previa:true, fonte:'simulacao', fechar, encerrar:fechar,
    get fator(){return fator},
    alternarTempo(){atualizar();fator=fator===1?10:1},
    marcarVolta(){atualizar();return registrarVolta(s.reg)},
    iniciar(){
      ultimo=agora()
      s={reg:novaSessao(),relogio:'movimento',fonte:'simulacao',painelVel:10,velReal:10}
    },
    sessao(){atualizar();return s},
    pausar(){
      atualizar()
      if(s.reg.pausado) retomar(s.reg)
      else pausar(s.reg)
    },
    ajustarVel(delta){
      atualizar()
      s.painelVel=Math.max(0,Math.min(25,s.painelVel+delta))
    }
  }
}
