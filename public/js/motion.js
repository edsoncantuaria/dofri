/* Sineta — movimento: só transform/opacity, respeitando prefers-reduced-motion */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { esc } = S;
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  function reduzMovimento() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* Reinicia uma animação CSS por classe (remove, força reflow, adiciona) */
  function animarClasse(el, classe) {
    if (!el) return;
    el.classList.remove(classe);
    void el.offsetWidth;
    el.classList.add(classe);
  }

  /* FLIP simples: reposiciona com transform o que continua na lista, entra o que é novo e
     faz o que saiu deslizar para fora (clone fantasma), em vez de sumir seco. */
  function flipLista(container, itemSel, idAttr, mutar) {
    const antes = new Map();
    container.querySelectorAll(itemSel).forEach(el => {
      antes.set(el.getAttribute(idAttr), { rect: el.getBoundingClientRect(), clone: el.cloneNode(true) });
    });
    mutar();
    if (reduzMovimento()) return;
    const presentes = new Set();
    container.querySelectorAll(itemSel).forEach(el => {
      const id = el.getAttribute(idAttr);
      presentes.add(id);
      const a = antes.get(id);
      if (!a) {
        el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
        return;
      }
      const r = el.getBoundingClientRect();
      const dx = a.rect.left - r.left;
      const dy = a.rect.top - r.top;
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 280, easing: EASE });
    });
    antes.forEach((a, id) => {
      if (presentes.has(id)) return;
      const g = a.clone;
      g.removeAttribute('id');
      g.setAttribute('aria-hidden', 'true');
      g.style.cssText += `;position:fixed;left:${a.rect.left}px;top:${a.rect.top}px;width:${a.rect.width}px;margin:0;pointer-events:none;z-index:50`;
      document.body.appendChild(g);
      g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(28px)' }], { duration: 240, easing: EASE })
        .onfinish = () => g.remove();
    });
  }

  /* Clone do chip que voa de um elemento até outro (ex.: lacuna → "Minhas respostas") */
  function voarChip(de, para, texto) {
    if (reduzMovimento() || !de || !para) return Promise.resolve();
    const a = de.getBoundingClientRect();
    const b = para.getBoundingClientRect();
    const chip = document.createElement('div');
    chip.className = 'chip chip-suave chip-voo';
    chip.textContent = texto;
    document.body.appendChild(chip);
    const w = chip.offsetWidth;
    const h = chip.offsetHeight;
    const x0 = a.left + 24;
    const y0 = a.top + Math.min(a.height / 2, 60) - h / 2;
    const x1 = b.left + b.width / 2 - w / 2;
    const y1 = b.top + b.height / 2 - h / 2;
    const anim = chip.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 0 },
      { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1, offset: 0.15 },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 40}px) scale(.9)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${x1}px, ${y1}px) scale(.45)`, opacity: 0.1 },
    ], { duration: 640, easing: 'cubic-bezier(.45,0,.2,1)' });
    return anim.finished.catch(() => {}).then(() => chip.remove());
  }

  /* Indicador "<Bia> digitando…" (3 pontos, 2 ciclos = 1,2 s) como balão do assistente */
  function digitando(container, bot) {
    const el = document.createElement('div');
    el.className = 'msg msg-bot anim-balao';
    el.innerHTML = `<div class="balao digitando" role="status" aria-label="${esc(bot)} digitando"><i></i><i></i><i></i></div>`;
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
    return el;
  }

  /* Dispara a animação-assinatura da sineta */
  function tocarSinetaAnimacao(el) {
    if (!el) return;
    el.classList.remove('sineta-tocando');
    void el.offsetWidth;
    el.classList.add('sineta-tocando');
  }


  Object.assign(S, { reduzMovimento, animarClasse, flipLista, voarChip, digitando, tocarSinetaAnimacao });
})(window);
