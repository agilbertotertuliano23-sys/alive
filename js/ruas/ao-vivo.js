// Alive · durante a corrida: em que rua está, em que povoado e qual rota conhecida está fazendo
import { criarGrafo } from './grafo.js';
import * as I from './identificar.js';
import { CIDADE } from '../cidade.js';

let base;   // { grafo, lugares, rotas }, carregado uma vez
export function carregar() {
  base ??= fetch('assets/regiao/ruas.json').then(r => r.json()).then(d => ({
    grafo: criarGrafo(d), lugares: d.lugares, rotas: [{ nome: 'Circuito da cidade', pontos: CIDADE.circuito }, ...d.rotas],
  })).catch(e => { base = null; throw e; });
  return base;
}

let estado = vazio();
function vazio() { return { mapa: null, segmentos: [], quebrar: true, rua: null, texto: '', rota: null, anunciar: '', ditas: new Set(), n: 0 }; }

export function zerar() {
  const atual = (estado = vazio());
  carregar().then(m => { if (estado === atual) atual.mapa = m; }).catch(() => {});
}

export function interromper() { estado.quebrar = true; }

export function ponto(lat, lon) {
  if (estado.quebrar) { estado.segmentos.push([]); estado.quebrar = false; }
  estado.segmentos.at(-1).push([lat, lon]);
  const m = estado.mapa;
  if (!m) return;
  const [x, z] = m.grafo.xz(lat, lon);
  const h = m.grafo.perto(x, z, 35, estado.rua);
  estado.rua = h?.nome ?? null;
  const onde = h ? `${I.nomeDaVia(h.nome, h.classe)} · ${I.lugarEm(m.lugares, x, z)}` : 'Fora das ruas mapeadas';
  if (estado.n++ % 8 === 0) {
    estado.rota = I.reconhecer(m.grafo, m.rotas, estado.segmentos);
    if (estado.rota && estado.rota.feito >= 0.2 && !estado.ditas.has(estado.rota.nome)) {
      estado.ditas.add(estado.rota.nome);
      estado.anunciar = `Rota identificada: ${estado.rota.nome.replace('→', 'para')}.`;
    }
  }
  estado.texto = estado.rota ? `${onde} — ${estado.rota.nome} ${Math.round(estado.rota.feito * 100)}%` : onde;
}

export const texto = () => estado.texto;

// frase para a voz, uma vez por rota
export function anuncio() {
  const t = estado.anunciar;
  estado.anunciar = '';
  return t;
}
