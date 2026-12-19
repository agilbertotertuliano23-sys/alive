import { fmtRitmo, fmtDist } from './calc.js'

const dois = n => String(n).padStart(2,'0')
export function cronometro(segundos) {
  const cs=Math.floor(Math.max(0,segundos)*100+1e-7)
  const h=Math.floor(cs/360000), m=Math.floor(cs/6000)%60
  return (h ? dois(h)+':'+dois(m) : m)+':'+dois(Math.floor(cs/100)%60)+','+dois(cs%100)
}

// O intervalo do gravador processa dados em lotes. Entre leituras, o mostrador
// projeta o mesmo relógio monotônico sem gravar distância ou duplicar tempo.
export function leitura(s, agora=performance.now()) {
  const r=s.reg
  const dt=s.instante==null ? 0 : Math.max(0,agora-s.instante)*s.mult/1000
  const mov=r.movimento+(r.pausado?0:dt), total=r.decorrido+dt
  return {mov,total,principal:cronometro(s.relogio==='movimento'?mov:total)}
}

export function registrarVolta(r) {
  if (r.pausado) return
  const voltas=r.voltas??=[]
  const a=voltas.at(-1)
  const tempo=r.movimento-(a?.acumulado??0)
  if(tempo<.1) return
  const volta={n:voltas.length+1,tempo,acumulado:r.movimento,total:r.decorrido,
    dist:r.dist-(a?.ate??0),ate:r.dist}
  voltas.push(volta)
  return volta
}

export function tabelaVoltas(voltas) {
  if(!voltas?.length) return ''
  const melhor=Math.min(...voltas.map(v=>v.tempo))
  return `<div class="cartao"><h2>Voltas manuais</h2>
    <div class="tabela-rola"><table><thead><tr><th>Volta</th><th class="n">Tempo ativo</th>
    <th class="n">Distância</th><th class="n">Ritmo /km</th><th class="n">Acumulado ativo</th><th class="n">Decorrido</th></tr></thead>
    <tbody>${voltas.map(v=>`<tr><td>${v.n}</td>
      <td class="n">${v.tempo===melhor?'<b>':''}${cronometro(v.tempo)}${v.tempo===melhor?'</b>':''}</td>
      <td class="n">${fmtDist(v.dist)}</td><td class="n">${v.dist>0?fmtRitmo(v.tempo*1000/v.dist):'—'}</td>
      <td class="n">${cronometro(v.acumulado)}</td><td class="n">${cronometro(v.total)}</td></tr>`).join('')}</tbody>
    </table></div></div>`
}
