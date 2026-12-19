import { Malha,cor } from './malha.js';

// Os pontos ficam espaçados ao longo da rua, em vez de flutuar entre os prédios.
export function paradas(sem,rota) {
  const n=sem.sessoes.length, final=sem.fase==='Polimento';
  const alvos=({2:[30,-52],3:[32,-9,-52],4:[35,6,-27,-52]})[n];
  return alvos.map((z,i)=>{
    if(final && i===n-1) return 1;
    let a=0,b=final ? .68 : 1;
    for(let j=0;j<18;j++) {
      const meio=(a+b)/2;
      if(rota.posicao(meio)[2]-rota.pontos[0][2]+60>z) a=meio;
      else b=meio;
    }
    // Na orla a primeira curva chega ao cais. Posicione o treino na avenida de acesso.
    if(i===0 && Math.abs(rota.posicao(b)[0])>28 && rota.posicao(b)[0]*rota.pontos[0][0]<0)
      return 58/rota.total;
    return (a+b)/2;
  });
}

export function fitaLuminosa(rota) {
  const m=new Malha();
  m.fita(rota.pontos,8.4,cor(0xc6f432),.12,(i,lado)=>[lado,rota.dist[i]/rota.total,0]);
  return m.finalizar();
}

// Passada em coordenadas locais. O eixo +Z acompanha a tangente da rua.
export function corredor(fase) {
  const m=new Malha(), claro=cor(0xf3f9ff), roupa=cor(0xc6f432), escuro=cor(0x323e52);
  const sobe=.085*Math.cos(fase*2);
  const quadril=[0,1.04+sobe,0], peito=[0,1.59+sobe,.14];
  m.anel(quadril,peito,.155,.236,roupa,9);
  m.anel(peito,[0,1.68+sobe,.165],.236,.1,roupa,9);
  m.anel([0,1.65+sobe,.17],[0,1.86+sobe,.21],.10,.161,claro,9);
  m.anel([0,1.86+sobe,.21],[0,2.01+sobe,.21],.161,.035,claro,9);
  for(const l of [-1,1]) {
    const f=fase+(l<0?Math.PI:0), giro=.22+.95*Math.cos(f);
    const coxa=[.12*l,quadril[1],0];
    const joelho=[.12*l,coxa[1]-.49*Math.cos(giro),.49*Math.sin(giro)];
    const g=giro-.38-1.12*Math.max(0,Math.sin(f));
    const pe=[.12*l,Math.max(.09,joelho[1]-.49*Math.cos(g)),joelho[2]+.49*Math.sin(g)];
    m.anel(coxa,joelho,.135,.085,escuro);
    m.anel(joelho,pe,.092,.052,claro);
    m.anel(pe,[pe[0],pe[1]-.025,pe[2]+.23],.086,.067,roupa);
    const a=-.3-Math.cos(f)*.78;
    const ombro=[.212*l,peito[1],peito[2]];
    const cotovelo=[.28*l,ombro[1]-.37*Math.cos(a),ombro[2]+.37*Math.sin(a)];
    m.anel(ombro,cotovelo,.094,.07,claro);
    m.anel(cotovelo,[.24*l,cotovelo[1]+.38*Math.sin(a+.42),cotovelo[2]+.37*Math.cos(a+.42)],.073,.06,claro);
  }
  return m.finalizar();
}
