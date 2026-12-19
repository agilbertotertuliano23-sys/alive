// Histórico descartável da prévia. Cada treino usa o mesmo cálculo de parciais da gravação.
import { novaSessao, avancar } from '../js/calc.js';
import { montarItem, amostrar } from '../js/historico.js';
import { somar } from '../js/agenda.js';

export function exemplos(hoje=new Date()) {
  const itens=[];
  let s=97;
  const sorte=()=>((s=(1664525*s+1013904223)>>>0)/4294967296);
  for (let dia=0;dia<182;dia++) {
    for(const [atividade,nome,hora,vel,frequencia] of [
      ['corrida','Corrida ao ar livre',6,10,.47],['esteira','Corrida na esteira',12,8,.32],['caminhada','Caminhada',18,5,.49]
    ]) {
      if (dia && sorte()>frequencia) continue;
      const data=somar(hoje,-dia);
      data.setHours(hora,15,0,0);
      if (data>hoje) continue;
      const reg=novaSessao(), amostras=[];
      const duracao=90+Math.round(270*sorte()), v=vel*(.8+.45*sorte());
      amostrar(amostras,reg,true);
      for (let j=0;j<duracao;j++) {
        avancar(reg,10,10*v*(.95+.1*sorte())/3.6);
        amostrar(amostras,reg);
      }
      const alvo={tipo:'livre',nome,dist:reg.dist};
      itens.push(montarItem({reg,amostras,atividade,alvo,data,fonte:'simulacao',exemplo:true}));
    }
  }
  return itens.sort((a,b)=>b.data.localeCompare(a.data));
}
