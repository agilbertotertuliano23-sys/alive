// Teclado (setas/WASD, Shift corre, 1-5 troca o passo) e direcional na tela (mouse/toque).
const MAPA = {ArrowUp: 'cima', KeyW: 'cima', ArrowDown: 'baixo', KeyS: 'baixo', ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir', ShiftLeft: 'correr', ShiftRight: 'correr'}

export function ligarEntrada({passos, escolherPasso}) {
  const teclas = new Set()                 // 'cima','baixo','esq','dir','correr'
  addEventListener('keydown', e => {
    if (e.target.closest?.('input[type=text],textarea')) return
    const t = MAPA[e.code]
    if (t) { teclas.add(t); if (e.code.startsWith('Arrow')) e.preventDefault(); return }
    const n = +e.key
    if (n >= 1 && n <= passos.length) escolherPasso(passos[n - 1].id)
  }, true)
  addEventListener('keyup', e => { const t = MAPA[e.code]; if (t) teclas.delete(t) })
  addEventListener('blur', () => teclas.clear())
  document.querySelectorAll('button[data-seta]').forEach(b => {
    const t = b.dataset.seta
    const liga = e => { e.preventDefault(); teclas.add(t); b.setPointerCapture?.(e.pointerId); b.classList.add('on') }
    const desliga = () => { teclas.delete(t); b.classList.remove('on') }
    b.addEventListener('pointerdown', liga)
    b.addEventListener('pointerup', desliga)
    b.addEventListener('pointercancel', desliga)
    b.addEventListener('lostpointercapture', desliga)
  })
  return teclas
}
