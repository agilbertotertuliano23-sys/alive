// Espaço de desenho dos três instrumentos, em unidades de 360 × 480.
const volta = Math.PI*2;
const { cos, sin } = Math;
const az = '#3faeff', vm = '#ff1639';
const limitar = v => Math.max(0,Math.min(1,v));

function ponto(c,x,y,r,cor,alfa=1) {
  c.globalAlpha=alfa;
  c.fillStyle=cor;
  c.beginPath();
  c.arc(x,y,r,0,volta);
  c.fill();
}
function luz(c,x,y,r,cor,forca) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,cor);
  g.addColorStop(1,cor+'00');
  c.globalAlpha=forca;
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}

// Cada alvo é uma sessão. A posição horizontal é a duração e a altura é a distância.
export function amostras(serie) {
  const itens=serie.flatMap((d,i)=>d.itens.map(h=>({i,dist:h.resumo.dist,mov:h.resumo.movimento})).reverse());
  const km=Math.max(1,...itens.map(p=>p.dist)), tempo=Math.max(1,...itens.map(p=>p.mov));
  return itens.map(p=>({...p,x:44+272*p.mov/tempo,y:365-248*p.dist/km,v:p.dist/km,t:p.mov/tempo}));
}

function rastrear(c,pontos,i,t) {
  c.fillStyle='#ffffff';
  c.globalAlpha=.033;
  for(let y=66;y<390;y+=12) c.fillRect(0,y,360,.55);
  const alvos=[];
  for (const p of pontos) {
    if (p.i===i) alvos.push(p);
    else ponto(c,p.x,p.y,1.45,'#a7b6ca',.24);
  }
  const foco=Math.floor(t*1.55)%Math.max(1,alvos.length);
  alvos.forEach(({x,y},n)=>{
    if ((n-foco+alvos.length)%alvos.length >= 3) {
      ponto(c,x,y,2,vm,.44);
      return;
    }
    const ativo=n===foco, k=.5+.5*cos(t*8-n*3);
    luz(c,x,y,23,vm,.12+.15*k);
    luz(c,x,y,11,vm,.42+.25*k);
    if(ativo) luz(c,x,y,7,az,.76);
    c.globalAlpha=ativo?.9:.63;
    c.fillStyle=ativo?az:vm;
    c.fillRect(x-8,y-.7,16,1.4);
    c.fillRect(x-.7,y-8,1.4,16);
    ponto(c,x,y,1.7,'#fff');
    const r=15+3*k;
    c.strokeStyle=ativo?az:vm;
    c.lineWidth=.85;
    c.globalAlpha=ativo?.74:.28;
    for(const lado of [-1,1]) for(const topo of [-1,1]) {
      c.beginPath();
      c.moveTo(x+lado*(r-6),y+topo*r);
      c.lineTo(x+lado*r,y+topo*r);
      c.lineTo(x+lado*r,y+topo*(r-6));
      c.stroke();
    }
    c.globalAlpha=.45;
    c.fillRect(x-r,y+r+4,r*2,1);
  });
}

// Interpolação suave entre sessões consecutivas. O cursor percorre o histórico em ciclo.
export function espectro(pontos,cursor) {
  if(!pontos.length) return [];
  const n=pontos.length;
  const pegar=j=>pontos[((j%n)+n)%n];
  return Array.from({length:31},(_,col)=>{
    const pos=cursor+(col-15)*Math.min(1/5.5, n/31);
    const j=Math.floor(pos), f=pos-j;
    const a=pegar(j-1), b=pegar(j), d=pegar(j+1), e=pegar(j+2);
    function valor(k) {
      const u=b[k], v=d[k], m=(v-a[k])/2, l=(e[k]-u)/2;
      return limitar(u + f*(m + f*(3*(v-u)-2*m-l + f*(2*(u-v)+m+l))));
    }
    return {i:pegar(Math.round(pos)).i, v:valor('v'), t:valor('t')};
  });
}
function equalizador(c,colunas) {
  colunas.forEach(({v,t},j)=>{
    const x=30+j*10;
    const h=Math.round(v*25);
    for(let k=0;k<h;k++){
      c.fillStyle=k<10?'#858584':k<19?'#258dd6':'#ee1536';
      c.globalAlpha=.84;
      c.fillRect(x-3,352-k*7.5,6,4);
      c.globalAlpha=.38;
      c.fillRect(x-2.5,351-k*7.5,5,1);
    }
    c.globalAlpha=.91;
    c.fillStyle='#efefea';
    c.fillRect(x-3,349-t*215,6,2.2);
  });
}

// Dois planos inclinados em 3D. A profundidade regula o tamanho e o brilho das partículas.
export function projetar(a,r,inclinacao,giro) {
  const x=r*cos(a), y=r*sin(a)*cos(inclinacao), z=r*sin(a)*sin(inclinacao);
  const escala=700/(700-z);
  return { x:180+escala*(x*cos(giro)-y*sin(giro)), y:234+escala*(x*sin(giro)+y*cos(giro)), z };
}
function orbitas(c,d,t) {
  const particulas=[];
  function anel(r,cor,sentido,fracao,angulo) {
    const giro=sentido*t*.79+angulo, incl=1.08+.65*sin(t*1.15+angulo);
    const avancar=sentido*t*(1.3+fracao*.85);
    for(let j=0;j<116;j++){
      const p=projetar(avancar-sentido*j*volta/116,r,incl,giro);
      const aceso=j<Math.round(fracao*85);
      const branco=aceso && (j%13===0 || j===1);
      particulas.push({...p,cor:branco?'#ffffff':cor,aceso,branco,j});
    }
  }
  anel(97,az,1,d.tempo,.58);
  anel(62,vm,-1,d.volume,-.23);
  particulas.sort((a,b)=>a.z-b.z);
  for(const {x,y,z,cor,aceso,branco,j} of particulas) {
    const luzZ=.8+z*.002;
    if (aceso && j%3===0) luz(c,x,y,8,cor,.13);
    ponto(c,x,y,aceso?(branco?2.45:1.9)*luzZ:1,aceso?cor:'#919298',aceso?luzZ:.15);
  }
  luz(c,180,234,13,d.volume>d.tempo?vm:az,.28);
  ponto(c,180,234,2.3,'#ffffff');
}

export function quadro(ctx,pontos,serie,i,t,cursor) {
  const colunas=ctx[1] ? espectro(pontos,cursor) : [];
  ctx.forEach((c,n)=>{
    if (!c) return;
    c.clearRect(0,0,360,480);
    if(n===0) rastrear(c,pontos,i,t);
    if(n===1) equalizador(c,colunas);
    if(n===2) orbitas(c,serie[i],t);
  });
  return colunas;
}
