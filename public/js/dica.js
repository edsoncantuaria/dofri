/* Dofri — dica própria (tooltip): aparece com ponteiro ou foco de teclado, some com Esc e nunca usa o title nativo.
   Uso: data-dica="texto" no elemento; se não for focável por natureza, acrescente tabindex="0". */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});
  const ATRASO_PONTEIRO_MS = 350;
  const ID = 'dica-flutuante';
  let caixa = null;
  let alvo = null;
  let espera = 0;

  function posicionar(el) {
    const r = el.getBoundingClientRect();
    const largura = caixa.offsetWidth;
    caixa.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - largura / 2, innerWidth - largura - 8))}px`;
    const abaixo = r.bottom + 6 + caixa.offsetHeight <= innerHeight;
    caixa.style.top = `${abaixo ? r.bottom + 6 : Math.max(8, r.top - caixa.offsetHeight - 6)}px`;
  }

  function mostrar(el) {
    esconder();
    caixa = document.createElement('div');
    caixa.id = ID;
    caixa.className = 'dica';
    caixa.setAttribute('role', 'tooltip');
    caixa.textContent = el.dataset.dica;
    document.body.append(caixa);
    posicionar(el);
    alvo = el;
    if (el.getAttribute('aria-label') !== el.dataset.dica) el.setAttribute('aria-describedby', ID);
  }

  function esconder() {
    clearTimeout(espera);
    if (alvo) alvo.removeAttribute('aria-describedby');
    if (caixa) caixa.remove();
    caixa = null;
    alvo = null;
  }

  const dono = e => (e.target instanceof Element ? e.target.closest('[data-dica]') : null);

  document.addEventListener('pointerover', e => {
    const el = dono(e);
    if (!el || el === alvo || e.pointerType === 'touch') return;
    clearTimeout(espera);
    espera = setTimeout(() => mostrar(el), ATRASO_PONTEIRO_MS);
  });
  document.addEventListener('pointerout', e => {
    const el = dono(e);
    if (el && !el.contains(e.relatedTarget)) esconder();
  });
  document.addEventListener('focusin', e => {
    const el = dono(e);
    if (el && el.matches(':focus-visible')) mostrar(el);
  });
  document.addEventListener('focusout', esconder);
  document.addEventListener('pointerdown', esconder);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') esconder(); });
  addEventListener('scroll', esconder, true);

  S.esconderDica = esconder;
})(window);
