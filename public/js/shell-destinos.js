/* Dofri — destinos da faixa: etiquetas, menu "Mais" (destinos secundários), ponto de status e indicador deslizante */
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
      <span>${esc(i.label)}</span>${i.ponto ? pontoHtml(i) : ''}
    </a>`;

  const itemMenuHtml = (i, ativa) => `
    <a class="conta-item ${ativa === i.id ? 'ativo' : ''}" role="menuitem" href="${i.href}" ${ativa === i.id ? 'aria-current="page"' : ''}>${ico(i.icone)}<span>${esc(i.label)}</span></a>`;

  /* Secundários aparecem em linha na faixa de duas linhas e recolhem em "Mais" na faixa única (CSS decide qual) */
  function destinosHtml(principais, secundarios, ativa) {
    const dentro = secundarios.some(i => i.id === ativa);
    return `
      <li class="destino-pilula" aria-hidden="true"></li>
      ${principais.map(i => `<li>${linkHtml(i, ativa)}</li>`).join('')}
      ${secundarios.map(i => `<li class="destino-sec">${linkHtml(i, ativa)}</li>`).join('')}
      <li class="destino-mais">
        <button type="button" class="destino destino-mais-botao ${dentro ? 'ativo' : ''}" id="btn-mais-destinos" aria-haspopup="menu" aria-expanded="false" aria-controls="menu-mais-destinos" ${dentro ? 'aria-current="true"' : ''}>
          <span>Mais</span>${ico('chevron')}
        </button>
        <div class="conta-menu destino-menu" id="menu-mais-destinos" role="menu" aria-label="Mais destinos" hidden>
          ${secundarios.map(i => itemMenuHtml(i, ativa)).join('')}
        </div>
      </li>`;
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

  /* Indicador deslizante: só transform. Entre telas (cada tela é uma página), guarda o destino anterior
     e desliza dele até o atual; sem histórico ou com movimento reduzido, assenta direto. */
  const visivel = (lista, seletor) => [...lista.querySelectorAll(seletor)].find(el => el.offsetParent !== null) || null;
  /* Posição relativa à lista (o botão "Mais" vive dentro de um li posicionado, então offsetLeft não serve) */
  function medir(lista, el) {
    const l = lista.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - l.left + lista.scrollLeft, y: r.top - l.top + lista.scrollTop, w: r.width, h: r.height };
  }

  function assentar(pilula, m) {
    Object.assign(pilula.style, { width: `${m.w}px`, height: `${m.h}px`, top: `${m.y}px`, transform: `translateX(${m.x}px)` });
  }

  function deslizar(lista, pilula, origem, de, para) {
    lista.dataset.pilula = 'anda';
    origem.classList.add('pilula-sai');
    const quadros = [
      { transform: `translateX(${de.x}px) scaleX(${de.w / para.w})` },
      { transform: `translateX(${para.x}px) scaleX(1)` },
    ];
    const fim = () => { delete lista.dataset.pilula; origem.classList.remove('pilula-sai'); };
    const anim = pilula.animate(quadros, { duration: DURACAO_MS, easing: EASE });
    anim.addEventListener('finish', fim);
    anim.addEventListener('cancel', fim);
  }

  function ligarPilula(lista, ativa, idsMais) {
    const pilula = lista.querySelector('.destino-pilula');
    const alvoDe = id => visivel(lista, `a[data-nav="${id}"]`) || (idsMais.includes(id) ? visivel(lista, '.destino-mais-botao') : null);
    const alvo = ativa && alvoDe(ativa);
    if (!alvo) return;
    lista.classList.add('com-pilula');
    const para = medir(lista, alvo);
    assentar(pilula, para);
    const anterior = sessionStorage.getItem(CHAVE_ANTERIOR);
    sessionStorage.setItem(CHAVE_ANTERIOR, ativa);
    const origem = anterior && anterior !== ativa ? alvoDe(anterior) : null;
    if (origem && origem !== alvo && !S.reduzMovimento()) deslizar(lista, pilula, origem, medir(lista, origem), para);
    /* Fonte carregando, troca de faixa (breakpoint) ou nome da assistente mudam as medidas: reassenta */
    const reassentar = new ResizeObserver(() => { const atual = alvoDe(ativa); if (atual) assentar(pilula, medir(lista, atual)); });
    reassentar.observe(lista);
    lista.querySelectorAll('.destino').forEach(el => reassentar.observe(el));
  }

  function ligarDestinos(lista, ativa, idsMais) {
    ligarMenu(lista.querySelector('#btn-mais-destinos'), lista.querySelector('#menu-mais-destinos'), '.destino-mais');
    ligarPilula(lista, ativa, idsMais);
  }

  const atualizarPonto = (id, aberto) => {
    document.querySelectorAll(`[data-nav-ponto="${id}"]`).forEach(el => { el.hidden = !aberto; });
  };

  Object.assign(S, { destinosHtml, ligarDestinos, ligarMenu, atualizarPonto });
})(window);
