// Alive · envia a corrida (e, se pedido, as filmagens) para a pasta de análise no servidor. Sem DOM: o fetch entra por parâmetro.
import { json } from './exportar.js';

const URL_PADRAO = 'api/enviar.php';

async function pedir(fetchFn, url, campos) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) v instanceof Blob ? f.append(k, v, v.nome || 'filmagem') : f.append(k, v);
  let r;
  try { r = await fetchFn(url, { method: 'POST', body: f }); }
  catch { throw new Error('Sem conexão com o servidor.'); }
  let j = null;
  try { j = await r.json(); } catch { /* resposta que não é JSON: o servidor não tem o recebedor */ }
  if (!r.ok || !j?.ok) throw new Error(j?.msg || (r.status === 501 || r.status === 404 ? 'Este endereço não recebe envios. Use o site publicado.' : `Servidor respondeu ${r.status}.`));
  return j;
}

// clipes: [{id, blob, duracao}] vindos do armazém. Devolve {envio, enviados, falhas:[texto]}.
export async function enviarCorrida(item, clipes = [], { url = URL_PADRAO, nota = '', fetchFn = globalThis.fetch.bind(globalThis), progresso = () => {} } = {}) {
  progresso('Enviando a corrida…');
  const { envio } = await pedir(fetchFn, url, { acao: 'corrida', dados: json(item), nota });
  let enviados = 0;
  const falhas = [];
  for (const [i, c] of clipes.entries()) {
    progresso(`Enviando filmagem ${i + 1} de ${clipes.length}…`);
    try { await pedir(fetchFn, url, { acao: 'clipe', envio, video: c.blob }); enviados++; }
    catch (e) { falhas.push(`Filmagem ${i + 1}: ${e.message}`); }
  }
  return { envio, enviados, falhas };
}
