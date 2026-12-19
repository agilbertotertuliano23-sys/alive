import { cor, Malha, mix, arredondar, medir, sorteio, PASSO } from './malha.js';

const predios = [0x313949,0x384358,0x404859,0x293544,0x343e50,0x2a3343];
const asfalto=cor(0x34424e), calcada=cor(0x252e3c), solo=cor(0x151b26);
const verde=cor(0x203335), agua=cor(0x0c1824), grafite=cor(0x1d2430);
const reta = (x,z,X,Z) => [[x,0,z],[X,0,Z]];

function torre(m,r,x,z,w,d,h,simples) {
  const c=cor(predios[Math.floor(r()*predios.length)],.84+r()*.21);
  // O volume lança sombra para o lado oposto à fachada mais clara.
  const sombra=Math.min(5,h*.38);
  m.quad([x-w/2,.105,z-d/2],[x-w/2-sombra,.105,z-d/2+sombra*.5],
    [x-w/2-sombra,.105,z+d/2+sombra*.5],[x+w/2,.105,z+d/2],cor(0x111621));
  m.piso(x,z,w+.54,d+.54,.11,cor(0x121925));
  m.bloco(x,z,w,d,h,c,.12,!simples && h>3.2);
  if(simples || h<3.5) return;
  m.piso(x,z,w-.38,d-.38,h+.14,cor(0x171f2b));
  m.piso(x,z,w-.58,d-.58,h+.16,cor(0x303a49));
  if(h>8 || r()<.35) m.bloco(x+w*.1,z-d*.14,w*.53,d*.43,.72,c,h+.16);
  if(h>13) {
    m.bloco(x,z,.12,.12,2,c,h+.8);
    m.bloco(x,z,.16,.16,.15,cor(0xff8575),h+2.8);
  }
}

function arvore(m,r,x,z,h,frio=false) {
  const c=cor(frio?0x426472:0x335555,.68+r()*.5);
  m.piso(x-.3,z+.24,h*.56,h*.47,.12,cor(0x101e22));
  m.anel([x,.15,z],[x,h,z],h*.31,0,c,5);
  if(frio) m.anel([x,h*.57,z],[x,h+.08,z],h*.15,0,cor(0xbcd4db),5);
}

function parque(m,r,x,z,w,d,frio,simples) {
  m.piso(x,z,w,d,.09,frio ? cor(0x293644) : verde);
  const estilo=Math.floor(r()*4);
  if(estilo===0) {
    const loop=Array.from({length:41},(_,i)=>{
      const t=Math.PI*i/20;
      return [x+Math.cos(t)*w*.37,.14,z+Math.sin(t)*d*.37];
    });
    m.fita(loop,.28,cor(0x54675f));
    m.fita(reta(x-w/2,z,x+w/2,z),.24,cor(0x435553),.15);
    m.fita(reta(x,z-d/2,x,z+d/2),.24,cor(0x435553),.15);
  } else {
    const via=[[-.5,-.2],[-.12,-.17],[.1,.18],[.5,.28]].map(([a,b])=>[x+w*a,.16,z+d*b]);
    m.fita(arredondar(via,2.6),.32,cor(0x52665d));
    if(estilo===2) m.fita(reta(x-w*.12,z-d*.17,x-w*.04,z-d*.5),.37,cor(0x5a6a66),.16);
  }
  const n=simples?4:Math.floor(w*d*(estilo===0 ? .09 : .21));
  for(let i=0;i<n;i++){
    const a=r()-.5,b=r()-.5;
    if(estilo===0 ? Math.abs(a)<.045||Math.abs(b)<.045||Math.abs(Math.hypot(a,b)-.38)<.055 :
        Math.abs(b-.19*Math.sin(a*5))<.095) continue;
    arvore(m,r,x+a*(w-1),z+b*(d-1),1.5+r()*3.2,frio);
  }
}

