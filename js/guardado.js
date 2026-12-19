// Alive · cartão "Guardado neste aparelho" na tela da sessão: baixar a corrida e rever, baixar ou apagar as filmagens.
import * as A from './armazem.js';
import { gpx, json, nomeArquivo } from './exportar.js';
import { enviarCorrida } from './enviar.js';

const mb = n => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const dur = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export const htmlGuardado = h => `
  <div class="cartao" data-guardado>
    <h2>Guardado neste aparelho</h2>
    <p class="nota">A corrida e as filmagens ficam salvas aqui, mesmo sem internet. Baixe para levar para outro aparelho.</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px">
      <button class="btn" type="button" data-baixar="json">Baixar corrida (.json)</button>
      ${h.rota ? '<button class="btn" type="button" data-baixar="gpx">Baixar percurso (.gpx)</button>' : ''}
      <button class="btn" type="button" data-enviar>Enviar para análise</button>
    </div>
    <div data-clipes style="margin-top:12px"><span class="nota">Procurando filmagens…</span></div>
    <p class="nota" data-aviso hidden></p>
  </div>`;

function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function ligarGuardado(raiz, h) {
  if (!raiz) return;
  const avisar = txt => { const p = raiz.querySelector('[data-aviso]'); p.textContent = txt; p.hidden = !txt; };
  const caixa = raiz.querySelector('[data-clipes]');
  let abertos = [];

  async function listar() {
    abertos.forEach(u => URL.revokeObjectURL(u)); abertos = [];
    let clipes = [];
    try { clipes = await A.clipesDaSessao(h.id); } catch { caixa.innerHTML = '<span class="nota">Este navegador não guarda filmagens no aparelho.</span>'; return; }
    clipes.sort((a, b) => a.criado - b.criado);
    caixa.innerHTML = clipes.length ? clipes.map((c, i) => `
      <div data-clipe="${c.id}" style="padding:8px 0;border-top:1px solid #ffffff18">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
          <b>Filmagem ${i + 1}</b><span class="nota">${dur(c.duracao)} · ${mb(c.tamanho)}</span>
          <button class="chip" type="button" data-ver>Assistir</button>
          <button class="chip" type="button" data-baixar-clipe>Baixar</button>
          <button class="perigo-suave" type="button" data-apagar-clipe>Apagar</button>
        </div>
      </div>`).join('') : '<span class="nota">Nenhuma filmagem nesta corrida. Na câmera, use ● Gravar durante a corrida.</span>';
  }

  raiz.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    try {
      if (b.hasAttribute('data-enviar')) {
        // o envio leva o percurso GPS e as filmagens: só segue no segundo toque
        if (b.dataset.armado !== '1') {
          b.dataset.armado = '1'; b.textContent = 'Enviar percurso e filmagens? Toque de novo';
          return avisar('Será enviado para o servidor do app: dados da corrida, percurso GPS e as filmagens desta sessão.');
        }
        b.disabled = true;
        try {
          const completo = (await A.obterCorrida(h.id).catch(() => null)) || h;
          const clipes = await A.clipesDaSessao(h.id).catch(() => []);
          const r = await enviarCorrida(completo, clipes, { progresso: avisar });
          avisar(`Enviado. Código: ${r.envio} · ${r.enviados} de ${clipes.length} filmagem(ns)` + (r.falhas.length ? ' · ' + r.falhas.join(' · ') : '') + '. Passe o código para quem vai analisar.');
          b.textContent = 'Enviado ✓';
        } catch (e) {
          avisar('Não enviou: ' + e.message);
          b.disabled = false; b.dataset.armado = ''; b.textContent = 'Enviar para análise';
        }
        return;
      }
      if (b.dataset.baixar) {
        const completo = (await A.obterCorrida(h.id).catch(() => null)) || h;   // a cópia do aparelho tem o percurso inteiro
        if (b.dataset.baixar === 'json') baixar(nomeArquivo(completo, 'json'), json(completo), 'application/json');
        else {
          const xml = gpx(completo);
          if (!xml) return avisar('Esta corrida não tem percurso GPS.');
          baixar(nomeArquivo(completo, 'gpx'), xml, 'application/gpx+xml');
        }
        return avisar('');
      }
      const linha = b.closest('[data-clipe]');
      if (!linha) return;
      const id = Number(linha.dataset.clipe);
      if (b.hasAttribute('data-apagar-clipe')) {
        if (b.dataset.armado !== '1') { b.dataset.armado = '1'; b.textContent = 'Apagar de vez?'; return; }
        await A.apagarClipe(id);
        return listar();
      }
      const clipe = await A.obterClipe(id);
      if (!clipe) return avisar('Filmagem não encontrada.');
      if (b.hasAttribute('data-baixar-clipe')) {
        baixar(nomeArquivo(h, clipe.tipo.includes('mp4') ? 'mp4' : 'webm', `-filmagem-${id}`), clipe.blob);
      } else if (b.hasAttribute('data-ver')) {
        let v = linha.querySelector('video');
        if (v) { v.pause(); URL.revokeObjectURL(v.src); v.remove(); b.textContent = 'Assistir'; return; }
        v = document.createElement('video');
        v.controls = true; v.playsInline = true; v.style.cssText = 'width:100%;max-width:320px;margin-top:8px;border-radius:12px;display:block';
        v.src = URL.createObjectURL(clipe.blob); abertos.push(v.src);
        linha.append(v); v.play().catch(() => {}); b.textContent = 'Fechar';
      }
      avisar('');
    } catch (e) { avisar('Não deu certo: ' + (e?.message || 'erro desconhecido')); }
  });
  await listar();
}
