// O mapa vetorial continua acessível sem WebGL e enquanto o motor 3D carrega.
const desenhos={
  mais:'M5 12h14M12 5v14', menos:'M5 12h14',
  girar:'M3 11a9 9 0 1 1 3 8M3 4v7h7',
  centralizar:'M12 2v4m0 12v4M2 12h4m12 0h4M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M12 11v2',
  play:'M7 4l12 8-12 8Z',
};
const botao=(id,rot)=>`<button type="button" data-cam="${id}" title="${rot}" aria-label="${rot}"${id==='play'?' aria-pressed="false"':''}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${desenhos[id]}"/></svg>${id==='play'?'<span>Percorrer</span>':''}</button>`;

export function visor(dados,n,atleta) {
  const config={n,atleta,previa:dados.previa,modelo:dados.modelo,
    semanas:dados.semanas.map(s=>({n:s.n,fase:s.fase,sessoes:s.sessoes.map(a=>({feita:!!a.feita}))}))};
  return `<alive-cidade data-config='${JSON.stringify(config)}' aria-label="Maquete 3D da carreira">
    <div class="cidade-controles">
      ${botao('mais','Aproximar')}${botao('menos','Afastar')}${botao('girar','Girar mapa')}${botao('centralizar','Centralizar mapa')}
    </div>
    ${botao('play','Percorrer a rota')}
    <progress hidden max="1" aria-label="Demonstração do percurso"></progress>
  </alive-cidade>`;
}

if(globalThis.customElements && globalThis.IntersectionObserver) {
  customElements.define('alive-cidade',class extends HTMLElement {
    connectedCallback(){
      this.observador=new IntersectionObserver(async entradas=>{
        const item=entradas.at(-1);
        this.visivel=item.isIntersecting && this.isConnected;
        if(!this.visivel) return this.soltar();
        try {
          const {montar}=await import('./visor.js');
          if(this.isConnected && this.visivel && !this.limpar)
            this.limpar=montar(this,JSON.parse(this.dataset.config));
        } catch(erro) {
          this.soltar();
          this.observador.disconnect();
          console.warn('Mapa vetorial em uso.',erro);
        }
      });
      this.observador.observe(this);
    }
    soltar(){
      this.limpar?.();
      this.limpar=null;
    }
    disconnectedCallback(){
      this.observador.disconnect();
      this.soltar();
    }
  });
}
