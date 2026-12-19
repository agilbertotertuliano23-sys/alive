// Arraste para explorar, dois dedos para girar e aproximar. As bordas continuam rolando a página.
export function gestos(canvas,mover,centralizar,signal) {
  const dedos=new Map();
  let inicio=0, toque=0;
  function par() {
    const [[x,y],[u,v]]=[...dedos.values()];
    return {x:(x+u)/2,y:(y+v)/2,dist:Math.hypot(u-x,v-y),ang:Math.atan2(y-v,x-u)};
  }
  canvas.addEventListener('pointerdown',ev=>{
    if(dedos.size>=2) return;
    canvas.setPointerCapture(ev.pointerId);
    dedos.set(ev.pointerId,[ev.clientX,ev.clientY]);
    inicio=dedos.size===1?performance.now():0;
  },{signal});
  canvas.addEventListener('pointermove',ev=>{
    if(!dedos.has(ev.pointerId))return;
    const p=dedos.size===2?par():null;
    const [x,y]=dedos.get(ev.pointerId);
    const dx=ev.clientX-x,dy=ev.clientY-y;
    if(Math.abs(dx)+Math.abs(dy)>2)inicio=0;
    dedos.set(ev.pointerId,[ev.clientX,ev.clientY]);
    if(p) {
      const q=par();
      mover(q.x-p.x,q.y-p.y,q.ang-p.ang,q.dist/Math.max(1,p.dist));
    } else if(ev.shiftKey||ev.buttons===2) mover(0,0,dx*.009,1,dy*.006);
    else mover(dx,dy,0,1);
  },{signal});
  canvas.addEventListener('pointerup',ev=>{
    const agora=performance.now();
    if(inicio && agora-inicio<250){
      if(agora-toque<320)centralizar();
      toque=agora;
    }
    dedos.delete(ev.pointerId);
  },{signal});
  for(const tipo of ['pointercancel','lostpointercapture'])canvas.addEventListener(tipo,ev=>dedos.delete(ev.pointerId),{signal});
  canvas.addEventListener('contextmenu',ev=>ev.preventDefault(),{signal});
  canvas.addEventListener('wheel',ev=>{
    if(ev.ctrlKey||ev.shiftKey) {
      ev.preventDefault();
      mover(0,0,0,Math.exp(-ev.deltaY*.004));
    }
  },{signal,passive:false});
}
