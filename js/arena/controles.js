import {PASSOS, reescalar} from './personagens.js'

const $ = id => document.getElementById(id)
const marcar = (seletor, teste) => document.querySelectorAll(seletor).forEach(b => b.classList.toggle('on', teste(b)))

// Liga os botões, caixas e barras da janela de controles ao estado da cena.
export function ligarControles({todos, estado, enquadrar, reiniciar, controls}) {
  function escolherPasso(id) {
    estado.passo = PASSOS.find(m => m.id === id) || PASSOS[0]
    marcar('button[data-p]', b => b.dataset.p === estado.passo.id)
  }
  for (const m of PASSOS) {
    const b = document.createElement('button')
    b.dataset.p = m.id
    b.textContent = m.rotulo
    b.onclick = () => escolherPasso(m.id)
    $('modos').append(b)
  }

  document.querySelectorAll('input[name=ctrl]').forEach(r => r.onchange = () => { estado.controle = r.value; enquadrar('tres', false) })
  $('reiniciar').onclick = reiniciar
  $('veloc').oninput = e => { estado.mult = e.target.value / 100; $('velocV').textContent = e.target.value + '%' }

  document.querySelectorAll('button[data-v]').forEach(b => b.onclick = () => enquadrar(b.dataset.v))
  $('spin').onchange = e => { controls.autoRotate = e.target.checked }
  $('esqueleto').onchange = e => todos.forEach(p => { p.ajuda.visible = e.target.checked })
  $('soOssos').onchange = e => todos.forEach(p => p.modelo.traverse(o => { if (o.isMesh) o.visible = !e.target.checked }))
  $('tpose').onchange = e => { estado.tpose = e.target.checked }

  for (const p of todos) {
    $('ver_' + p.id).onchange = e => { p.lado.visible = e.target.checked; if (p.ajuda.visible) p.ajuda.visible = e.target.checked && $('esqueleto').checked }
    $('tam_' + p.id).oninput = e => { reescalar(p, e.target.value / 100); $('tamV_' + p.id).textContent = e.target.value + '%' }
    $('ossos_' + p.id).textContent = p.ossos + ' ossos'
  }
  return {escolherPasso}
}
