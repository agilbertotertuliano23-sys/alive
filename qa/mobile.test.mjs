import {test} from 'node:test';
import assert from 'node:assert/strict';
import { gestosCalendario } from '../js/gestos-calendario.js';
import { ligarEstatisticas, pararEstatisticas } from '../js/estatisticas.js';

test('deslizar muda o mês, rolar não muda e puxar a alça fecha o calendário',()=>{
  const eventos={}, cliques=[];
  const modal={
    open:true,style:{removeProperty(){}},
    close(){this.open=false;},
    querySelector(q){return {click:()=>cliques.push(q)};}
  };
  const grade={closest:q=>q==='.cal-folha'?modal:q==='.cal-grade'?grade:null};
  const alca={closest:q=>q==='.cal-folha'?modal:q==='.cal-puxador'?alca:null,setPointerCapture(){}};
  gestosCalendario({addEventListener:(nome,fn)=>eventos[nome]=fn},()=>{});
  function gesto(target,dx,dy){
    const p={isPrimary:true,button:0,pointerId:1,target,clientX:124,clientY:215};
    eventos.pointerdown(p);
    eventos.pointermove({...p,clientX:124+dx,clientY:215+dy});
    eventos.pointerup({...p,clientX:124+dx,clientY:215+dy});
  }
  gesto(grade,20,100);
  gesto(grade,-70,9);
  gesto(grade,76,-11);
  assert.deepEqual(cliques,['[data-cal="proximo"]','[data-cal="anterior"]']);
  gesto(alca,1,40);
  assert.ok(modal.open);
  gesto(alca,2,98);
  assert.equal(modal.open,false);
});

test('o painel ativo acompanha a rolagem e permanece ao filtrar e redimensionar',()=>{
  const eventos={}, botoes=Array.from({length:3},()=>({setAttribute(k,v){this[k]=v;}}));
  const faixa={clientWidth:358,scrollWidth:1074,scrollLeft:0,matches:()=>true,scrollTo({left}){this.scrollLeft=left;}};
  const campo={disabled:true,setAttribute(){},focus(){}};
  const el={
    querySelectorAll(q){return q==='[data-grafico]'?botoes:q==='.rel-painel'?[{}]:[];},
    querySelector:q=>q==='.rel-paineis'?faixa:campo, addEventListener:(nome,fn)=>eventos[nome]=fn,
    classList:{toggle(){},add(){}},
    set innerHTML(_){faixa.scrollLeft=0;}
  };
  globalThis.window={addEventListener:(nome,fn)=>eventos[nome]=fn};
  globalThis.document={addEventListener(){}};
  ligarEstatisticas({querySelector:()=>el},[]);
  const clicar=dataset=>eventos.click({target:{closest:()=>({dataset})}});
  clicar({grafico:'1'});
  assert.equal(faixa.scrollLeft,358);
  faixa.scrollLeft=716;
  eventos.scroll({target:faixa});
  assert.equal(botoes[2]['aria-pressed'],'true');
  clicar({janela:'7'});
  assert.equal(faixa.scrollLeft,716);
  faixa.clientWidth=288;
  eventos.resize();
  assert.equal(faixa.scrollLeft,576);
  pararEstatisticas();
});
