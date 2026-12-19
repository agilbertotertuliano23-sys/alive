// A grade permite rolagem vertical, troca de mês na horizontal e toque longo.
export function gestosCalendario(raiz, abrirNota) {
  let gesto, espera, bloquearAte = 0;
  function cancelar() {
    clearTimeout(espera);
    if (gesto?.puxador) gesto.modal.style.removeProperty('translate');
    gesto = null;
  }
  raiz.addEventListener('pointerdown', ev => {
    cancelar();
    bloquearAte = 0;
    if (!ev.isPrimary || ev.button !== 0) return;
    const puxador = ev.target.closest('.cal-puxador');
    if (!puxador && !ev.target.closest('.cal-grade')) return;
    const modal = ev.target.closest('.cal-folha');
    const dia = ev.target.closest('[data-cal="dia"]');
    gesto = { id:ev.pointerId, x:ev.clientX, y:ev.clientY, modal, puxador };
    if (puxador) puxador.setPointerCapture(ev.pointerId);
    if (!dia) return;
    espera = setTimeout(()=>{
      if (!dia.isConnected || raiz.hidden || !modal.open) return;
      cancelar();
      dia.click();
      abrirNota();
      bloquearAte = performance.now()+700;
    }, 520);
  });
  raiz.addEventListener('pointermove', ev=>{
    if (ev.pointerId !== gesto?.id) return;
    const dx = ev.clientX-gesto.x, dy = ev.clientY-gesto.y;
    if (Math.hypot(dx,dy)>9) clearTimeout(espera);
    if (gesto.puxador) gesto.modal.style.translate = '0 '+Math.max(0,dy)+'px';
  });
  raiz.addEventListener('pointerup', ev=>{
    if (ev.pointerId !== gesto?.id) return;
    const {x,y,puxador,modal} = gesto;
    const dx=ev.clientX-x, dy=ev.clientY-y;
    cancelar();
    if (puxador) {
      if (dy>75) modal.close();
    } else if (Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.6) {
      modal.querySelector(dx<0 ? '[data-cal="proximo"]' : '[data-cal="anterior"]').click();
      bloquearAte = performance.now()+400;
    }
  });
  raiz.addEventListener('pointercancel',cancelar);
  raiz.addEventListener('click',ev=>{
    if (ev.detail && performance.now()<bloquearAte && ev.target.closest('.cal-folha')) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  },true);
}
