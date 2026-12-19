import { fmtNum, fmtDist, fmtTempo, fmtRitmo } from './calc.js';
import { amostras, quadro } from './instrumentos.js';

const titulos = ['+STAR+LOCKERS','+EQ+ASSESSMENT','+ORBTL+RETRIEVAL'];
const descricoes = [
  'Sessões por tempo e distância. Os alvos acesos pertencem ao intervalo selecionado.',
  'Distância por sessão em pixels e duração em traços brancos. As curvas interpolam as sessões na ordem do histórico.',
  'Distância em vermelho e duração em azul. O arco aceso cresce conforme o valor se aproxima do pico do período.'
];

function leituras(d,serie) {
  const ritmo=d.mov && d.dist ? fmtRitmo(d.mov*1000/d.dist)+'/km' : '—';
  const pico=k=>Math.max(...serie.map(a=>a[k]));
  const pct=v=>fmtNum(v*100,0)+'%';
  return [
    [['01 / INTERVALO',d.rotulo],['02 / SESSÕES',d.itens.length],['03 / RITMO',ritmo]],
    [['01 / VOLUME',fmtDist(d.dist)],['02 / MOVIMENTO',fmtTempo(d.mov)],['03 / SINAL','KM ▪   TEMPO —']],
    [['01 / DISTÂNCIA',pct(d.volume)+' · '+fmtDist(pico('dist'))],['02 / TEMPO',pct(d.tempo)+' · '+fmtTempo(pico('mov'))],['03 / ESCALA','% DO PICO']]
  ].map(linhas=>linhas.map(([nome,valor])=>`<div><span>${nome}</span><b>${valor}</b></div>`).join(''));
}
export function paineis(serie, atual) {
  const rodapes=leituras(serie[atual],serie);
  return titulos.map((titulo,i)=>`<article class="rel-painel">
    <header><h3>${titulo}</h3><i aria-hidden="true"></i></header>
    <canvas width="720" height="960" role="img" aria-label="${descricoes[i]}" title="${descricoes[i]}"></canvas>
    <footer>${rodapes[i]}</footer></article>`).join('');
}

export function animarPaineis(el,modelo,selecionar) {
  const telas=Array.from(el.querySelectorAll('.rel-painel canvas'));
  const ctx=telas.map(tela=>tela.getContext('2d'));
  if (!ctx.length || ctx.some(c=>!c)) return;
  ctx.forEach(c=>c.setTransform(2,0,0,2,0,0));
  // Ao deslizar, renderiza só as telas que estão dentro da faixa.
  const ativos=ctx.slice();
  const observador=globalThis.IntersectionObserver && new IntersectionObserver(entradas=>{
    for(const entrada of entradas) {
      const i=telas.indexOf(entrada.target);
      ativos[i]=entrada.isIntersecting ? ctx[i] : null;
    }
    desenhar();
  }, {root:el.querySelector('.rel-paineis')});
  telas.forEach(tela=>observador?.observe(tela));
  const pontos=amostras(modelo.serie);
  let frame, inicio=0, t=0, colunas;
  const centro=()=>{
    const alvo=pontos.findIndex(p=>p.i===modelo.indice);
    if(alvo<0) return 0;
    return alvo+(modelo.serie[modelo.indice].itens.length-1)/2;
  };
  let cursor=centro();
  function desenhar(){
    colunas=quadro(ativos,pontos,modelo.serie,modelo.indice,t,cursor);
  }
  function avancar(ms){
    frame=requestAnimationFrame(avancar);
    if(ms-inicio<33) return;
    const dt=inicio ? Math.min(.1,(ms-inicio)/1000) : 0;
    inicio=ms;
    t+=dt;
    cursor+=dt*(modelo.serie[modelo.indice].itens.length/3.2);
    desenhar();
  }
  function parar(){
    cancelAnimationFrame(frame);
    inicio=0;
  }
  telas[0].onclick=ev=>{
    const r=telas[0].getBoundingClientRect();
    const x=(ev.clientX-r.left)*360/r.width, y=(ev.clientY-r.top)*480/r.height;
    const dist=p=>Math.hypot(x-p.x,y-p.y);
    const p=pontos.reduce((a,b)=>!a || dist(b)<dist(a)?b:a,null);
    if(p && dist(p)<24) selecionar(p.i);
  };
  telas[1].onclick=ev=>{
    const r=telas[1].getBoundingClientRect();
    const j=Math.round(((ev.clientX-r.left)*360/r.width-30)/10);
    if(colunas[j]) selecionar(colunas[j].i);
  };
  desenhar();
  return {
    tocar(ativo) {
      parar();
      if(ativo && t===0) cursor=Math.max(0,pontos.findIndex(p=>p.i===modelo.indice));
      if(ativo) frame=requestAnimationFrame(avancar);
    },
    mover(manual) {
      const valores=leituras(modelo.serie[modelo.indice],modelo.serie);
      el.querySelectorAll('.rel-painel footer').forEach((f,i)=>f.innerHTML=valores[i]);
      if(manual) cursor=centro();
      else cursor=pontos.findIndex(p=>p.i===modelo.indice);
      desenhar();
    },
    parar() { parar(); observador?.disconnect(); }
  };
}
