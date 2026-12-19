import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as K from '../js/carreiras.js';
import { estado } from '../js/estado.js';
import { htmlTrilha, dadosTrilha, clicarTrilha } from '../js/trilha.js';
import { montarItem } from '../js/historico.js';
import { novaSessao, avancar } from '../js/calc.js';
import { pontosDaSemana } from '../js/estrada.js';
import { aoClicar } from '../js/contrato.js';

const escolher = (carreiraId, porSemana) => ({ carreiraId, porSemana, dias: K.DIAS_PADRAO[porSemana] });
const inicio = new Date();
inicio.setHours(0,0,0,0);
const ct = { ...escolher('10k',3), assinadoEm: inicio.toISOString() };
const gravada = (i, extra={}) => ({
  data: new Date(inicio.getTime() + i*60000).toISOString(), atividade: 'corrida',
  fonte: 'gps', id: 's'+i, resumo: { dist:3200, movimento:1300 }, ...extra,
});

test('todas as semanas e frequências mostram um ponto por treino, com chegada na última semana', () => {
  estado.contrato = null;
  const fases = new Set();
  for (const c of K.CARREIRAS) for (const freq of [2,3,4]) {
    const escolha = escolher(c.id,freq);
    const dados = dadosTrilha(escolha);
    assert.equal(dados.total,c.semanas*freq);
    for (const sem of dados.semanas) {
      const html = htmlTrilha(escolha,true,sem.n);
      fases.add(sem.fase);
      assert.equal(html.match(/data-ponto=/g).length, freq);
      assert.equal(html.match(/aria-label="Semana \d+,/g).length,c.semanas);
      assert.equal(html.match(/class="trilha-atleta"/g).length,1);
      assert.equal(html.includes('stroke-dasharray="5 5"'),sem.n===c.semanas-1);
      assert.doesNotMatch(html,/NaN|undefined|data-treinar|trilha-pintar/);
      const pontos = pontosDaSemana(sem);
      for (let i=1;i<freq;i++) assert.ok(pontos[i-1].y-pontos[i].y >= 65);
    }
  }
  assert.equal(fases.size,4);
});

test('começar pelo longo mantém os outros pontos disponíveis e liga o histórico certo', () => {
  estado.contrato = ct;
  estado.historico = [];
  globalThis.location = { hash: '#contrato' };
  aoClicar({target:{ closest: sel => sel === '[data-treinar]' ? {dataset:{treinar:'2'}} : null }});
  assert.equal(location.hash,'#volta/gravar');
  const reg = novaSessao();
  avancar(reg,1500,5000);
  const alvo = { tipo: 'livre', nome: 'Longo', pontoCarreira: estado.metaCarreira.ponto };
  const h = montarItem({ reg, alvo, atividade:'corrida', fonte:'gps', amostras:[[0,0,0],[1500,1500,5000]], data:new Date(inicio.getTime()+3600000) });
  estado.historico = [h, gravada(1,{exemplo:true}), gravada(2,{fonte:'simulacao'})];
  const dados = dadosTrilha(ct);
  assert.equal(dados.feitas,1);
  assert.equal(dados.semanas[0].sessoes[2].feita.id,h.id);
  assert.equal(dados.semanas[0].sessoes[0].feita,null);
  const html = htmlTrilha(ct,true);
  assert.equal(html.match(/class="trilha-pintar"/g).length,1);
  assert.match(html,/class="no agora"[^>]*data-ponto="0"/);
  const ficha = {};
  const raiz = { dataset:{indice:'0'}, querySelectorAll:()=>[], querySelector:()=>ficha };
  const b = {dataset:{ponto:'2'}, closest:()=>raiz};
  assert.ok(clicarTrilha({ target:{closest:()=>b} },ct));
  assert.ok(ficha.outerHTML.includes('#volta/s/'+h.id));
  assert.doesNotMatch(ficha.outerHTML,/data-treinar/);
  estado.historico.push(gravada(4),gravada(5),gravada(6));
  assert.equal(dadosTrilha(ct).feitas,3);
  assert.match(htmlTrilha(ct,true),/Semana cumprida/);
  assert.doesNotMatch(htmlTrilha(ct,true,1),/trilha-atleta|data-treinar/);
});

test('a virada da semana mantém as lacunas da anterior e ignora marca de outro contrato', () => {
  const agora = new Date(inicio);
  agora.setDate(agora.getDate()+7);
  estado.contrato = ct;
  estado.historico = [gravada(1,{pontoCarreira:{contrato:'antigo',semana:0,indice:2}})];
  const dados = dadosTrilha(ct,agora);
  assert.equal(dados.atual,1);
  assert.equal(dados.semanas[0].sessoes[0].feita.id,'s1');
  assert.equal(dados.semanas[0].sessoes[2].feita,null);
  assert.equal(dados.semanas[1].feitas,0);
  assert.equal(dados.semanas[0].cumprida,false);
});
