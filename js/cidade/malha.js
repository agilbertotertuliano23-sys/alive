// Coordenadas em metros cenográficos. Cada setor se conecta ao seguinte nas duas divisas.
export const PASSO = 120;
export const mix = (a,b,t) => a + (b-a)*t;
export function sorteio(seed) {
  return () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296);
}
export function cor(rgb, k = 1) {
  return [rgb >> 16, rgb >> 8 & 255, rgb & 255].map(c => c*k/255);
}
export const escala = (c,k) => c.map(x => x*k);
const zero = [0,0,0];

// Um único lote por setor. A cor nos vértices inclui oclusão junto ao piso.
export class Malha {
  constructor() { this.dados = []; }
  v(p,c,uv = zero) { this.dados.push(...p,...c,...uv); }
  quad(a,b,c,d,tinta,topo=tinta) {
    this.v(a,tinta); this.v(b,tinta); this.v(c,topo);
    this.v(c,topo); this.v(d,topo); this.v(a,tinta);
  }
  piso(x,z,w,d,y,c) {
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2;
    this.quad([a,y,l],[b,y,l],[b,y,r],[a,y,r],c);
  }
  bloco(x,z,w,d,h,c,y=0,janelas=false) {
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2;
    const base = [[a,y,l],[b,y,l],[b,y,r],[a,y,r]];
    const topo = base.map(([x,,z]) => [x,y+h,z]);
    for (let i=0; i<4; i++) {
      const j=(i+1)%4;
      const t=escala(c,[.84,.91,.61,.45][i]), f=escala(t,h>1 ? .52 : .86);
      if (!janelas) this.quad(base[i],base[j],topo[j],topo[i],f,t);
      else {
        const eixo=i%2 ? 2:0;
        for (const p of [base[i],base[j],topo[j],topo[j],topo[i],base[i]])
          this.v(p,p[1]===y ? f:t,[1,p[eixo],p[1]]);
      }
    }
    this.quad(...topo,c);
  }
  // Fita com tangentes centradas, alinhada ao leito da rua inclusive nas curvas.
  fita(pontos,largura,tinta,altura=0,atributos=null) {
    let anterior;
    pontos.forEach((p,i) => {
      const a=pontos[Math.max(0,i-1)],b=pontos[Math.min(i+1,pontos.length-1)];
      const dx=b[0]-a[0],dz=b[2]-a[2],k=largura*.5/(Math.hypot(dx,dz)||1);
      const bordas=[-1,1].map(lado=>[[p[0]+lado*dz*k,p[1]+altura,p[2]-lado*dx*k],tinta,atributos?.(i,lado) || zero]);
      if (anterior) for (const v of [anterior[0],anterior[1],bordas[1],anterior[0],bordas[1],bordas[0]]) this.v(...v);
      anterior=bordas;
    });
  }
  // Anéis sucessivos para copas, relevo, postes e partes do corredor.
  anel(a,b,ra,rb,c,n=7) {
    const eixo=b.map((v,i)=>v-a[i]);
    const unit = v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
    const cruz=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const u=unit(cruz(eixo,Math.abs(eixo[0])>Math.abs(eixo[1])?[0,1,0]:[1,0,0]));
    const v=unit(cruz(u,eixo));
    let antes;
    for(let i=0;i<=n;i++){
      const ang=2*Math.PI*i/n, dir=u.map((x,j)=>x*Math.cos(ang)+v[j]*Math.sin(ang));
      const par=[a.map((x,j)=>x+ra*dir[j]),b.map((x,j)=>x+rb*dir[j])];
      if(antes) {
        const t=escala(c,.76+.23*dir[0]-.09*dir[2]);
        this.quad(antes[0],par[0],par[1],antes[1],escala(t,.62),t);
      }
      antes=par;
    }
  }
  finalizar() { return new Float32Array(this.dados); }
}

export function arredondar(vertices, raio=4) {
  const pts=[vertices[0]];
  for(let i=1; i<vertices.length-1;i++) {
    const b=vertices[i];
    const limite=p=>{
      const k=Math.min(.47,raio/Math.hypot(p[0]-b[0],p[2]-b[2]));
      return b.map((x,j)=>mix(x,p[j],k));
    };
    const a=limite(vertices[i-1]), c=limite(vertices[i+1]);
    for(let s=0;s<=9;s++){
      const f=s/9;
      pts.push(b.map((x,j)=>mix(mix(a[j],x,f),mix(x,c[j],f),f)));
    }
  }
  return [...pts, vertices.at(-1)];
}

export function medir(pontos) {
  let total=0;
  const dist=pontos.map(([x,y,z],i)=>{
    if(i) {
      const p=pontos[i-1];
      total+=Math.hypot(x-p[0],y-p[1],z-p[2]);
    }
    return total;
  });
  function posicao(f) {
    const d=total*Math.max(0,Math.min(f,1));
    let i=1;
    while (i<dist.length-1 && dist[i]<d) i++;
    const t=(d-dist[i-1])/(dist[i]-dist[i-1]||1);
    return pontos[i].map((x,j)=>mix(pontos[i-1][j],x,t));
  }
  return { pontos,dist,total,posicao };
}
