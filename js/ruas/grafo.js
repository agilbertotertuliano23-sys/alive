// Alive · ruas como grafo: acha a rua de um ponto e o caminho por dentro entre dois pontos
const CELULA = 150;   // metros
const M_LAT = 111195;

export function criarGrafo({ centro, nomes, nos, trechos }) {
  const mLon = M_LAT * Math.cos((centro[0] * Math.PI) / 180);
  const X = i => nos[2 * i], Z = i => nos[2 * i + 1];
  const arestas = [], vizinhos = Array.from({ length: nos.length / 2 }, () => []), grade = new Map();

  for (let k = 0; k < trechos.length; k += 4) {
    const a = trechos[k], b = trechos[k + 1];
    const id = arestas.length;
    arestas.push({ a, b, nome: nomes[trechos[k + 2]], classe: trechos[k + 3], m: Math.hypot(X(b) - X(a), Z(b) - Z(a)) });
    vizinhos[a].push([b, id]);
    vizinhos[b].push([a, id]);
    for (let i = Math.floor(Math.min(X(a), X(b)) / CELULA); i <= Math.floor(Math.max(X(a), X(b)) / CELULA); i++) {
      for (let j = Math.floor(Math.min(Z(a), Z(b)) / CELULA); j <= Math.floor(Math.max(Z(a), Z(b)) / CELULA); j++) {
        const chave = `${i},${j}`;
        if (!grade.has(chave)) grade.set(chave, []);
        grade.get(chave).push(id);
      }
    }
  }

  const xz = (lat, lon) => [(lon - centro[1]) * mLon, (centro[0] - lat) * M_LAT];

  function projetar(id, x, z) {
    const { a, b, m } = arestas[id];
    const dx = X(b) - X(a), dz = Z(b) - Z(a);
    const f = m ? Math.max(0, Math.min(1, ((x - X(a)) * dx + (z - Z(a)) * dz) / (m * m))) : 0;
    const px = X(a) + dx * f, pz = Z(a) + dz * f;
    return { id, f, x: px, z: pz, dist: Math.hypot(x - px, z - pz), nome: arestas[id].nome, classe: arestas[id].classe };
  }

  // trecho mais próximo até `max` metros; `preferir` segura a rua atual nas esquinas
  function perto(x, z, max = 35, preferir = null) {
    let melhor = null, mesma = null;
    const alcance = Math.ceil(max / CELULA);
    const ci = Math.floor(x / CELULA), cj = Math.floor(z / CELULA);
    for (let i = ci - alcance; i <= ci + alcance; i++) {
      for (let j = cj - alcance; j <= cj + alcance; j++) {
        for (const id of grade.get(`${i},${j}`) || []) {
          const p = projetar(id, x, z);
          if (p.dist > max) continue;
          if (!melhor || p.dist < melhor.dist) melhor = p;
          if (preferir != null && p.nome === preferir && (!mesma || p.dist < mesma.dist)) mesma = p;
        }
      }
    }
    return mesma && melhor && mesma.dist <= melhor.dist + 9 ? mesma : melhor;
  }

  // caminho mais curto pelas ruas entre dois pontos já encaixados: { total, partes: [[nome, classe, metros]] } ou null
  function entre(p, q, limite) {
    const de = arestas[p.id], ate = arestas[q.id];
    if (p.id === q.id) {
      const m = Math.abs(q.f - p.f) * de.m;
      return { total: m, partes: [[de.nome, de.classe, m]] };
    }
    const dist = new Map(), veio = new Map(), fila = [];
    const por = (no, d, anterior, id) => {
      if (d > limite || d >= (dist.get(no) ?? Infinity)) return;
      dist.set(no, d);
      veio.set(no, [anterior, id]);
      fila.push([d, no]);
      for (let i = fila.length - 1; i > 0;) {   // fila de prioridade (heap)
        const pai = (i - 1) >> 1;
        if (fila[pai][0] <= fila[i][0]) break;
        [fila[pai], fila[i]] = [fila[i], fila[pai]];
        i = pai;
      }
    };
    const tirar = () => {
      const topo = fila[0], fim = fila.pop();
      if (fila.length) {
        fila[0] = fim;
        for (let i = 0; ;) {
          let menor = i;
          for (const f of [2 * i + 1, 2 * i + 2]) if (f < fila.length && fila[f][0] < fila[menor][0]) menor = f;
          if (menor === i) break;
          [fila[menor], fila[i]] = [fila[i], fila[menor]];
          i = menor;
        }
      }
      return topo;
    };
    por(de.a, p.f * de.m, null, p.id);
    por(de.b, (1 - p.f) * de.m, null, p.id);
    const sobra = { [ate.a]: q.f * ate.m, [ate.b]: (1 - q.f) * ate.m };
    let melhor = null;
    while (fila.length) {
      const [d, no] = tirar();
      if (d > dist.get(no)) continue;
      if (melhor && d >= melhor.total) break;
      if (no in sobra && d + sobra[no] <= limite && (!melhor || d + sobra[no] < melhor.total)) melhor = { total: d + sobra[no], no };
      for (const [outro, id] of vizinhos[no]) por(outro, d + arestas[id].m, no, id);
    }
    if (!melhor) return null;
    const partes = [[ate.nome, ate.classe, sobra[melhor.no]]];
    let no = melhor.no;
    for (;;) {
      const [anterior, id] = veio.get(no);
      if (anterior == null) { partes.push([arestas[id].nome, arestas[id].classe, dist.get(no)]); break; }
      partes.push([arestas[id].nome, arestas[id].classe, arestas[id].m]);
      no = anterior;
    }
    return { total: melhor.total, partes: partes.reverse() };
  }

  return { xz, perto, entre, nos: nos.length / 2, trechos: arestas.length };
}
