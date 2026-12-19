import * as T from '../../assets/vendor/three/three.module.min.js';
import { setor } from './bairros.js';
import { PASSO, mix } from './malha.js';
import { corredor, fitaLuminosa, paradas } from './curso.js';
import { vertice, cidade, caminho } from './luz.js';
import { gestos } from './gestos.js';

let motor;
function iniciar() {
  if (!motor) {
    motor=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
    motor.setClearColor(0x101722);
    motor.domElement.setAttribute('aria-hidden','true');
  }
  return motor;
}

function objeto(dados, fragmentShader=cidade, valores={}) {
  const geo=new T.BufferGeometry();
  const buffer=new T.InterleavedBuffer(dados,9);
  ['position','tinta','detalhe'].forEach((nome,i)=>geo.setAttribute(nome,new T.InterleavedBufferAttribute(buffer,3,i*3)));
  const uniforms=Object.fromEntries(Object.entries(valores).map(([k,value])=>[k,{value}]));
  const material=new T.RawShaderMaterial({vertexShader:vertice,fragmentShader,uniforms,
    glslVersion:T.GLSL3,side:T.DoubleSide,transparent:fragmentShader===caminho,depthWrite:fragmentShader!==caminho});
  material.forceSinglePass=true;
  return new T.Mesh(geo,material);
}

