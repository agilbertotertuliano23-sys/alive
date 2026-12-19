// Alive · identificação de uma corrida: ruas percorridas, povoado, rota conhecida e repetições
const ALCANCE = 35;   // metros de folga entre o GPS e a rua ou a rota

export const nomeDaVia = (nome, classe) => nome || (classe === 3 ? 'Trilha sem nome' : classe === 2 ? 'Rua sem nome' : 'Estrada sem nome');

// pontos [x, z] a cada `passo` metros ao longo de cada pedaço (sem ligar as interrupções do GPS)
export function amostrar(grafo, segmentos, passo) {
  const out = [];
  for (const seg of segmentos) {
    let antes = null;
    for (const [lat, lon] of seg) {
      const p = grafo.xz(lat, lon);
      if (antes) {
        const n = Math.max(1, Math.ceil(Math.hypot(p[0] - antes[0], p[1] - antes[1]) / passo));
        for (let k = 1; k <= n; k++) out.push([antes[0] + ((p[0] - antes[0]) * k) / n, antes[1] + ((p[1] - antes[1]) * k) / n]);
      } else out.push(p);
      antes = p;
    }
  }
  return out;
}

// quanto de `a` (0 a 1) passa perto de `b`
export function cobertura(a, b) {
  if (!a.length || !b.length) return 0;
  const grade = new Set(), c = v => Math.round(v / ALCANCE);
  for (const [x, z] of b) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) grade.add(`${c(x) + i},${c(z) + j}`);
  return a.filter(([x, z]) => grade.has(`${c(x)},${c(z)}`)).length / a.length;
}

// a rota conhecida que melhor explica o percurso; completa = fez quase toda ela
export function reconhecer(grafo, rotas, segmentos) {
  const meu = amostrar(grafo, segmentos, 20);
  if (meu.length < 12) return null;
  let melhor = null;
  for (const r of rotas) {
    const dela = amostrar(grafo, [r.pontos], 20);
    const dentro = cobertura(meu, dela), feito = cobertura(dela, meu);
    if (dentro < 0.75 || feito < 0.12) continue;
    const nota = feito * dentro;
    if (!melhor || nota > melhor.nota) melhor = { nome: r.nome, feito, dentro, completa: feito >= 0.85, nota };
  }
  return melhor;
}

// sessões anteriores que fizeram o mesmo percurso (parecidas nos dois sentidos e no tamanho)
export function repetidas(grafo, historico, item) {
  const meu = amostrar(grafo, item.rota, 25);
  return historico.filter(h => h.id !== item.id && h.rota && h.data < item.data
    && Math.abs(h.resumo.dist - item.resumo.dist) <= item.resumo.dist * 0.15)
    .filter(h => { const o = amostrar(grafo, h.rota, 25); return cobertura(meu, o) >= 0.85 && cobertura(o, meu) >= 0.85; });
}

export function lugarEm(lugares, x, z) {
  const alcance = { town: 1800, village: 800, hamlet: 400 };
  let perto = null;
  for (const [nome, tipo, lx, lz] of lugares) {
    const d = Math.hypot(x - lx, z - lz);
    if (d / alcance[tipo] <= 1) return nome;
    if (!perto || d < perto.d) perto = { nome, d };
  }
  return perto ? `zona rural perto de ${perto.nome}` : '';
}

// ruas na ordem em que aparecem, com os metros em cada uma; ligações feitas por dentro do mapa
export function analisar(grafo, segmentos) {
  const ruas = new Map();
  let fora = 0, total = 0;
  const somar = (nome, m) => ruas.set(nome, (ruas.get(nome) || 0) + m);
  for (const seg of segmentos) {
    let antes = null, p0 = null, rua = null;
    for (const [lat, lon] of seg) {
      const p = grafo.xz(lat, lon), h = grafo.perto(p[0], p[1], ALCANCE, rua);
      if (p0) {
        const reto = Math.hypot(p[0] - p0[0], p[1] - p0[1]);
        const caminho = h && antes ? grafo.entre(antes, h, reto * 2 + 50) : null;
        total += reto;
        if (caminho) for (const [nome, classe, m] of caminho.partes) somar(nomeDaVia(nome, classe), m);
        else if (h) somar(nomeDaVia(h.nome, h.classe), reto);
        else fora += reto;
      }
      antes = h; p0 = p; rua = h?.nome ?? null;
    }
  }
  return { total, fora, ruas: [...ruas].map(([nome, m]) => ({ nome, m })).filter(r => r.m >= 25).sort((a, b) => b.m - a.m) };
}
