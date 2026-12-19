import * as T from 'three'

// Passa os clipes de um esqueleto Mixamo (fonte) para outro esqueleto em T-pose (alvo).
// Baseado no retarget.js do mapa-sousa-jotinha; acrescenta:
//   mapa: {nomeDoOssoAlvo: 'mixamorigXxx'} para esqueletos com outros nomes (Unreal, do Rigby).
//         Osso sem entrada no mapa não é animado: acompanha o pai com o repouso que já tinha.
// A rotação de cada osso é transferida no espaço do mundo: o quanto ele gira em relação
// ao repouso da fonte é aplicado sobre o repouso do alvo, então os eixos locais podem diferir.
export function retargetar(fonte, alvo, clipes, {fps = 30, mapa = null} = {}) {
  fonte.updateMatrixWorld(true)
  alvo.updateMatrixWorld(true)
  const ossosF = {}, ossosA = []
  fonte.traverse(o => { if (o.isBone) ossosF[o.name] = o })
  alvo.traverse(o => { if (o.isBone) ossosA.push(o) })
  const nomeFonte = b => (mapa ? mapa[b.name] : b.name)
  const mundoQ = o => o.getWorldQuaternion(new T.Quaternion())
  const repousoF = new Map(), repousoA = new Map(), localA = new Map()
  for (const b of ossosA) {
    repousoA.set(b, mundoQ(b))
    localA.set(b, b.quaternion.clone())
    const f = ossosF[nomeFonte(b)]
    if (f) repousoF.set(f, mundoQ(f))
  }
  const quadrilF = ossosF['mixamorigHips']
  const quadrilA = ossosA.find(b => nomeFonte(b) === 'mixamorigHips')
  if (!quadrilF || !quadrilA) throw new Error('retarget: osso do quadril não encontrado')
  const p0F = quadrilF.getWorldPosition(new T.Vector3())
  const p0A = quadrilA.position.clone()
  // As pernas do alvo podem ser mais longas ou curtas: o balanço do quadril acompanha essa razão.
  const k = quadrilA.getWorldPosition(new T.Vector3()).y / p0F.y

  const mixer = new T.AnimationMixer(fonte)
  const saida = []
  const qi = new T.Quaternion(), qd = new T.Quaternion(), qw = new T.Quaternion(), qp = new T.Quaternion(), ql = new T.Quaternion()
  for (const clipe of clipes) {
    const acao = mixer.clipAction(clipe).play()
    const n = Math.max(2, Math.round(clipe.duration * fps))
    const tempos = new Float32Array(n + 1)
    const rot = new Map(ossosA.map(b => [b, new Float32Array((n + 1) * 4)]))
    const pos = new Float32Array((n + 1) * 3)
    for (let i = 0; i <= n; i++) {
      const t = Math.min(clipe.duration, i / fps)
      tempos[i] = t
      mixer.setTime(t)
      fonte.updateMatrixWorld(true)
      const mundoA = new Map()
      for (const b of ossosA) {
        const f = ossosF[nomeFonte(b)]
        const pai = b.parent && mundoA.has(b.parent) ? mundoA.get(b.parent) : mundoQ(b.parent || alvo)
        if (f) {
          qi.copy(repousoF.get(f)).invert()
          qd.copy(mundoQ(f)).multiply(qi)               // giro do osso no mundo em relação ao repouso
          qw.copy(qd).multiply(repousoA.get(b))         // aplicado sobre o repouso do alvo
        } else qw.copy(pai).multiply(localA.get(b))
        mundoA.set(b, qw.clone())
        qp.copy(pai).invert()
        ql.copy(qp).multiply(qw).normalize()
        const v = rot.get(b)
        if (i > 0 && v[(i - 1) * 4] * ql.x + v[(i - 1) * 4 + 1] * ql.y + v[(i - 1) * 4 + 2] * ql.z + v[(i - 1) * 4 + 3] * ql.w < 0)
          ql.set(-ql.x, -ql.y, -ql.z, -ql.w)             // mesmo hemisfério do quadro anterior
        ql.toArray(v, i * 4)
      }
      const d = quadrilF.getWorldPosition(new T.Vector3()).sub(p0F).multiplyScalar(k)
      pos[i * 3] = p0A.x + d.x
      pos[i * 3 + 1] = p0A.y + d.y
      pos[i * 3 + 2] = p0A.z + d.z
    }
    acao.stop()
    const tracks = ossosA.map(b => new T.QuaternionKeyframeTrack(b.name + '.quaternion', tempos, rot.get(b)))
    tracks.push(new T.VectorKeyframeTrack(quadrilA.name + '.position', tempos, pos))
    saida.push(new T.AnimationClip(clipe.name, clipe.duration, tracks))
  }
  mixer.uncacheRoot(fonte)
  return saida
}

// Velocidade de caminhada em unidades do mundo por segundo: quanto o pé apoiado recua no clipe.
// Com o chão andando nessa velocidade o pé não patina. `pes` é a regex dos ossos dos pés.
export function medirPasso(raiz, mixer, clipe, pes = /(Left|Right)ToeBase$/) {
  const ossos = []
  raiz.traverse(o => { if (o.isBone && pes.test(o.name)) ossos.push(o) })
  const acao = mixer.clipAction(clipe).play(), N = 62, dt = clipe.duration / N, v = new T.Vector3()
  const amostras = ossos.map(() => [])
  for (let i = 0; i < N; i++) {
    mixer.setTime(i * dt)
    raiz.updateMatrixWorld(true)
    ossos.forEach((pe, j) => amostras[j].push(pe.getWorldPosition(v).clone()))
  }
  let soma = 0, n = 0
  for (const s of amostras) {
    const piso = Math.min(...s.map(p => p.y))
    const folga = (Math.max(...s.map(p => p.y)) - piso) * .06 + .004
    for (let i = 0; i < N; i++) {
      const p = s[i], q = s[(i + 1) % N]
      if (p.y < piso + folga && q.y < piso + folga && q.z < p.z) { soma += (p.z - q.z) / dt; n++ }
    }
  }
  acao.stop()
  mixer.setTime(0)
  raiz.updateMatrixWorld(true)
  return n ? soma / n : 0
}
