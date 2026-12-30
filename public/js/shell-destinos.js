/* Vozra — destinos da sidebar: ponto de status, menu em botão e indicador vertical deslizante */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});
  const { ico, esc } = S;
  const CHAVE_ANTERIOR = 'dofri:destino-anterior';
  const DURACAO_MS = 200;
  const EASE = 'cubic-bezier(.22, 1, .36, 1)';

  /* Ponto de status: sem número, só avisa que há algo aberto naquele destino (a contagem fica na tela do domínio) */
  const pontoHtml = i => `<span class="destino-ponto" data-nav-ponto="${i.id}" ${i.ponto.aberto ? '' : 'hidden'}><span class="sr-only">${esc(i.ponto.rotulo)}</span></span>`;

  const linkHtml = (i, ativa) => `
    <a class="destino ${ativa === i.id ? 'ativo' : ''}" href="${i.href}" data-nav="${i.id}" ${ativa === i.id ? 'aria-current="page"' : ''}>
      ${ico(i.icone)}<span>${esc(i.label)}</span>${i.ponto ? pontoHtml(i) : ''}
    </a>`;

  function destinosHtml(principais, operacao, ativa) {
    const itens = lista => lista.map(i => `<li>${linkHtml(i, ativa)}</li>`).join('');
    return `
      <li class="destino-pilula" aria-hidden="true"></li>
      ${itens(principais)}
      <li class="destino-grupo">Operação</li>
      ${itens(operacao)}`;
  }

  /* Menu em botão: abre/fecha, foco no primeiro item, setas, Esc devolve o foco e clique fora fecha */
  function ligarMenu(botao, menu, raiz) {
    const alternar = ligado => { menu.hidden = !ligado; botao.setAttribute('aria-expanded', String(ligado)); };
    botao.addEventListener('click', () => {
      alternar(menu.hidden);
      if (!menu.hidden) menu.querySelector('[role="menuitem"]').focus();
    });
    document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest(raiz)) alternar(false); });
    document.addEventListener('keydown', e => {
      if (menu.hidden) return;
      if (e.key === 'Escape') { alternar(false); botao.focus(); return; }
      if (e.key === 'Tab') { alternar(false); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const itens = [...menu.querySelectorAll('[role="menuitem"]')];
      const i = itens.indexOf(document.activeElement);
      itens[(i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length].focus();
    });
  }

  /* Indicador vertical: só transform. Entre telas (cada tela é uma página), guarda o destino anterior
     e desliza dele até o atual; sem histórico ou com movimento reduzido, assenta direto. */
  const visivel = (lista, seletor) => [...lista.querySelectorAll(seletor)].find(el => el.offsetParent !== null) || null;
  function medir(lista, el) {
    const l = lista.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { y: r.top - l.top + lista.scrollTop, h: r.height };
  }

  function assentar(pilula, m) {
    Object.assign(pilula.style, { height: `${m.h}px`, transform: `translateY(${m.y}px)` });
  }

  function deslizar(lista, pilula, de, para) {
    lista.dataset.pilula = 'anda';
    const quadros = [{ transform: `translateY(${de.y}px)` }, { transform: `translateY(${para.y}px)` }];
    const fim = () => { delete lista.dataset.pilula; };
    const anim = pilula.animate(quadros, { duration: DURACAO_MS, easing: EASE });
    anim.addEventListener('finish', fim);
    anim.addEventListener('cancel', fim);
  }

  function ligarDestinos(lista, ativa) {
    const pilula = lista.querySelector('.destino-pilula');
    const alvoDe = id => visivel(lista, `a[data-nav="${id}"]`);
    const anterior = sessionStorage.getItem(CHAVE_ANTERIOR);
    if (ativa) sessionStorage.setItem(CHAVE_ANTERIOR, ativa);
    /* Fonte carregando, volta ao desktop ou nome da assistente mudam as medidas: reassenta */
    const reassentar = new ResizeObserver(() => {
      const atual = ativa && alvoDe(ativa);
      if (!atual) return;
      lista.classList.add('com-pilula');
      assentar(pilula, medir(lista, atual));
    });
    reassentar.observe(lista);
    lista.querySelectorAll('.destino').forEach(el => reassentar.observe(el));
    const alvo = ativa && alvoDe(ativa);
    if (!alvo) return;
    lista.classList.add('com-pilula');
    const para = medir(lista, alvo);
    assentar(pilula, para);
    const origem = anterior && anterior !== ativa ? alvoDe(anterior) : null;
    if (origem && !S.reduzMovimento()) deslizar(lista, pilula, medir(lista, origem), para);
  }

  const atualizarPonto = (id, aberto) => {
    document.querySelectorAll(`[data-nav-ponto="${id}"]`).forEach(el => { el.hidden = !aberto; });
  };

  Object.assign(S, { destinosHtml, ligarDestinos, ligarMenu, atualizarPonto });
})(window);
