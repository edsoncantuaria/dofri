/* Sineta — efeitos de página: scroll reversível, filtros rolando, fade de rolagem */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  /* Scroll reversível (landing) */
  function initScrollReversivel() {
    const els = document.querySelectorAll('.revelar');
    if (!els.length) return;
    // Sem movimento reduzido nem IntersectionObserver: conteúdo sempre visível (a classe "js" não é ligada).
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('js');
    // O que já está na viewport ou acima dela nasce visível; só o que vem abaixo espera o scroll.
    els.forEach(el => {
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('visivel');
    });
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        entry.target.classList.toggle('visivel', entry.isIntersecting || entry.boundingClientRect.top < 0);
      });
    }, { threshold: 0.12 });
    els.forEach(el => io.observe(el));
    // Salto de scroll (âncora, fim da página) pode passar direto por um bloco sem o observer disparar:
    // tudo que ficou acima da viewport volta a ser visível.
    let agendado = false;
    window.addEventListener('scroll', () => {
      if (agendado) return;
      agendado = true;
      requestAnimationFrame(() => {
        agendado = false;
        els.forEach(el => { if (el.getBoundingClientRect().bottom < 0) el.classList.add('visivel'); });
      });
    }, { passive: true });
  }

  /* Filtros em pílulas rolam na horizontal no mobile: fade só na borda que ainda tem conteúdo */
  function initFiltrosRolagem() {
    document.querySelectorAll('.filtros-bar').forEach(bar => {
      const atualizar = () => {
        const max = bar.scrollWidth - bar.clientWidth;
        bar.classList.toggle('fade-esq', bar.scrollLeft > 4);
        bar.classList.toggle('fade-dir', bar.scrollLeft < max - 4);
      };
      bar.addEventListener('scroll', atualizar, { passive: true });
      window.addEventListener('resize', atualizar);
      new MutationObserver(atualizar).observe(bar, { childList: true });
      atualizar();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    S.initPopovers();
    initScrollReversivel();
    initFiltrosRolagem();
  });

  /* Fade nas bordas de uma área rolável: topo quando há conteúdo acima, base quando há abaixo */
  function ligarFadeRolagem(el) {
    if (!el) return;
    el.setAttribute('data-fade-rolagem', '');
    const atualizar = () => {
      el.classList.toggle('fade-topo', el.scrollTop > 4);
      el.classList.toggle('fade-base', el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    };
    if (!el._fadeLigado) {
      el._fadeLigado = true;
      el.addEventListener('scroll', atualizar, { passive: true });
      new MutationObserver(atualizar).observe(el, { childList: true, subtree: true });
      window.addEventListener('resize', atualizar);
    }
    atualizar();
  }


  Object.assign(S, { ligarFadeRolagem });
})(window);
