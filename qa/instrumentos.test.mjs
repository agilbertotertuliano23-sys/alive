import test from 'node:test';
import assert from 'node:assert/strict';
import { exemplos } from './atividades-exemplo.js';
import { serieDoPeriodo } from '../js/estatisticas.js';
import { amostras, quadro, espectro } from '../js/instrumentos.js';
import { animarPaineis } from '../js/paineis.js';
import { estado } from '../js/estado.js';
import { htmlPeriodizacao, montarCalendario } from '../js/periodizacao.js';

const agora = new Date(2026,11,15,21);
const hist = exemplos(agora);
const serie = serieDoPeriodo(hist,12,agora);
const pontos = amostras(serie);

function contexto() {
  return {
    formas:0, setTransform(){}, clearRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}, fill(){},
    arc(...v){ assert.ok(v.every(Number.isFinite)); this.formas++; },
    fillRect(...v){ assert.ok(v.every(Number.isFinite)); this.formas++; },
    createRadialGradient(){return {addColorStop(_,cor){assert.match(cor,/^#[a-f0-9]{6}([a-f0-9]{2})?$/i);}};}
  };
}
test('a matriz percorre as sessões e os três painéis desenham quadros válidos',()=>{
  const ctx=[contexto(),contexto(),contexto()];
  for(let i=0;i<12;i++) {
    const cursor=pontos.findIndex(p=>p.i===i);
    const colunas=quadro(ctx,pontos,serie,i,i*.72,cursor);
    assert.equal(colunas.length,31);
    assert.equal(colunas[15].i,i);
    assert.ok(colunas.every(p=>p.v>=0 && p.v<=1 && p.t>=0 && p.t<=1));
  }
  assert.ok(ctx.every(c=>c.formas>0));
  assert.deepEqual(espectro([],0),[]);
  quadro(ctx,[],serieDoPeriodo([],7),0,0,0);
});

test('pausa, seleção e saída interrompem a animação',()=>{
  let tick;
  globalThis.requestAnimationFrame = fn=>{tick=fn;return 1;};
  globalThis.cancelAnimationFrame = ()=>{tick=null;};
  const telas=Array.from({length:3},()=>({getContext:contexto, getBoundingClientRect:()=>({left:0,width:360})}));
  const rodapes=[{},{},{}];
  const modelo={serie,indice:11};
  let selecionado;
  const a=animarPaineis({querySelectorAll:s=>s.includes('canvas') ? telas : rodapes},modelo,i=>selecionado=i);
  a.tocar(true);
  tick(100); tick(140);
  a.tocar(false);
  assert.equal(tick,null);
  modelo.indice=3;
  a.mover(true);
  telas[1].onclick({clientX:180});
  assert.equal(selecionado,3);
  assert.ok(rodapes[0].innerHTML.includes(serie[3].rotulo));
  a.tocar(true); a.parar();
  assert.equal(tick,null);
});

test('cada cartão abre o calendário da modalidade e mantém a grade semanal',()=>{
  estado.historico=hist;
  const tela=htmlPeriodizacao();
  assert.equal((tela.match(/class="cal-habito"/g)||[]).length,3);
  const eventos={}, folha={showModal(){this.open=true;},close(){this.open=false;}};
  const painel={querySelector:()=>null};
  montarCalendario({dataset:{},querySelector:s=>s==='.cal-folha'?folha:painel,addEventListener:(tipo,f)=>eventos[tipo]=f});
  const clicar=(cal,modoCal)=>eventos.click({target:{closest:()=>({dataset:{cal,modoCal}})}});
  for(const [id,nome] of [['corrida','Corrida'],['esteira','Esteira'],['caminhada','Caminhada']]){
    clicar('abrir',id);
    assert.ok(folha.open);
    assert.ok(painel.innerHTML.includes(`<b>${nome}</b>`));
    assert.equal((painel.innerHTML.match(/<i title=/g)||[]).length,182);
    clicar('fechar');
    assert.equal(folha.open,false);
  }
});
