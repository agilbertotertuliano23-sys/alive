import { desenharMapa } from './mapa.js';
import { totalPontos } from './rota.js';

const DURACAO = 15000;

// Interpola dentro de cada trecho, sem unir o fim de um ao começo do seguinte.
export function parteDaRota(rota, quantos) {
  const parte=[];
  for(const trecho of rota){
    const n=Math.floor(quantos);
    if(n<1)break;
    const pontos=trecho.slice(0,n);
    if(n<trecho.length && quantos>n){
      const a=trecho[n-1],b=trecho[n];
      pontos.push(a.map((x,i)=>x+(b[i]-x)*(quantos-n)));
    }
    parte.push(pontos);
    quantos-=trecho.length;
  }
  return parte;
}

export function reproduzir(el,rota,botao) {
  if(!el)return;
  if(el._parar) return el._parar();
  const total=totalPontos(rota);
  const inicio=performance.now();
  const seguir=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const titulo=botao.textContent;
  botao.textContent='Parar percurso';
  let frame,ultimo=-100;
  el._parar=()=>{
    cancelAnimationFrame(frame);
    el._parar=null;
    botao.textContent=titulo;
    if(el.isConnected)desenharMapa(el,rota);
  };
  const quadro=agora=>{
    const f=Math.min(1,(agora-inicio)/DURACAO);
    if(f>=1 || !el.isConnected || !el.clientWidth) return el._parar();
    if(agora-ultimo>32){
      ultimo=agora;
      desenharMapa(el,parteDaRota(rota,1+(total-1)*f),{seguir,completo:rota});
    }
    frame=requestAnimationFrame(quadro);
  };
  frame=requestAnimationFrame(quadro);
}
