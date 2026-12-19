// Alive · núcleo de cálculo (funções puras, sem DOM)
// Unidades internas: tempo em segundos, distância em metros, velocidade em km/h, ritmo em s/km.

export const DISTANCIAS = [
  { m: 400, nome: '400 m' },
  { m: 800, nome: '800 m' },
  { m: 1000, nome: '1 km' },
  { m: 1609.344, nome: '1 milha' },
  { m: 3000, nome: '3 km' },
  { m: 5000, nome: '5 km' },
  { m: 10000, nome: '10 km' },
  { m: 15000, nome: '15 km' },
  { m: 21097.5, nome: 'Meia maratona' },
  { m: 42195, nome: 'Maratona' },
];

// ---------- formatação ----------
export function fmtTempo(s) {
  if (!isFinite(s) || s < 0) return '--:--';
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0'), ss = String(x).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
export function fmtRitmo(sKm) {
  if (!isFinite(sKm) || sKm <= 0) return '--:--';
  return fmtTempo(sKm);
}
export function fmtDist(m) {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(m % 1000 === 0 ? 0 : 2).replace('.', ',')} km`;
}
export function fmtNum(n, casas = 1) {
  return Number(n).toFixed(casas).replace('.', ',');
}
// "25:00" -> 1500 · "1:45:30" -> 6330 · "90" -> 90
export function lerTempo(txt) {
  if (typeof txt === 'number') return txt;
  const p = String(txt).trim().replace(',', '.').split(':').map(Number);
  if (!p.length || p.some(n => !isFinite(n))) return NaN;
  return p.reduce((acc, n) => acc * 60 + n, 0);
}

// ---------- básicos ----------
export const ritmo = (dist_m, tempo_s) => tempo_s / (dist_m / 1000);
export const velocidade = (dist_m, tempo_s) => (dist_m / tempo_s) * 3.6;
export const ritmoDeVel = kmh => 3600 / kmh;
export const velDeRitmo = sKm => 3600 / sKm;

// Previsão de Riegel: T2 = T1 · (D2/D1)^1,06
export function riegel(t1, d1, d2, expoente = 1.06) {
  return t1 * Math.pow(d2 / d1, expoente);
}

// ---------- calibragem: corrida ----------
// Faixas em % da velocidade aeróbia máxima (VMA). Valores de referência de treino, não diagnóstico.
export const ZONAS_VMA = [
  { z: 1, nome: 'Recuperação', de: 0.60, ate: 0.70 },
  { z: 2, nome: 'Endurance', de: 0.70, ate: 0.80 },
  { z: 3, nome: 'Ritmo', de: 0.80, ate: 0.87 },
  { z: 4, nome: 'Limiar', de: 0.87, ate: 0.94 },
  { z: 5, nome: 'VO2máx', de: 0.94, ate: 1.05 },
];
export const INTENSIDADES = {
  caminhada: 0.45, recuperacao: 0.65, leve: 0.70, endurance: 0.75,
  ritmo: 0.84, limiar: 0.89, vo2: 0.98, tiro: 1.05,
};
const FRACAO_VMA_5K = 0.95; // um 5 km bem corrido fica perto de 95% da VMA

// teste: { tipo: 'prova', dist_m, tempo_s } | { tipo: 'vma', vma }
export function calibrarCorrida(teste) {
  let vma, t5k;
  if (teste.tipo === 'vma') {
    vma = teste.vma;
    t5k = 5000 / ((vma * FRACAO_VMA_5K) / 3.6);
  } else {
    t5k = riegel(teste.tempo_s, teste.dist_m, 5000);
    vma = velocidade(5000, t5k) / FRACAO_VMA_5K;
  }
  const previsoes = DISTANCIAS.map(d => {
    const t = riegel(t5k, 5000, d.m);
    return { ...d, tempo_s: t, ritmo_s: ritmo(d.m, t) };
  });
  const zonas = ZONAS_VMA.map(z => ({
    ...z,
    velDe: vma * z.de, velAte: vma * z.ate,
    ritmoDe: ritmoDeVel(vma * z.ate), ritmoAte: ritmoDeVel(vma * z.de),
  }));
  return { vma, t5k, previsoes, zonas };
}
export function velIntensidade(vma, intensidade) {
  return vma * (INTENSIDADES[intensidade] ?? 0.7);
}

// ---------- calibragem: esteira ----------
// fator = distância real (relógio/pista/podômetro calibrado) ÷ distância mostrada pela esteira.
// Velocidade real = velocidade no painel × fator.
export function calibrarEsteira({ distEsteira_m, distReal_m, velMax = 20, inclMax = 15, inclBase = 1 }) {
  const fator = distEsteira_m > 0 && distReal_m > 0 ? distReal_m / distEsteira_m : 1;
  return { fator, erroPct: (fator - 1) * 100, velMax, inclMax, inclBase };
}
// O que digitar no painel para correr de fato a velocidade desejada.
export function painelEsteira(velReal, inclinacao, esteira) {
  const e = esteira || { fator: 1, velMax: 20, inclMax: 15, inclBase: 0 };
  const vel = velReal / e.fator;
  const incl = Math.max(0, inclinacao) + (e.inclBase || 0);
  return {
    vel: Math.min(Math.round(vel * 10) / 10, e.velMax),
    incl: Math.min(Math.round(incl * 2) / 2, e.inclMax),
    limitadaVel: vel > e.velMax,
    limitadaIncl: incl > e.inclMax,
  };
}

// ---------- calibragem: caminhada ----------
export function calibrarCaminhada({ passos, dist_m, tempo_s }) {
  const passada = dist_m / passos;
  return {
    passada_m: passada,
    cadencia: tempo_s ? passos / (tempo_s / 60) : NaN,
    ritmo_s: tempo_s ? ritmo(dist_m, tempo_s) : NaN,
    vel: tempo_s ? velocidade(dist_m, tempo_s) : NaN,
    passosPorKm: 1000 / passada,
  };
}

// ---------- calibragem: ciclismo ----------
export const ZONAS_FTP = [
  { z: 1, nome: 'Recuperação ativa', de: 0, ate: 0.55 },
  { z: 2, nome: 'Endurance', de: 0.56, ate: 0.75 },
  { z: 3, nome: 'Tempo', de: 0.76, ate: 0.90 },
  { z: 4, nome: 'Limiar', de: 0.91, ate: 1.05 },
  { z: 5, nome: 'VO2máx', de: 1.06, ate: 1.20 },
  { z: 6, nome: 'Anaeróbio', de: 1.21, ate: 1.50 },
  { z: 7, nome: 'Neuromuscular', de: 1.51, ate: null },
];
// FTP estimado = 95% da potência média de um teste de 20 min.
export function calibrarCiclismo({ pot20, peso }) {
  const ftp = pot20 * 0.95;
  return {
    ftp,
    wkg: peso ? ftp / peso : NaN,
    zonas: ZONAS_FTP.map(z => ({ ...z, wDe: Math.round(ftp * z.de), wAte: z.ate ? Math.round(ftp * z.ate) : null })),
  };
}

// ---------- calibragem: natação ----------
// Velocidade crítica de nado (CSS) = (400 − 200) ÷ (T400 − T200).
export function calibrarNatacao({ t400, t200 }) {
  const css = 200 / (t400 - t200); // m/s
  const p100 = 100 / css;
  return {
    css, ritmo100: p100,
    faixas: [
      { nome: 'Leve', ritmo100: p100 + 10 },
      { nome: 'Endurance', ritmo100: p100 + 5 },
      { nome: 'Limiar (CSS)', ritmo100: p100 },
      { nome: 'Forte', ritmo100: p100 - 3 },
    ],
  };
}

// ---------- relevo ----------
// Perfil determinístico a cada 100 m. Não é um mapa real: é um terreno de treino com amplitude por tipo.
export const PERFIS = {
  plano: { nome: 'Plano', amp: 2 },
  ondulado: { nome: 'Ondulado', amp: 14 },
  montanhoso: { nome: 'Montanhoso', amp: 55 },
};
export function perfilRelevo(dist_m, tipo = 'plano', semente = 7) {
  const amp = (PERFIS[tipo] || PERFIS.plano).amp;
  const n = Math.max(1, Math.ceil(dist_m / 100));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = Math.min(i * 100, dist_m) / 1000; // km
    const y = Math.sin(x * 0.9 + semente) * 0.55
      + Math.sin(x * 2.3 + semente * 1.7) * 0.3
      + Math.sin(x * 5.1 + semente * 0.4) * 0.15;
    pts.push({ d: Math.min(i * 100, dist_m), elev: Math.round((y * amp + amp) * 10) / 10 });
  }
  return pts;
}

// Custo do terreno por inclinação (%): subida pesa 3,3% por ponto, descida devolve 1,8% por ponto.
// Heurística de distribuição de esforço; o tempo total continua sendo o alvo do corredor.
export function custoInclinacao(g) {
  const f = g >= 0 ? 1 + 0.033 * g : 1 + 0.018 * g;
  return Math.min(1.6, Math.max(0.85, f));
}

// ---------- plano de prova (parciais planejadas) ----------
// estrategia: 'uniforme' | 'negativa' (2ª metade ~2% mais rápida) | 'esforco' (mesmo esforço: o relevo decide)
export function planejarParciais({ dist_m, tempoAlvo_s, perfil = 'plano', estrategia = 'esforco', trecho_m = 1000, semente = 7 }) {
  if (!(dist_m > 0) || !(tempoAlvo_s > 0)) return { parciais: [], relevo: [] };
  const relevo = perfilRelevo(dist_m, perfil, semente);
  const segs = [];
  for (let i = 1; i < relevo.length; i++) {
    const a = relevo[i - 1], b = relevo[i];
    const d = b.d - a.d;
    if (d <= 0) continue;
    const g = ((b.elev - a.elev) / d) * 100;
    let peso = d;
    if (estrategia === 'esforco') peso *= custoInclinacao(g);
    if (estrategia === 'negativa') peso *= (a.d + d / 2) < dist_m / 2 ? 1.02 : 0.98;
    segs.push({ de: a.d, ate: b.d, d, g, dElev: b.elev - a.elev, peso });
  }
  const somaPeso = segs.reduce((s, x) => s + x.peso, 0);
  segs.forEach(s => { s.tempo = (s.peso / somaPeso) * tempoAlvo_s; });

  const parciais = [];
  let acum = 0, idx = 0;
  for (let ini = 0; ini < dist_m - 1e-6; ini += trecho_m) {
    const fim = Math.min(ini + trecho_m, dist_m);
    let t = 0, ganho = 0, perda = 0;
    for (const s of segs) {
      const sobre = Math.min(fim, s.ate) - Math.max(ini, s.de);
      if (sobre <= 0) continue;
      const fr = sobre / s.d;
      t += s.tempo * fr;
      if (s.dElev > 0) ganho += s.dElev * fr; else perda -= s.dElev * fr;
    }
    acum += t;
    const d = fim - ini;
    parciais.push({
      n: ++idx, de: ini, ate: fim, dist: d,
      tempo: t, acumulado: acum, ritmo: ritmo(d, t), vel: velocidade(d, t),
      ganho, perda, inclinacao: ((ganho - perda) / d) * 100,
    });
  }
  return { parciais, relevo };
}

// Posição do pacer (m) num instante de movimento t, a partir das parciais planejadas.
export function posicaoPacer(parciais, t) {
  let t0 = 0;
  for (const p of parciais) {
    if (t <= p.acumulado) return p.de + ((t - t0) / p.tempo) * p.dist;
    t0 = p.acumulado;
  }
  return parciais.length ? parciais[parciais.length - 1].ate : 0;
}

// ---------- treinos em etapas ----------
// Etapa: { tipo, intensidade, duracao_s?, distancia_m?, inclinacao? }
// Grupo: { repetir: n, etapas: [...] }
// Regra de término: duração positiva vence; senão distância; senão término manual.
export function terminoDaEtapa(e) {
  if (e.duracao_s > 0) return { tipo: 'tempo', valor: e.duracao_s };
  if (e.distancia_m > 0) return { tipo: 'distancia', valor: e.distancia_m };
  return { tipo: 'manual', valor: 0 };
}
export function expandirTreino(treino, vma, esteira) {
  const plano = [];
  const empurrar = (e, rep, total) => {
    const vel = velIntensidade(vma, e.intensidade);
    plano.push({
      ...e, rep, totalRep: total,
      termino: terminoDaEtapa(e),
      vel, ritmo_s: ritmoDeVel(vel),
      painel: painelEsteira(vel, e.inclinacao || 0, esteira),
    });
  };
  for (const item of treino.etapas) {
    if (item.repetir) {
      for (let r = 1; r <= item.repetir; r++) item.etapas.forEach(e => empurrar(e, r, item.repetir));
    } else empurrar(item, 0, 0);
  }
  plano.forEach((e, i) => { e.i = i; });
  return plano;
}
export function resumoTreino(plano) {
  let t = 0, d = 0;
  for (const e of plano) {
    if (e.termino.tipo === 'tempo') { t += e.duracao_s; d += (e.vel / 3.6) * e.duracao_s; }
    else if (e.termino.tipo === 'distancia') { d += e.distancia_m; t += e.distancia_m / (e.vel / 3.6); }
  }
  return {
    tempo_s: t, dist_m: d, etapas: plano.length,
    aquecimento: plano[0]?.tipo === 'aquecimento',
    desaquecimento: plano[plano.length - 1]?.tipo === 'desaquecimento',
  };
}

export const TREINOS = [
  {
    id: 'rodagem', nome: 'Rodagem leve', foco: 'Base aeróbia',
    etapas: [
      { tipo: 'aquecimento', intensidade: 'recuperacao', duracao_s: 300 },
      { tipo: 'corrida', intensidade: 'endurance', duracao_s: 1800 },
      { tipo: 'desaquecimento', intensidade: 'caminhada', duracao_s: 180 },
    ],
  },
  {
    id: 'limiar', nome: 'Limiar 3 × 8 min', foco: 'Sustentar ritmo forte',
    etapas: [
      { tipo: 'aquecimento', intensidade: 'leve', duracao_s: 600 },
      { repetir: 3, etapas: [
        { tipo: 'corrida', intensidade: 'limiar', duracao_s: 480 },
        { tipo: 'recuperacao', intensidade: 'recuperacao', duracao_s: 120 },
      ] },
      { tipo: 'desaquecimento', intensidade: 'caminhada', duracao_s: 300 },
    ],
  },
  {
    id: 'vo2', nome: 'VO2máx 6 × 800 m', foco: 'Potência aeróbia',
    etapas: [
      { tipo: 'aquecimento', intensidade: 'leve', duracao_s: 600 },
      { repetir: 6, etapas: [
        { tipo: 'corrida', intensidade: 'vo2', distancia_m: 800 },
        { tipo: 'recuperacao', intensidade: 'caminhada', duracao_s: 120 },
      ] },
      { tipo: 'desaquecimento', intensidade: 'caminhada', duracao_s: 300 },
    ],
  },
  {
    id: 'tiros', nome: 'Tiros 10 × 200 m', foco: 'Velocidade',
    etapas: [
      { tipo: 'aquecimento', intensidade: 'leve', duracao_s: 600 },
      { repetir: 10, etapas: [
        { tipo: 'corrida', intensidade: 'tiro', distancia_m: 200 },
        { tipo: 'recuperacao', intensidade: 'caminhada', distancia_m: 200 },
      ] },
      { tipo: 'desaquecimento', intensidade: 'caminhada', duracao_s: 300 },
    ],
  },
  {
    id: 'subidas', nome: 'Subidas 8 × 1 min a 6%', foco: 'Força na esteira',
    etapas: [
      { tipo: 'aquecimento', intensidade: 'leve', duracao_s: 480 },
      { repetir: 8, etapas: [
        { tipo: 'corrida', intensidade: 'ritmo', duracao_s: 60, inclinacao: 6 },
        { tipo: 'recuperacao', intensidade: 'caminhada', duracao_s: 90, inclinacao: 0 },
      ] },
      { tipo: 'desaquecimento', intensidade: 'caminhada', duracao_s: 300 },
    ],
  },
  {
    id: 'teste5k', nome: 'Contrarrelógio de 5 km', foco: 'Recalibrar',
    etapas: [
      { tipo: 'aquecimento', intensidade: 'leve', duracao_s: 600 },
      { tipo: 'teste', intensidade: 'vo2', distancia_m: 5000 },
      { tipo: 'desaquecimento', intensidade: 'caminhada', duracao_s: 300 },
    ],
  },
];

// ---------- sessão (gravação) ----------
// O estado guarda a execução antes de resumir: parciais, eventos de pausa e os dois relógios.
export function novaSessao({ trecho_m = 1000 } = {}) {
  return {
    decorrido: 0, movimento: 0, dist: 0,
    pausado: false, pausaAtual: null, pausas: [],
    parciais: [], trecho_m, marcaT: 0, marcaTDec: 0,
    etapaIdx: 0, etapaIni: { t: 0, d: 0 }, etapasFeitas: [],
    lentoPor: 0,
  };
}
export function pausar(s, motivo = 'manual') {
  if (s.pausado) return s;
  s.pausado = true;
  s.pausaAtual = { inicio: s.decorrido, dist: s.dist, motivo };
  return s;
}
export function retomar(s) {
  if (!s.pausado) return s;
  s.pausado = false;
  s.pausas.push({ ...s.pausaAtual, fim: s.decorrido, dur: s.decorrido - s.pausaAtual.inicio });
  s.pausaAtual = null;
  s.lentoPor = 0;
  return s;
}
// Avança dt segundos. dd = metros percorridos no intervalo (ignorado em pausa).
// Uma marca de parcial entre duas amostras é estimada por interpolação; várias marcas no mesmo passo fecham todas.
export function avancar(s, dt, dd, plano) {
  const t0 = s.movimento, tDec0 = s.decorrido, d0 = s.dist;
  s.decorrido += dt;
  if (s.pausado) return [];
  s.movimento += dt;
  s.dist += dd;
  const eventos = [];
  let proxima = (s.parciais.length + 1) * s.trecho_m;
  while (dd > 0 && s.dist >= proxima - 1e-9) {
    const fr = (proxima - d0) / dd;
    const tMarca = t0 + fr * dt, tDecMarca = tDec0 + fr * dt;
    const p = {
      n: s.parciais.length + 1, ate: proxima,
      tempo: tMarca - s.marcaT, tempoDec: tDecMarca - s.marcaTDec,
      acumulado: tMarca, acumuladoDec: tDecMarca,
    };
    p.ritmo = ritmo(s.trecho_m, p.tempo);
    s.parciais.push(p);
    s.marcaT = tMarca; s.marcaTDec = tDecMarca;
    eventos.push({ tipo: 'parcial', parcial: p });
    proxima += s.trecho_m;
  }
  if (plano && s.etapaIdx < plano.length) {
    const e = plano[s.etapaIdx];
    const feitoT = s.movimento - s.etapaIni.t, feitoD = s.dist - s.etapaIni.d;
    const acabou = (e.termino.tipo === 'tempo' && feitoT >= e.termino.valor)
      || (e.termino.tipo === 'distancia' && feitoD >= e.termino.valor);
    if (acabou) eventos.push(proximaEtapa(s, plano, e.termino.tipo));
  }
  return eventos;
}
export function proximaEtapa(s, plano, porque = 'manual') {
  const e = plano[s.etapaIdx];
  const feito = { i: s.etapaIdx, tipo: e.tipo, intensidade: e.intensidade, termino: porque,
    tempo: s.movimento - s.etapaIni.t, dist: s.dist - s.etapaIni.d };
  s.etapasFeitas.push(feito);
  s.etapaIdx++;
  s.etapaIni = { t: s.movimento, d: s.dist };
  return { tipo: 'etapa', feito, fim: s.etapaIdx >= plano.length };
}
// Pausa automática: velocidade abaixo de 1 km/h por 4 s seguidos pausa; acima de 2,5 km/h retoma.
export function pausaAutomatica(s, vel, dt) {
  if (!s.pausado) {
    s.lentoPor = vel < 1 ? s.lentoPor + dt : 0;
    if (s.lentoPor >= 4) { pausar(s, 'automatica'); return 'pausou'; }
  } else if (s.pausaAtual?.motivo === 'automatica' && vel > 2.5) {
    retomar(s); return 'retomou';
  }
  return null;
}
export function resumoSessao(s) {
  const parado = s.decorrido - s.movimento;
  return {
    dist: s.dist, decorrido: s.decorrido, movimento: s.movimento, parado,
    ritmoMov: s.dist > 0 ? ritmo(s.dist, s.movimento) : NaN,
    ritmoDec: s.dist > 0 ? ritmo(s.dist, s.decorrido) : NaN,
    pausas: s.pausas.length, parciais: s.parciais, etapas: s.etapasFeitas,
  };
}

// Distância entre coordenadas (haversine), em metros.
export function haversine(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
