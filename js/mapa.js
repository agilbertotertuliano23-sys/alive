// Percurso real sobre os quadros do OpenStreetMap, inclusive quando o sinal é interrompido.
import { LADO, ZOOM_MAX, enquadrar, pixel } from './rota.js';

const SVG = 'http://www.w3.org/2000/svg';

export function desenharMapa(el, rota, { seguir = false, completo = rota } = {}) {
  if(!el?.clientWidth || !el.clientHeight || !rota?.length) return;
  const m=el._mapa || (el._mapa=criar(el));
  const w=m.plano.clientWidth,h=m.plano.clientHeight;
  const ultimo=rota.at(-1).at(-1);
  const aoVivo=seguir && rota===completo;
  if(!aoVivo && (m.rota!==completo || m.w!==w || m.h!==h)){
    m.quadro=enquadrar(completo,el.clientWidth,el.clientHeight,{margem:40});
    Object.assign(m,{rota:completo,w,h});
  }
  const q=aoVivo ? {z:ZOOM_MAX} : m.quadro;
  if(!q || !ultimo) return;
  const z=seguir ? (completo===rota ? ZOOM_MAX : Math.min(q.z+2,ZOOM_MAX)) : q.z;
  const [x,y]=seguir ? pixel(ultimo,z) : [q.x0+el.clientWidth/2,q.y0+el.clientHeight/2];
  const x0=Math.round(x-w/2),y0=Math.round(y-h/2);
  const n=2**z;
  const vivos=new Set();
  for(let tx=Math.floor(x0/LADO);tx*LADO<x0+w;tx++){
    for(let ty=Math.floor(y0/LADO);ty*LADO<y0+h;ty++){
      if(ty<0 || ty>=n)continue;
      const chave=`${z}/${((tx%n)+n)%n}/${ty}`;
      vivos.add(chave);
      let img=m.quadros.get(chave);
      if(!img){
        img=new Image();
        img.alt='';
        img.referrerPolicy='strict-origin-when-cross-origin';
        img.onerror=()=>img.remove();
        img.src=`https://tile.openstreetmap.org/${chave}.png`;
        m.quadros.set(chave,img);
        m.fundo.append(img);
      }
      img.style.transform=`translate(${tx*LADO-x0}px, ${ty*LADO-y0}px)`;
    }
  }
  for(const [chave,img] of m.quadros) if(!vivos.has(chave)){ img.remove(); m.quadros.delete(chave); }
  const tela=p=>{ const [x,y]=pixel(p,z);return `${(x-x0).toFixed(1)},${(y-y0).toFixed(1)}`; };
  const caminho=trechos=>trechos.filter(t=>t.length).map(t=>`M${t.map(tela).join('L')}`).join(' ');
  m.base.setAttribute('d',rota===completo?'':caminho(completo));
  m.linha.setAttribute('d',caminho(rota));
  marcar(m.inicio,tela(rota[0][0]));
  marcar(m.fim,tela(ultimo));
  marcar(m.halo,tela(ultimo));
}

function marcar(c,xy){
  const [x,y]=xy.split(',');
  c.setAttribute('cx',x); c.setAttribute('cy',y);
}

function criar(el) {
  const plano=document.createElement('div');
  plano.className='mapa-plano';
  const fundo=document.createElement('div');
  fundo.className='mapa-fundo';
  const svg=document.createElementNS(SVG,'svg');
  function elemento(tag,classe,r) {
    const obj=document.createElementNS(SVG,tag);
    obj.setAttribute('class',classe);
    if(r)obj.setAttribute('r',r);
    svg.append(obj);
    return obj;
  }
  const base=elemento('path','mapa-restante');
  const linha=elemento('path','mapa-linha');
  const inicio=elemento('circle','mapa-inicio',6);
  const halo=elemento('circle','mapa-halo',13);
  const fim=elemento('circle','mapa-fim',6);
  const credito=document.createElement('a');
  credito.className='mapa-credito';
  credito.href='https://www.openstreetmap.org/copyright';
  credito.target='_blank'; credito.rel='noopener';
  credito.textContent='© OpenStreetMap';
  plano.append(fundo,svg);
  el.replaceChildren(plano,credito);
  return {plano,fundo,base,linha,inicio,fim,halo,quadros:new Map()};
}