function serra(m,r,inicio,fim,espelho) {
  const N=25, M=48;
  let last;
  const nivel=(a,b)=>Math.max(0,Math.sin(Math.PI*a)**.7*
    (12+5*Math.sin(b*14+2*a)+5*Math.sin(b*23-6*a)+2*Math.cos(b*31+14*a)+r()*2.9));
  for(let j=0;j<=M;j++) {
    const row=[];
    for(let i=0;i<=N;i++){
      const a=i/N,b=j/M;
      const x=mix(inicio,fim,a)+(i===0||i===N?0:r()*1.4);
      const z=120*b-60+(j===0||j===M?0:r());
      const y=nivel(a,b)*Math.min(1,9*b,9*(1-b));
      row.push([x*espelho,y+.17,z]);
      if(i&&j){
        const c=cor(y>16 ? 0xd0e4ed: y>11 ? 0x668299:y>3 ? 0x425265:0x253b3f,.6+r()*.47);
        m.quad(last[i-1],last[i],row[i],row[i-1],c);
      }
    }
    last=row;
  }
}

function quadra(m,r,x,z,w,d,fase,simples) {
  const frio=fase==='Pico';
  if((fase==='Base' && ((x>11 && z>14 && z<40) || (x< -12 && z < -15) || r()<.09))
      || (frio && r()<.55) || r()<.065) return parque(m,r,x,z,w,d,frio,simples);
  m.piso(x,z,w,d,.08,solo);
  const nx=Math.max(1,Math.round(w/(simples?9:5.8))),nz=Math.max(1,Math.round(d/(simples?9:6.4)));
  const centro=fase==='Construção' || (x< -12 && z>0) || (x>10 && z<0);
  const lateral = Math.abs(x)>35;
  const altura=centro ? 7+r()*10 : 2+r()*4;
  for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){
    const a=x-w*.5+w*(i+.5)/nx,b=z-d*.5+d*(j+.5)/nz;
    if(!simples && r()<.105) {arvore(m,r,a,b,2.5+r()*2,frio);continue;}
    let h=1.3+altura*Math.pow(r(),2.1);
    if(!lateral && (j===0 || i===0 || i===nx-1)) h=Math.min(h,3.8);
    if(j===0 && Math.abs(b+42)<6) h*=.58;
    torre(m,r,a,b,w/nx*(.62+.29*r()),d/nz*(.61+.29*r()),h,simples);
  }
}

function pista(m) {
  const oval = raio => Array.from({length:81},(_,i)=>{
    const t=i*Math.PI/40;
    return [-26+Math.cos(t)*raio,0,-31+Math.sin(t)*(raio+6)];
  });
  m.piso(-26,-31,51,52,.1,cor(0x17252c));
  m.fita(oval(16),7,cor(0x753a43),.22);
  for(let i=0;i<7;i++) m.fita(oval(13+i),.115,cor(0xc48c82),.25);
  m.piso(-26,-31,17,25,.21,cor(0x284a41));
  m.fita(reta(-34.5,-31,-17.5,-31),.14,cor(0x92ac99),.24);
  const centro=Array.from({length:33},(_,i)=>[-26+Math.sin(i*Math.PI/16)*3,0,-31+Math.cos(i*Math.PI/16)*3]);
  m.fita(centro,.14,cor(0x91a79a),.25);
  for(const l of [-1,1]) {
    m.fita([[-31,0,-31+l*12.5],[-31,0,-31+l*8],[-21,0,-31+l*8],[-21,0,-31+l*12.5]],.14,cor(0x91a79a),.25);
    m.bloco(-26,-31+l*12.5,4,.4,.56,cor(0xcfdce4),.25);
  }
  for(let j=0;j<4;j++) {
    const anel=oval(20+j*1.2);
    m.fita(anel.slice(2,40),1.35,cor(0x475064,.8+j*.12),.6+j*.64);
    m.fita(anel.slice(41,79),1.35,cor(0x475064,.8+j*.12),.6+j*.64);
  }
  for(const x of [-46,-6]) for(const z of [-52,-10]) {
    m.bloco(x,z,.34,.34,9,calcada);
    m.bloco(x,z,3,.5,.9,cor(0xe6f4ff),9);
  }
  for(let i=0;i<8;i++) for(let j=0;j<2;j++)
    m.piso(-44+i*.5,-26+j*.5,.5,.5,.49,cor((i+j)%2?0xffffff:0x131722));
}

