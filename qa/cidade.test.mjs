import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../assets/vendor/three/three.module.min.js';
import { CARREIRAS, fase } from '../js/carreiras.js';
import { setor } from '../js/cidade/bairros.js';
import { corredor, fitaLuminosa, paradas } from '../js/cidade/curso.js';
import { ajustar } from '../js/cidade/visor.js';
import { parteDaRota } from '../js/replay.js';

test('as quatro carreiras conectam setores sem saltos e mantêm os marcadores dentro da tela',()=>{
  const rotas=new Set();
  for(const [modelo,c] of CARREIRAS.entries()){
    let fim;
    for(let n=0;n<c.semanas;n++){
      const sem={n,fase:fase(n,c.semanas)};
      const {geo,rota}=setor(sem,modelo);
      if(n===0)rotas.add(rota.total);
      assert.ok(geo.every(Number.isFinite));
      assert.equal(geo.length%27,0);
      if(fim)assert.deepEqual(rota.posicao(0),fim);
      fim=rota.posicao(1);
      const fita=fitaLuminosa(rota);
      assert.ok(fita.every(Number.isFinite));
      assert.equal(fita.length/54,rota.pontos.length-1);
      const camera=new T.OrthographicCamera();
      ajustar(camera,{x:0,z:-120*n,angulo:(n%2?-1:1)*.31,inclinacao:.94,zoom:1},360/430);
      for(const qtd of [2,3,4]){
        sem.sessoes=Array(qtd);
        const posicoes=paradas(sem,rota);
        if(n===c.semanas-1)assert.equal(posicoes.at(-1),1);
        const tela=[];
        for(const [i,f] of posicoes.entries()){
          assert.ok(!i||f>posicoes[i-1]);
          const p=new T.Vector3(...rota.posicao(f)).project(camera);
          const x=(p.x+1)*144,y=(1-p.y)*172;
          assert.ok(x>22&&x<266&&y>43&&y<322);
          assert.ok(!(x>224&&y>176),'painel de câmera');
          assert.ok(!(x<120&&y>285),'botão Percorrer');
          for(const a of tela)assert.ok(Math.hypot(x-a.x,y-a.y)>44,'áreas de toque');
          tela.push({x,y});
        }
      }
    }
  }
  assert.equal(rotas.size,4);
});
test('a entrada da pista tem passagem livre pelas arquibancadas',()=>{
  const {geo,rota}=setor({n:7,fase:'Polimento'});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(geo,9),3,0));
  const obj=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const raio=new T.Raycaster();
  for(let i=0;i<=240;i++) {
    const [x,y,z]=rota.posicao(i/240);
    raio.set(new T.Vector3(x,40,z),new T.Vector3(0,-1,0));
    assert.ok(raio.intersectObject(obj)[0]?.point.y<y,'rota livre em '+i);
  }
});

test('a passada mantém a mesma malha durante a animação',()=>{
  const n=corredor(0).length;
  for(let i=0;i<32;i++) {
    const v=corredor(Math.PI*i/16);
    assert.equal(v.length,n);
    assert.ok(v.every(Number.isFinite));
  }
});
test('o replay interpola a posição sem desenhar a lacuna de GPS',()=>{
  const r=[[[10,1],[12,3]],[[18,4],[20,8]]];
  assert.deepEqual(parteDaRota(r,1.5),[[[10,1],[11,2]]]);
  assert.deepEqual(parteDaRota(r,2.7),[r[0]]);
  assert.deepEqual(parteDaRota(r,3.5),[r[0],[[18,4],[19,6]]]);
  assert.deepEqual(parteDaRota(r,4),r);
});
