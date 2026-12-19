// Alive · estado salvo no navegador (localStorage, chave alive.v1)
const CHAVE = 'alive.v1';

// no celular o normal é sair para correr: GPS e sessão livre
const NO_CELULAR = !!globalThis.matchMedia?.('(pointer: coarse)').matches;

const PADRAO = {
  atividade: 'corrida',
  corrida: { teste: { tipo: 'prova', dist_m: 5000, tempo_s: 1500 } },
  esteira: { distEsteira_m: 5000, distReal_m: 5000, velMax: 18, inclMax: 12, inclBase: 1 },
  caminhada: { passos: 1300, dist_m: 1000, tempo_s: 660 },
  ciclismo: { pot20: 220, peso: 72 },
  natacao: { t400: 400, t200: 190 },
  plano: { dist_m: 10000, tempoAlvo_s: 3000, perfil: 'ondulado', estrategia: 'esforco' },
  modoPlano: 'prova',
  treinoId: 'limiar',
  origem: NO_CELULAR ? 'livre' : 'plano',
  fonte: NO_CELULAR ? 'gps' : 'esteira',
  voz: true,
  relogio: 'decorrido',
  entradaVista: false,
  preferencia: null,
  contrato: null,      // contrato de atividade assinado (js/contrato.js)
  metaCarreira: null,  // corrida do plano escolhida para agora
  historico: [],
};

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return structuredClone(PADRAO);
    const salvo = JSON.parse(bruto);
    const e = { ...structuredClone(PADRAO), ...salvo };
    for (const k of ['corrida', 'esteira', 'caminhada', 'ciclismo', 'natacao', 'plano']) {
      e[k] = { ...PADRAO[k], ...(salvo[k] || {}) };
    }
    if (!Array.isArray(e.historico)) e.historico = [];
    return e;
  } catch {
    return structuredClone(PADRAO);
  }
}

export const estado = carregar();

export function salvar() {
  for (;;) {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); return; }
    catch (e) {
      // sem espaço: solta o percurso da sessão mais antiga e tenta de novo; sem armazenamento, segue em memória
      const velha = e?.name === 'QuotaExceededError' && [...estado.historico].reverse().find(h => h.rota);
      if (!velha) return;
      delete velha.rota;
    }
  }
}

export function registrarSessao(item) {
  estado.historico.unshift(item);
  estado.historico = estado.historico.slice(0, 150);
  salvar();
}