function canal(m,r) {
  m.piso(0,4.5,272,15,.09,agua);
  for(const z of [-3,12]) m.piso(0,z,272,.74,.12,cor(0x5e6d77));
  for(let i=0;i<138;i++) m.piso((r()-.5)*180,4.5+(r()-.5)*13,1+r()*5,.07,.13,cor(0x253847));
  for(const x of [-55,-30,30,57]) {
    m.piso(x,4.5,3.5,15,.19,grafite);
    m.piso(x,4.5,2.4,15,.21,asfalto);
  }
  for(const lado of [-1,1]) {
    for(const z of [10,-1]) {
      const x=-10+(14-z)*17/19+lado*3.2;
      m.bloco(x,z,.5,.5,7,cor(0x8296a4));
      for(let j=-3;j<=3;j++) m.anel([x,7,z],[x+j*1.15,.48,z-j*1.28],.052,.052,cor(0xb4c5c9),4);
    }
  }
}

function caminho(fase,n,modelo) {
  const final=fase==='Polimento';
  const inicial=[[30,60],[30,40],[-10,40],[-10,14],[7,-5]];
  const central=[[7,-23],[30,-23],[30,-42],[-30,-42],[-30,-60]];
  const opcoes=[
    inicial,
    [[30,60],[30,40],[7,40],[7,14],[-10,14],[7,-5]],
    [[30,60],[30,14],[-10,14],[7,-5]],
    [[30,60],[30,40],[-30,40],[-30,14],[-10,14],[7,-5]],
  ];
  const pontos=[...opcoes[(modelo+n+4)%4],...central].map(([x,z])=>[x,0,z]);
  if(!final) return arredondar(pontos,4);
  const entrada=arredondar([[30,60],[30,40],[-10,40],[-10,14],[7,0],[7,-31],[-10,-31]].map(([x,z])=>[x,0,z]),5);
  for(let i=1;i<=40;i++){
    const t=i*Math.PI/40;
    entrada.push([-26+16*Math.cos(t),0,-31-22*Math.sin(t)]);
  }
  entrada.push([-42,0,-25.75]);
  return entrada;
}

export function setor(sem,modelo=0,simples=false) {
  const {fase,n}=sem, final=fase==='Polimento', urbano=fase==='Construção';
  const m=new Malha(), r=sorteio(53191+modelo*787+n*123);
  const xs=[-134,-106,-80,-55,-30,-10,7,30,56,82,110,134];
  const zs=[-60,-42,-23,-5,14,40,60];
  m.piso(0,0,268,120,-.1,solo);
  for(const z of zs) m.piso(0,z,268,1.35,0,asfalto);
  for(const x of xs) m.piso(x,0,1.45,120,.01,asfalto);
  for(let i=1;i<xs.length;i++) for(let j=1;j<zs.length;j++){
    const x=(xs[i]+xs[i-1])/2,z=(zs[j]+zs[j-1])/2;
    if(fase==='Pico' && Math.abs(x)>31 && Math.abs(x)<83) continue;
    if(final && x> -55 && x<7 && z<0) continue;
    if(x> -10 && x<7 && z> -5 && z<14) continue;
    if(urbano && z> -5 && z<14) continue;
    const w=xs[i]-xs[i-1]-2.3,d=zs[j]-zs[j-1]-2.3;
    if(fase==='Base' && x< -30 && z> -23) {
      m.piso(x,z,w+2.3,d+2.3,.05,agua);
      for(let k=0;k<10;k++)m.piso(x+(r()-.5)*w,z+(r()-.5)*d,2+r()*3,.07,.1,cor(0x253847));
      if(x> -55) for(let k=0;k<3;k++) {
        const p=z-5+k*4;
        m.piso(-35,p,8,1,.14,calcada);
        for(let j=0;j<3;j++) if(r()<.7) m.bloco(-33-j*2,p+1.2,1.5,.7,.44,cor(0x657783),.12);
      }
    } else quadra(m,r,x,z,w,d,fase,simples||Math.abs(x)>72);
  }
  if (fase==='Pico') {
    serra(m,r,32,87,1);
    serra(m,r,32,87,-1);
  }
  if(urbano) canal(m,r);
  if(final) pista(m);
  const pontos=caminho(fase,n,modelo);
  const rua=final?pontos.slice(0,-41):pontos;
  m.fita(rua,4.1,cor(0x788587),.32);
  m.fita(rua,3.62,cor(0x26303d),.35);
  m.fita(rua,2.96,cor(0x4d5d68),.38);
  const sinal=n%2?-1:1;
  const geo=m.finalizar();
  for(let i=0;i<geo.length;i+=9){ geo[i]*=sinal; geo[i+2]-=n*PASSO; }
  const rota=medir(pontos.map(([x,,z])=>[x*sinal,.55,z-n*PASSO]));
  return {geo,rota};
}
