// Janela de controles que se arrasta pela barra do topo, recolhe e lembra a posição e a largura.
export function janelaArrastavel(hud, topo, botaoMin, chave) {
  function posicionar(x, y) {
    const r = hud.getBoundingClientRect()
    x = Math.max(4, Math.min(innerWidth - Math.min(r.width, innerWidth) - 4, x))
    y = Math.max(4, Math.min(innerHeight - 44, y))
    hud.style.left = x + 'px'
    hud.style.top = y + 'px'
  }
  function lugarPadrao() { hud.style.width = ''; posicionar(16, 56) }
  function salvar() {
    const r = hud.getBoundingClientRect()
    const min = hud.classList.contains('min')
    localStorage.setItem(chave, JSON.stringify({x: r.left, y: r.top, w: min ? null : r.width, min}))
  }
  function minimizar(v) { hud.classList.toggle('min', v); botaoMin.textContent = v ? '+' : '–' }
  try {
    const g = JSON.parse(localStorage.getItem(chave) || 'null')
    if (g) { if (g.w) hud.style.width = g.w + 'px'; minimizar(!!g.min); posicionar(g.x, g.y) } else lugarPadrao()
  } catch { lugarPadrao() }
  let arr = null
  topo.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return
    const r = hud.getBoundingClientRect()
    arr = {dx: e.clientX - r.left, dy: e.clientY - r.top}
    topo.setPointerCapture(e.pointerId)
    topo.classList.add('arrasta')
  })
  topo.addEventListener('pointermove', e => { if (arr) posicionar(e.clientX - arr.dx, e.clientY - arr.dy) })
  const soltar = () => { if (!arr) return; arr = null; topo.classList.remove('arrasta'); salvar() }
  topo.addEventListener('pointerup', soltar)
  topo.addEventListener('pointercancel', soltar)
  topo.addEventListener('dblclick', e => {
    if (e.target.closest('button')) return
    localStorage.removeItem(chave); minimizar(false); lugarPadrao()
  })
  botaoMin.onclick = () => { minimizar(!hud.classList.contains('min')); salvar() }
  let t = 0
  new ResizeObserver(() => { clearTimeout(t); t = setTimeout(salvar, 400) }).observe(hud)
  addEventListener('resize', () => { const r = hud.getBoundingClientRect(); posicionar(r.left, r.top) })
}
