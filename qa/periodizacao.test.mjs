import test from 'node:test';
import assert from 'node:assert/strict';
import { chave, calendario, mudarMes, somar } from '../js/agenda.js';
import { htmlEstatisticas, serieDoPeriodo } from '../js/estatisticas.js';
import { htmlPeriodizacao, montarCalendario } from '../js/periodizacao.js';
import { estado } from '../js/estado.js';

const hoje = new Date(2026,11,15,17);
const sessao = (data,dist,movimento,atividade='corrida') => ({
  id:String(dist), atividade, fonte:'gps', data:data.toISOString(), resumo:{dist,movimento}
});
const hist = [
  sessao(new Date(2026,11,15,0,1),3000,900),
  sessao(hoje,2000,1200,'ciclismo'),
  sessao(new Date(2026,11,13,23,59),10000,1500),
];

test('calendário cobre todo mês, de segunda a domingo, incluindo fevereiro bissexto',()=>{
  const jan = new Date(2024,0,31);
  assert.equal(chave(mudarMes(jan,1)),'2024-02-29');
  assert.equal(chave(mudarMes(jan,-1)),'2023-12-31');
  for (let i=0;i<60;i++) {
    const dia = mudarMes(jan,i);
    const { mapa, mesDias, selecionado } = calendario([],null,dia,'',hoje);
    assert.equal(mapa.length,182);
    assert.equal(mesDias[0].data.getDay(),1);
    assert.equal(mesDias.at(-1).data.getDay(),0);
    assert.equal(selecionado.k,chave(dia));
    assert.equal(mesDias.filter(d=>d.data.getMonth()===dia.getMonth()).length,dia.getDate());
  }
});

test('o somatório local do dia respeita a modalidade e a data real da sessão do plano',()=>{
  const ct = { carreiraId:'5k', dias:[0,5], porSemana:2, assinadoEm:new Date(2026,11,14,7).toISOString() };
  const cal = calendario(hist,ct,hoje,'',hoje);
  assert.equal(cal.selecionado.treino.dist,5000);
  const segunda = cal.mesDias.find(d=>d.k==='2026-12-14');
  assert.equal(segunda.plano.feita.id,'3000');
  assert.equal(segunda.treino,undefined);
  const bike = calendario(hist,ct,hoje,'ciclismo',hoje);
  assert.equal(bike.selecionado.treino.dist,2000);
  assert.ok(bike.mesDias.every(d=>!d.plano));
  assert.equal(cal.mapa.find(d=>d.k===chave(hoje)).treino.mov,2100);
});

test('os gráficos usam picos independentes e mantêm intervalos sem atividade',()=>{
  for(const n of [7,28,12]) {
    const serie = serieDoPeriodo([...hist,sessao(somar(hoje,-100),30000,7000)],n,hoje);
    assert.equal(serie.length,n);
    assert.equal(serie.at(-1).volume,.5);
    assert.equal(serie.at(-1).tempo,1);
    assert.equal(serie.at(-1).itens.length,2);
    assert.equal(serie.at(n===12 ? -2 : -3).tempo,1500/2100);
    assert.equal(serie[0].dist,0);
  }
  const tela = htmlEstatisticas([]);
  assert.doesNotMatch(tela,/NaN|undefined|Infinity/);
  assert.equal((tela.match(/class="rel-painel"/g)||[]).length,3);
});

test('seleção do dia, navegação e nota persistem sem interpretar HTML',()=>{
  const eventos = {}, campos = {textarea:{value:'',focus(){}}};
  const painel = { querySelector:s=>campos[s] || null };
  montarCalendario({addEventListener:(ev,fn)=>eventos[ev]=fn,querySelector:()=>painel});
  let salvo;
  globalThis.localStorage = {setItem:(_,json)=>salvo=JSON.parse(json)};
  const clicar = (cal,data) => eventos.click({target:{closest:()=>({dataset:{cal,data}})}});
  assert.match(htmlPeriodizacao(),/Periodização/);
  clicar('dia','2024-01-31');
  clicar('proximo');
  assert.match(painel.innerHTML,/Fev 2024/);
  campos.textarea.value = '</textarea><img>';
  clicar('salvar');
  assert.equal(salvo.notasDia['2024-02-29'],'</textarea><img>');
  assert.doesNotMatch(painel.innerHTML,/<img>/);
  campos.textarea.value = '';
  clicar('salvar');
  assert.deepEqual(salvo.notasDia,{});
});
