// Enviar a corrida: primeiro a corrida, depois cada filmagem com o código recebido; falha de uma filmagem não derruba o envio.
import assert from 'node:assert/strict';
import { enviarCorrida } from '../js/enviar.js';

const item = { id: 'abc', data: '2026-12-19T13:00:00.000Z', atividade: 'corrida', nome: 'x', resumo: { dist: 1000, decorrido: 300 }, amostras: [], rota: null };
const blob = n => new Blob([new Uint8Array(n)], { type: 'video/webm' });
const resp = (status, corpo) => ({ ok: status < 300, status, json: async () => { if (corpo === undefined) throw new Error('sem json'); return corpo; } });

// 1) caminho feliz: 1 pedido de corrida + 2 de filmagem, todos no mesmo envio
{
  const chamadas = [], msgs = [];
  const fetchFn = async (url, op) => {
    const f = op.body; chamadas.push({ url, acao: f.get('acao'), envio: f.get('envio'), video: f.get('video')?.size });
    return resp(200, { ok: true, envio: '20261219-130000-abcd1234' });
  };
  const r = await enviarCorrida(item, [{ blob: blob(10) }, { blob: blob(20) }], { fetchFn, progresso: m => msgs.push(m) });
  assert.equal(r.envio, '20261219-130000-abcd1234');
  assert.equal(r.enviados, 2);
  assert.deepEqual(r.falhas, []);
  assert.deepEqual(chamadas.map(c => c.acao), ['corrida', 'clipe', 'clipe']);
  assert.ok(chamadas.slice(1).every(c => c.envio === '20261219-130000-abcd1234'));
  assert.deepEqual(chamadas.slice(1).map(c => c.video), [10, 20]);
  assert.ok(chamadas.every(c => c.url === 'api/enviar.php'));
  assert.equal(msgs.length, 3);
}

// 2) o conteúdo enviado é o arquivo da corrida (app Alive, formato 1)
{
  let dados;
  await enviarCorrida(item, [], { fetchFn: async (u, op) => { dados = JSON.parse(op.body.get('dados')); return resp(200, { ok: true, envio: 'e' }); } });
  assert.equal(dados.app, 'Alive');
  assert.equal(dados.sessao.id, 'abc');
}

// 3) uma filmagem recusada vira falha, as outras seguem
{
  let n = 0;
  const fetchFn = async (u, op) => op.body.get('acao') === 'corrida' ? resp(200, { ok: true, envio: 'e' })
    : (++n === 1 ? resp(413, { ok: false, msg: 'Filmagem grande demais.' }) : resp(200, { ok: true }));
  const r = await enviarCorrida(item, [{ blob: blob(5) }, { blob: blob(5) }], { fetchFn });
  assert.equal(r.enviados, 1);
  assert.equal(r.falhas.length, 1);
  assert.match(r.falhas[0], /Filmagem 1: Filmagem grande demais/);
}

// 4) corrida recusada ou servidor sem recebedor: erro claro, nenhuma filmagem enviada
await assert.rejects(enviarCorrida(item, [{ blob: blob(5) }], { fetchFn: async () => resp(422, { ok: false, msg: 'Arquivo de corrida inválido.' }) }), /inválido/);
await assert.rejects(enviarCorrida(item, [], { fetchFn: async () => resp(501, undefined) }), /não recebe envios/);
await assert.rejects(enviarCorrida(item, [], { fetchFn: async () => { throw new TypeError('rede'); } }), /Sem conexão/);

console.log('enviar: ok');
