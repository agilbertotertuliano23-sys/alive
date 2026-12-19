// Alive · arquivos para levar a corrida embora: GPX (percurso com horário) e JSON (sessão completa). Sem DOM.
import { haversine } from './calc.js';

const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const TIPO_GPX = { corrida: 'running', esteira: 'running', caminhada: 'walking', ciclismo: 'cycling', natacao: 'swimming' };

export function nomeArquivo(item, ext, extra = '') {
  const d = new Date(item.data), p = n => String(n).padStart(2, '0');
  return `alive-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${item.atividade}${extra}.${ext}`;
}

// instante (s desde o início) em que a sessão chegou a `d` metros, pelas amostras [decorrido, movimento, dist]
export function tempoNaDistancia(amostras, d) {
  if (!amostras?.length) return null;
  if (d <= amostras[0][2]) return amostras[0][0];
  for (let i = 1; i < amostras.length; i++) {
    const [t0, , d0] = amostras[i - 1], [t1, , d1] = amostras[i];
    if (d1 >= d) return d1 === d0 ? t1 : t0 + (t1 - t0) * (d - d0) / (d1 - d0);
  }
  return amostras.at(-1)[0];
}

// rota = lista de trechos, trecho = lista de [lat, lon]. Cada trecho vira um <trkseg>.
// O horário de cada ponto é estimado: a posição do ponto no percurso vira distância da sessão, e a distância vira tempo.
export function gpx(item) {
  const trechos = (item.rota || []).filter(t => t.length);
  if (!trechos.length) return null;
  const r = item.resumo;
  const fim = new Date(item.data).getTime();
  const inicio = fim - r.decorrido * 1000;
  let acum = 0;
  const marcas = trechos.map(t => {
    let ant = null;
    return t.map(p => {
      if (ant) acum += haversine({ lat: ant[0], lon: ant[1] }, { lat: p[0], lon: p[1] });
      ant = p;
      return acum;
    });
  });
  const total = acum || 1;
  const quando = m => {
    const t = tempoNaDistancia(item.amostras, (m / total) * r.dist) ?? (m / total) * r.decorrido;
    return new Date(inicio + t * 1000).toISOString();
  };
  const segs = trechos.map((t, i) => `<trkseg>\n${t.map((p, j) =>
    `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${quando(marcas[i][j])}</time></trkpt>`).join('\n')}\n</trkseg>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Alive" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${esc(item.nome)}</name><time>${new Date(inicio).toISOString()}</time></metadata>
<trk><name>${esc(item.nome)}</name><type>${TIPO_GPX[item.atividade] || 'other'}</type>
${segs}
</trk>
</gpx>
`;
}

export const json = item => JSON.stringify({ app: 'Alive', formato: 1, exportadoEm: new Date().toISOString(), sessao: item }, null, 2);
