// Alive · região: vértices do terreno, ruas, água, casas e árvores (só números; quem desenha é maquete.js)
import { UNIDADE as U, adensar, pares } from './relevo.js';

const rgb = h => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const sorteio = s => () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);

export const COR = {
  fundo: 0x101722, baixo: rgb(0x17242c), medio: rgb(0x27403f), alto: rgb(0x55656c), saia: rgb(0x0b1119),
  agua: rgb(0x2a7ea6), rio: rgb(0x1d5876),
  vias: [rgb(0xf6d68f), rgb(0x66788c), rgb(0x8795a8), rgb(0x47535f)],
};
const LARGURA = [0.22, 0.13, 0.1, 0.05];   // em unidades, antes da escala pelo zoom

// disco com o relevo; a luz vem do noroeste e já fica pintada nos vértices
export function terreno(relevo, lados = 193) {
  const R = relevo.raio, pos = [], cor = [], idx = [];
  const tinta = (x, z) => {
    const f = (relevo.metros(x, z) - relevo.min) / (relevo.max - relevo.min || 1);
    const base = f < 0.5 ? mix(COR.baixo, COR.medio, f * 2) : mix(COR.medio, COR.alto, f * 2 - 1);
    const luz = 1 + Math.max(-0.42, Math.min(0.6, (relevo.metros(x + 120, z + 120) - relevo.metros(x - 120, z - 120)) / 75));
    return base.map(v => v * luz);
  };
  for (let j = 0; j < lados; j++) {
    for (let i = 0; i < lados; i++) {
      let x = -R + (2 * R * i) / (lados - 1), z = -R + (2 * R * j) / (lados - 1);
      const d = Math.hypot(x, z);
      if (d > R) { x *= R / d; z *= R / d; }   // o que sobra do quadrado encosta na borda do disco
      pos.push(x / U, relevo.y(x, z), z / U);
      cor.push(...tinta(x, z));
    }
  }
  for (let j = 0; j < lados - 1; j++) {
    for (let i = 0; i < lados - 1; i++) {
      const a = j * lados + i, b = a + 1, c = a + lados, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  // parede em volta, como a lateral de uma maquete
  const n = 360, inicio = pos.length / 3;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI, x = Math.cos(a) * R, z = Math.sin(a) * R;
    pos.push(x / U, relevo.y(x, z), z / U, x / U, -5, z / U);
    cor.push(...COR.medio, ...COR.saia);
  }
  for (let i = 0; i < n; i++) {
    const a = inicio + i * 2;
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return { pos: new Float32Array(pos), cor: new Float32Array(cor), idx: new Uint32Array(idx) };
}

// fita assentada no terreno; `lado` é o deslocamento de cada borda, para engrossar conforme o zoom
export function fita(saida, relevo, pontos, largura, cor, altura) {
  const pts = adensar(pontos, 80).filter(([x, z]) => Math.hypot(x, z) <= relevo.raio);
  let antes;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1;
    const lx = (-dz / n) * (largura / 2), lz = (dx / n) * (largura / 2);
    const y = relevo.y(x, z) + altura;
    const agora = [[x / U, y, z / U, lx, lz], [x / U, y, z / U, -lx, -lz]];
    // um salto grande quer dizer que a linha saiu do disco e voltou: não liga os pedaços
    if (antes && Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]) < 200) {
      for (const v of [antes[0], antes[1], agora[0], agora[0], antes[1], agora[1]]) {
        saida.pos.push(v[0], v[1], v[2]);
        saida.lado.push(v[3], 0, v[4]);
        saida.cor.push(...cor);
      }
    }
    antes = agora;
  }
  return saida;
}
export const vazia = () => ({ pos: [], lado: [], cor: [] });

export function estradas(relevo, dados) {
  const s = vazia();
  for (const [classe, ...plano] of dados.vias) fita(s, relevo, pares(plano), LARGURA[classe], COR.vias[classe], 0.1 - classe * 0.012);
  for (const plano of dados.rios) fita(s, relevo, pares(plano), 0.16, COR.rio, 0.05);
  return s;
}

// onde há povoado, casas dos dois lados de cada rua (posição ilustrativa; as ruas são reais)
const RAIO_URBANO = { town: 1500, village: 550, hamlet: 220 };
export function casas(relevo, dados) {
  const r = sorteio(7), ocupado = new Set(), lista = [], celula = (x, z) => `${Math.round(x / 15)},${Math.round(z / 15)}`;
  const nucleos = dados.lugares.filter(l => RAIO_URBANO[l[1]]).map(([, tipo, x, z]) => [x, z, RAIO_URBANO[tipo]]);
  const urbano = (x, z) => nucleos.some(([cx, cz, raio]) => Math.hypot(x - cx, z - cz) < raio);
  const ruas = dados.vias.filter(v => v[0] === 1 || v[0] === 2).map(([, ...plano]) => adensar(pares(plano), 18));
  for (const pts of ruas) for (const [x, z] of pts) ocupado.add(celula(x, z));   // nada em cima do leito
  for (const pts of ruas) {
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i], [ax, az] = pts[i - 1];
      if (!urbano(x, z)) continue;
      const ang = Math.atan2(z - az, x - ax), n = [-Math.sin(ang), Math.cos(ang)];
      for (const lado of [-1, 1]) {
        const px = x + n[0] * 17 * lado, pz = z + n[1] * 17 * lado, chave = celula(px, pz);
        if (ocupado.has(chave) || r() < 0.12) continue;
        ocupado.add(chave);
        lista.push({ x: px, z: pz, giro: -ang, larg: 10 + r() * 5, prof: 9 + r() * 5, alt: r() < 0.08 ? 9 : 3.5 + r() * 2.5, tom: r() });
      }
    }
  }
  const reais = dados.casas.map(([x, z, larg, prof]) => ({ x, z, giro: 0, larg: Math.max(10, larg), prof: Math.max(10, prof), alt: 7, tom: 1, real: true }));
  return [...lista, ...reais];
}

// mato espalhado: mais denso perto dos rios e no alto das serras
export function arvores(relevo, dados, quantas = 9000) {
  const r = sorteio(91), lista = [], R = relevo.raio;
  for (const plano of dados.rios) {
    for (const [x, z] of adensar(pares(plano), 90)) {
      if (lista.length < quantas * 0.35 && Math.hypot(x, z) < R) lista.push({ x: x + (r() - 0.5) * 120, z: z + (r() - 0.5) * 120, alt: 7 + r() * 8 });
    }
  }
  while (lista.length < quantas) {
    const a = r() * 2 * Math.PI, d = Math.sqrt(r()) * (R - 100), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const f = (relevo.metros(x, z) - relevo.min) / (relevo.max - relevo.min || 1);
    if (r() < 0.25 + f) lista.push({ x, z, alt: 5 + r() * 7 });
  }
  return lista;
}