const limitar=(x,a,b)=>Math.max(a,Math.min(b,x));
const pos=new T.Vector3();
const orientacao = n => (n%2?-1:1)*.31;
export function ajustar(camera,estado,aspecto) {
  const {x,z,angulo,inclinacao,zoom}=estado;
  const h=68/zoom,w=h*aspecto;
  Object.assign(camera,{top:h,bottom:-h,left:-w,right:w});
  const r=270*Math.cos(inclinacao);
  camera.position.set(x+r*Math.sin(angulo),270*Math.sin(inclinacao),z+r*Math.cos(angulo));
  camera.lookAt(x,0,z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export function montar(host,config) {
  const {n,modelo,semanas,previa,atleta}=config;
  const tela=host.parentElement;
  const botoes=[...tela.querySelectorAll('[data-ponto]')];
  const posicoes=botoes.map(b=>b.style.cssText);
  const sem=semanas[n], canvas=iniciar().domElement;
  const cena=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,1,700);
  const base={x:0,z:-n*PASSO,angulo:orientacao(n),inclinacao:.94,zoom:1};
  const vista={...base};
  const {geo,rota}=setor(sem,modelo);
  const fins=paradas(sem,rota);
  const locais=fins.map(f=>rota.posicao(f));
  const reduzir=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inicio=performance.now();
  const trilhas=[];
  function adicionar(dados,rota,s) {
    cena.add(objeto(dados));
    if(!s) return;
    const limites=paradas(s,rota);
    const feita=s.sessoes.map(a=>Number(!!a.feita));
    while(limites.length<4){limites.push(1);feita.push(feita.at(-1));}
    const linha=objeto(fitaLuminosa(rota),caminho,{
      cursor:-1,tempo:0,foco:s===sem?1:0,previa:previa?1:0,
      finais:new T.Vector4(...limites),concluidas:new T.Vector4(...feita),
    });
    linha.renderOrder=1;
    cena.add(linha);
    trilhas.push(linha.material.uniforms);
    // Brilho residual atrás de volumes altos, sem apagar a profundidade da rua.
    const sombra=linha.clone();
    sombra.material=linha.material.clone();
    sombra.material.uniforms=linha.material.uniforms;
    sombra.material.depthFunc=T.GreaterDepth;
    sombra.material.blending=T.AdditiveBlending;
    sombra.material.fragmentShader=caminho.replace('a*brilho','a*brilho*.26');
    sombra.renderOrder=2;
    cena.add(sombra);
  }
  adicionar(geo,rota,sem);
  for(const k of [n-1,n+1]) {
    const s=semanas[k];
    const bairro=setor(s||{n:k,fase:'Base'},modelo,true);
    adicionar(bairro.geo,bairro.rota,s);
  }
  const pessoa=objeto(corredor(0));
  pessoa.frustumCulled=false;
  pessoa.renderOrder=3;
  pessoa.material.depthTest=false;
  pessoa.material.transparent=true;
  pessoa.material.forceSinglePass=true;
  cena.add(pessoa);
  const botao=host.querySelector('[data-cam="play"]');
  const barra=host.querySelector('progress');
  const controle=new AbortController();
  let frame=0,ultimo=-100,voo=null,volta=null,aspecto=360/430;
  let alvo=previa?botoes.findIndex(b=>b.getAttribute('aria-pressed')==='true'):atleta;
  let de=alvo>=0?fins[alvo]:0, mudanca=0;
  const animar=()=>{if(!frame)frame=requestAnimationFrame(render);};
  function parar(){
    voo=null;
    volta=null;
    botao.setAttribute('aria-pressed','false');
    botao.setAttribute('aria-label','Percorrer a rota');
    barra.hidden=true;
    tela.classList.remove('percorrendo');
  }
  function recentrar(){
    parar();
    if(reduzir) Object.assign(vista,base);
    else volta={t:performance.now(),de:{...vista}};
    animar();
  }
  function atualizarPessoa(f,andando,t) {
    pessoa.visible=andando||alvo>=0;
    if(!pessoa.visible)return;
    const a=rota.posicao(f), b=rota.posicao(f+.004), c=rota.posicao(f-.004);
    pessoa.position.set(...a);
    pessoa.rotation.y=andando?Math.atan2(b[0]-c[0],b[2]-c[2]):vista.angulo+.94;
    pessoa.scale.setScalar(3.65/Math.sqrt(vista.zoom));
    const buf=pessoa.geometry.getAttribute('position').data;
    buf.array.set(corredor(andando?t*.012:0));
    buf.needsUpdate=true;
  }
  function render(t) {
    frame=0;
    if(t-ultimo<31){animar();return;}
    ultimo=t;
    let f=alvo>=0?fins[alvo]:0;
    let andando=false;
    if(voo){
      const dt=limitar((t-voo.t)/15500,0,1);
      const v=limitar(dt*1.16-.06,0,1);
      f=v;
      andando=true;
      const [x,,z]=rota.posicao(v);
      const u=reduzir?0:Math.min(1,dt*12,(1-dt)*11);
      vista.x=x*u;vista.z=mix(base.z,z,u);
      vista.zoom=1+u*1.45;
      vista.inclinacao=.94-u*.24;
      vista.angulo=base.angulo+.33*u*Math.sin(v*6);
      barra.value=v;
      if(dt>=1) {parar(); Object.assign(vista,base); andando=false; f=alvo>=0?fins[alvo]:0;}
    } else if(volta) {
      const v=1-(1-limitar((t-volta.t)/450,0,1))**3;
      for(const k in base) vista[k]=mix(volta.de[k],base[k],v);
      if(v>=1)volta=null;
    } else if(mudanca && t-mudanca<1100) {
      f=mix(de,f,(t-mudanca)/1100); andando=true;
    }
    ajustar(camera,vista,aspecto);
    atualizarPessoa(f,andando,t);
    const intro=previa && !reduzir && t-inicio<1700;
    trilhas[0].cursor.value=andando?f:intro?(t-inicio)/1700:-1;
    trilhas[0].previa.value=previa&&!intro ? 1:0;
    trilhas[0].tempo.value=reduzir?0:(t-inicio)/1000;
    botoes.forEach((b,i)=>{
      const v=pos.set(...locais[i]).project(camera);
      const x=50+50*v.x, y=50-50*v.y;
      b.style.left=x+'%'; b.style.top=y+'%';
      b.classList.toggle('fora',x<2||x>98||y<5||y>98);
      b.classList.toggle('invertido',x>52);
      b.classList.toggle('com-atleta',!andando&&alvo===i);
    });
    if(motor.getContext().isContextLost()) return;
    motor.render(cena,camera);
    tela.classList.add('cidade-ativa');
    if(intro||andando||voo||volta)animar();
  }
  function tamanho(){
    if(!host.clientWidth || !host.clientHeight)return;
    aspecto=host.clientWidth/host.clientHeight;
    motor.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    motor.setSize(host.clientWidth,host.clientHeight,false);
    animar();
  }
  function mover(dx,dz,giro,fator,inclinar=0) {
    parar();
    const k=136/(host.clientHeight*vista.zoom);
    const a=vista.angulo;
    vista.angulo+=giro;
    vista.zoom=limitar(vista.zoom*fator,.92,3.6);
    vista.inclinacao=limitar(vista.inclinacao+inclinar,.64,1.48);
    vista.zoom=Math.max(vista.zoom,Math.hypot(68*aspecto,68/Math.sin(vista.inclinacao))/125);
    const maxX=134-Math.hypot(68*aspecto,68/Math.sin(vista.inclinacao))/vista.zoom;
    const limite=limitar(maxX,0,36);
    vista.x=limitar(vista.x-k*(Math.cos(a)*dx+Math.sin(a)*dz/Math.sin(vista.inclinacao)),-limite,limite);
    vista.z=base.z+limitar(vista.z-base.z-k*(-Math.sin(a)*dx+Math.cos(a)*dz/Math.sin(vista.inclinacao)),-54,54);
    animar();
  }
  host.prepend(canvas);
  host.addEventListener('click',ev=>{
    const acao=ev.target.closest('[data-cam]')?.dataset.cam;
    if(acao==='play') {
      if(voo) return recentrar();
      volta=null; voo={t:performance.now()}; mudanca=0;
      botao.setAttribute('aria-pressed','true');
      botao.setAttribute('aria-label','Parar percurso');
      tela.classList.add('percorrendo');
      barra.hidden=false;
      animar();
    } else if(acao==='centralizar') recentrar();
    else if(acao==='mais'||acao==='menos') mover(0,0,0,acao==='mais'?1.3:1/1.3);
    else if(acao==='girar') mover(0,0,Math.PI/6,1);
  },{signal:controle.signal});
  tela.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-ponto]');
    if(!b) return;
    parar();
    if(previa){
      de=fins[alvo]??0;
      alvo=+b.dataset.ponto;
      mudanca=reduzir||de===fins[alvo]?0:performance.now();
    }
    animar();
  },{signal:controle.signal});
  gestos(canvas,mover,recentrar,controle.signal);
  const resize=new ResizeObserver(tamanho);
  resize.observe(host);
  canvas.addEventListener('webglcontextlost',()=>tela.classList.remove('cidade-ativa'),{signal:controle.signal});
  canvas.addEventListener('webglcontextrestored',animar,{signal:controle.signal});
  tamanho();
  return ()=>{
    controle.abort(); resize.disconnect(); cancelAnimationFrame(frame);
    parar(); tela.classList.remove('cidade-ativa');
    botoes.forEach((b,i)=>{b.style.cssText=posicoes[i];b.classList.remove('fora','com-atleta','invertido');});
    for(const obj of cena.children){obj.geometry.dispose();obj.material.dispose();}
    cena.clear();
    if(canvas.parentElement===host)canvas.remove();
  };
}
