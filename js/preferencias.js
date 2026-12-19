// O rascunho fica isolado do gravador até a confirmação.
import * as C from './calc.js';
import { estado } from './estado.js';
import { ATIVIDADES } from './ui.js';

export const FONTES = { gps: 'GPS ao ar livre', esteira: 'Painel da esteira', simulacao: 'Simulação ×10' };
export const METAS = {
  distancia: ['Distância', 'Livre ou com meta'],
  tempo: ['Tempo', 'Minutos em movimento'],
  plano: ['Prova', 'Ritmo por quilômetro'],
  treino: ['Etapas', 'Séries e recuperação'],
};
export const nome = id => ATIVIDADES.find(a => a.id === id)?.nome;
export const metas = id => ['corrida', 'esteira'].includes(id) ? Object.keys(METAS) : ['distancia', 'tempo'];
export const fontes = id => [id === 'esteira' ? 'esteira' : 'gps', 'simulacao'];
export const escala = id => ({
  ciclismo: [100000, 1000, 20000], natacao: [5000, 100, 1000], caminhada: [15000, 500, 3000],
}[id] || [42000, 500, 5000]);

export function novaEscolha(id = estado.preferencia?.atividade || estado.atividade) {
  const anterior = estado.preferencia;
  if (anterior?.atividade === id) return { ...structuredClone(anterior), voz: estado.voz, relogio: estado.relogio };
  return {
    atividade: id, fonte: fontes(id)[0], meta: 'distancia', metros: escala(id)[2], minutos: 30,
    treinoId: estado.treinoId, plano: { ...estado.plano }, voz: estado.voz, relogio: estado.relogio,
  };
}

export function definir(escolha, campo, valor) {
  if (campo === 'atividade' && valor !== escolha.atividade) {
    const { voz, relogio } = escolha;
    Object.assign(escolha, novaEscolha(valor), { voz, relogio });
  } else if (campo === 'dist_m' || campo === 'ritmo') {
    const p = escolha.plano;
    const ritmo = campo === 'ritmo' ? +valor : C.ritmo(p.dist_m, p.tempoAlvo_s);
    if (campo === 'dist_m') p.dist_m = +valor;
    p.tempoAlvo_s = Math.max(1, Math.round(ritmo * p.dist_m / 1000));
  } else if (campo === 'perfil') escolha.plano.perfil = valor;
  else if (campo === 'voz') escolha.voz = !escolha.voz;
  else if (campo === 'metros' || campo === 'minutos') escolha[campo] = +valor;
  else if (campo !== 'atividade') escolha[campo] = valor;
}

export function resumo(e) {
  if (e.meta === 'plano') {
    const p = e.plano;
    return [`${C.fmtDist(p.dist_m)} em ${C.fmtTempo(p.tempoAlvo_s)}`,
      `${C.fmtRitmo(C.ritmo(p.dist_m, p.tempoAlvo_s))}/km · ${C.PERFIS[p.perfil].nome}`];
  }
  if (e.meta === 'treino') {
    const t = C.TREINOS.find(t => t.id === e.treinoId);
    const etapas = C.expandirTreino(t, C.calibrarCorrida(estado.corrida.teste).vma, C.calibrarEsteira(estado.esteira));
    const r = C.resumoTreino(etapas);
    return [t.nome, `${r.etapas} etapas · cerca de ${C.fmtTempo(r.tempo_s)}`];
  }
  if (e.meta === 'tempo') return [`${e.minutos} min`, 'Tempo em movimento'];
  return e.metros ? [C.fmtDist(e.metros), 'Meta de distância'] : ['Treino livre', 'Sem distância definida'];
}

export function aplicar(e) {
  const { atividade, fonte, voz, relogio, meta } = e;
  const origem = ['plano', 'treino'].includes(meta) ? meta : 'livre';
  Object.assign(estado, { atividade, fonte, voz, relogio, origem, metaCarreira: null });
  if (meta === 'plano') { estado.plano = { ...e.plano }; estado.modoPlano = 'prova'; }
  if (meta === 'treino') { estado.treinoId = e.treinoId; estado.modoPlano = 'treino'; }
  if (origem === 'livre' && (meta === 'tempo' || e.metros)) {
    estado.metaCarreira = { nome: `${nome(atividade)} · ${resumo(e)[0]}`,
      km: meta === 'distancia' ? e.metros / 1000 : 0, segundos: meta === 'tempo' ? e.minutos * 60 : 0 };
  }
}
