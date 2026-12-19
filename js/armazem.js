// Alive · guarda no aparelho (IndexedDB) o que não cabe no localStorage: filmagens e a cópia completa de cada corrida.
// Funciona sem internet. Clipes gravados com a sessão em andamento ficam com sessaoId 'aberta' até a corrida terminar.
const BANCO = 'alive-midia';
const ABERTA = 'aberta';
let aberto = null;

function abrir() {
  aberto ??= new Promise((ok, no) => {
    const req = globalThis.indexedDB?.open(BANCO, 1);
    if (!req) return no(new Error('Este navegador não guarda arquivos no aparelho.'));
    req.onupgradeneeded = () => {
      const bd = req.result;
      const clipes = bd.createObjectStore('clipes', { keyPath: 'id', autoIncrement: true });
      clipes.createIndex('sessaoId', 'sessaoId');
      bd.createObjectStore('corridas', { keyPath: 'id' });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => { aberto = null; no(req.error); };
  });
  return aberto;
}

// roda uma operação numa loja e devolve o resultado quando a transação termina
async function operar(loja, modo, fn) {
  const bd = await abrir();
  return new Promise((ok, no) => {
    const tx = bd.transaction(loja, modo);
    let saida;
    Promise.resolve(fn(tx.objectStore(loja))).then(v => { saida = v; });
    tx.oncomplete = () => ok(saida);
    tx.onerror = tx.onabort = () => no(tx.error || new Error('Falha ao gravar no aparelho.'));
  });
}
const pedido = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

// pede ao navegador para não apagar o que foi guardado quando o aparelho ficar sem espaço
export async function pedirPersistencia() {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}

export const guardarClipe = ({ blob, tipo, duracao = 0, sessaoId = ABERTA }) =>
  operar('clipes', 'readwrite', l => pedido(l.add({ sessaoId, criado: Date.now(), tipo: tipo || blob.type, duracao, tamanho: blob.size, blob })));

export const clipesDaSessao = sessaoId =>
  operar('clipes', 'readonly', l => pedido(l.index('sessaoId').getAll(sessaoId)));

export const obterClipe = id => operar('clipes', 'readonly', l => pedido(l.get(id)));
export const apagarClipe = id => operar('clipes', 'readwrite', l => pedido(l.delete(id)));

// a corrida terminou: os clipes gravados durante ela passam a pertencer à sessão salva
export async function vincularClipes(sessaoId, desdeMs = 0) {
  return operar('clipes', 'readwrite', async l => {
    const abertos = await pedido(l.index('sessaoId').getAll(ABERTA));
    const meus = abertos.filter(c => c.criado >= desdeMs);
    for (const c of meus) l.put({ ...c, sessaoId });
    return meus.length;
  });
}

export async function apagarDaSessao(sessaoId) {
  await operar('clipes', 'readwrite', async l => {
    const ids = await pedido(l.index('sessaoId').getAllKeys(sessaoId));
    ids.forEach(id => l.delete(id));
  });
  await operar('corridas', 'readwrite', l => pedido(l.delete(sessaoId)));
}

// clipe de uma sessão que nunca terminou (aba fechada no meio): some depois de 12 h
export const limparOrfaos = (idadeMs = 12 * 3600e3) =>
  operar('clipes', 'readwrite', async l => {
    const abertos = await pedido(l.index('sessaoId').getAll(ABERTA));
    abertos.filter(c => Date.now() - c.criado > idadeMs).forEach(c => l.delete(c.id));
  });

// cópia completa da corrida (percurso e amostras): o histórico do localStorage solta o percurso quando falta espaço
export const guardarCorrida = item => operar('corridas', 'readwrite', l => pedido(l.put(structuredClone(item))));
export const obterCorrida = id => operar('corridas', 'readonly', l => pedido(l.get(id)));
