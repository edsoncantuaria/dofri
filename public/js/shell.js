/* Vozra — casca do app: sidebar no desktop (marca, busca, destinos, conta), cabeçalho e barra inferior no celular, ponto de status */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});
  const { ico, esc, api } = S;
  let sessao = null;

  async function carregarSessao(forcar) {
    if (!sessao || forcar) sessao = await api.get('/sessao');
    return sessao;
  }

  const nomeAssistente = () => (sessao ? sessao.assistente.nome : 'Bia');

  function aplicarNomeAssistente() {
    const nome = sessao ? sessao.assistente.nome : 'Bia';
    document.querySelectorAll('[data-assistente-nome]').forEach(el => { el.textContent = nome; });
  }

  const marcaHtml = href => `<a class="marca" href="${href}" aria-label="Vozra — conversas"><img class="marca-img" src="/favicon.svg" alt="" width="30" height="30"><span>Vozra</span></a>`;

  function contaHtml(s, ativa) {
    const noPlano = ativa === 'plano';
    const inicial = esc((s.negocio.nome || '?').trim().charAt(0).toUpperCase());
    return `
      <div class="conta">
        <button type="button" class="conta-botao" id="btn-conta" aria-haspopup="menu" aria-expanded="false" aria-controls="conta-menu" aria-label="Conta de ${esc(s.negocio.nome)}">
          <span class="conta-inicial" aria-hidden="true">${inicial}</span><span class="conta-nome" data-dica="${esc(s.negocio.nome)}">${esc(s.negocio.nome)}</span>
        </button>
        <div class="conta-menu" id="conta-menu" role="menu" hidden>
          <div class="conta-menu-cab"><strong>${esc(s.negocio.nome)}</strong><span>${esc(s.usuario.nome)} · ${esc(s.assistente.nome)} ativa</span></div>
          <a class="conta-item ${noPlano ? 'ativo' : ''}" role="menuitem" href="plano.html" ${noPlano ? 'aria-current="page"' : ''}>${ico('plano')}<span>Plano e pagamento</span></a>
          <a class="conta-item" role="menuitem" href="estados.html">${ico('estados')}<span>Status do sistema</span></a>
          <a class="conta-item" role="menuitem" href="index.html">${ico('casa')}<span>Página inicial</span></a>
          <button type="button" class="conta-item" role="menuitem" data-sair>${ico('sair')}<span>Sair</span></button>
        </div>
      </div>`;
  }

  /* A ordem no DOM é a ordem visual da sidebar; no celular o CSS reposiciona por áreas de grade */
  function faixaHtml(s, ativa, principais, operacao) {
    const demo = s.negocio.demo ? '<span class="selo-demo" tabindex="0" data-dica="Todos os dados deste negócio são fictícios">Demonstração</span>' : '';
    return `
      ${marcaHtml('/conversas.html')}
      <form class="faixa-busca" role="search" id="form-busca">
        ${ico('search')}
        <label for="busca" class="sr-only">Buscar conversa ou cliente</label>
        <input id="busca" name="busca" type="search" placeholder="Buscar conversa ou cliente" autocomplete="off" maxlength="80">
      </form>
      <div class="faixa-cta" id="faixa-cta"></div>
      <nav class="faixa-nav" aria-label="Menu principal"><ul class="faixa-destinos" id="faixa-destinos">${S.destinosHtml(principais, operacao, ativa)}</ul></nav>
      <div class="faixa-rodape">${demo}${contaHtml(s, ativa)}</div>`;
  }

  function folhaMaisHtml(s, ativa) {
    const bot = esc(s.assistente.nome);
    const link = (id, href, icone, texto) => `<a class="folha-link ${ativa === id ? 'ativo' : ''}" href="${href}">${ico(icone)}<span>${texto}</span></a>`;
    return `
      <div class="mobile-sheet-painel" role="dialog" aria-label="Mais páginas">
        <div class="folha-topo">
          <strong>${esc(s.negocio.nome)}</strong>
          <button type="button" class="btn-menu-mobile" id="btn-fechar-mais" aria-label="Fechar menu">${ico('close')}</button>
        </div>
        ${link('testar', 'testar.html', 'testar', `Testar ${bot}`)}
        ${link('assistente', 'assistente.html', 'assistente', `A ${bot}`)}
        ${link('relatorios', 'relatorios.html', 'chart', 'Relatórios')}
        ${link('estados', 'estados.html', 'estados', 'Status do sistema')}
        <button type="button" class="folha-link" data-sair>${ico('sair')}<span>Sair</span></button>
      </div>`;
  }

  function ligarFolhaMais() {
    const sheet = document.getElementById('mobile-sheet');
    const abrir = document.getElementById('btn-abrir-mais');
    const alternar = ligado => { sheet.hidden = !ligado; abrir.setAttribute('aria-expanded', String(ligado)); };
    abrir.addEventListener('click', () => alternar(sheet.hidden));
    sheet.querySelector('#btn-fechar-mais').addEventListener('click', () => alternar(false));
    sheet.addEventListener('click', e => { if (e.target === sheet) alternar(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { alternar(false); abrir.focus(); } });
  }

  const ligarConta = () => S.ligarMenu(document.getElementById('btn-conta'), document.getElementById('conta-menu'), '.conta');

  /* Faísca de clique no CTA: seis traços saem do ponto do clique */
  function faisca(el, ev) {
    if (S.reduzMovimento()) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement('span');
    f.className = 'faisca';
    f.style.left = `${(ev.clientX || r.left + r.width / 2) - r.left}px`;
    f.style.top = `${(ev.clientY || r.top + r.height / 2) - r.top}px`;
    f.innerHTML = Array.from({ length: 6 }, (_, i) => `<i style="--ang:${i * 60}deg;--atraso:${i % 2 ? 30 : 0}ms"></i>`).join('');
    el.append(f);
    setTimeout(() => f.remove(), 560);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.btn-primario');
    if (b && !b.disabled) faisca(b, e);
  });

  /* CTA contextual: um primário por tela (verbo + objeto). No desktop o #faixa-cta vai para o topo
     direito da área principal; no celular volta para o cabeçalho. */
  const telaLarga = global.matchMedia('(min-width: 960px)');
  function posicionarCta() {
    const slot = document.getElementById('faixa-cta');
    const faixa = document.getElementById('app-faixa');
    const main = document.querySelector('.app-main');
    if (!slot || !faixa || !main) return;
    if (telaLarga.matches) main.prepend(slot);
    else faixa.insertBefore(slot, faixa.querySelector('.faixa-nav'));
  }
  /* A largura do CTA vira recuo no cabeçalho da página, para nada ficar por baixo dele */
  const medidorCta = new ResizeObserver(([e]) => {
    const main = e.target.closest('.app-main');
    if (main) main.style.setProperty('--cta-w', `${Math.ceil(e.target.getBoundingClientRect().width)}px`);
  });
  telaLarga.addEventListener('change', posicionarCta);
  let ctaAtual = null;
  function definirCta(cta) {
    ctaAtual = cta;
    const { id, rotulo, href, aoClicar, icone } = cta;
    const slot = document.getElementById('faixa-cta');
    if (!slot) return null;
    const miolo = `${icone ? ico(icone) : ''}<span>${esc(rotulo)}</span>`;
    slot.innerHTML = href
      ? `<a class="btn btn-primario" ${id ? `id="${id}"` : ''} href="${esc(href)}">${miolo}</a>`
      : `<button type="button" class="btn btn-primario" ${id ? `id="${id}"` : ''}>${miolo}</button>`;
    const el = slot.firstElementChild;
    if (aoClicar) el.addEventListener('click', aoClicar);
    return el;
  }

  function ligarBusca() {
    const form = document.getElementById('form-busca');
    const campo = document.getElementById('busca');
    const noConversas = !!document.getElementById('conv-lista');
    const termo = new URLSearchParams(location.search).get('busca');
    if (termo && noConversas) campo.value = termo;
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (noConversas) return;
      const q = campo.value.trim();
      location.href = `conversas.html${q ? `?busca=${encodeURIComponent(q)}` : ''}`;
    });
  }

  async function montarShell(ativa) {
    const s = await carregarSessao();
    const t = s.totais;
    const bot = s.assistente.nome;
    const principais = [
      { id: 'conversas', href: 'conversas.html', label: 'Conversas', icone: 'chat' },
      { id: 'respostas', href: 'respostas.html', label: 'Respostas', icone: 'book' },
      { id: 'lacunas', href: 'lacunas.html', label: 'Lacunas', icone: 'lacuna', ponto: { aberto: t.lacunasAbertas > 0, rotulo: 'com lacunas abertas' } },
    ];
    const operacao = [
      { id: 'testar', href: 'testar.html', label: `Testar ${bot}`, icone: 'testar' },
      { id: 'assistente', href: 'assistente.html', label: `A ${bot}`, icone: 'assistente' },
      { id: 'relatorios', href: 'relatorios.html', label: 'Relatórios', icone: 'chart' },
    ];
    const slotAntigo = document.getElementById('faixa-cta');
    if (slotAntigo) slotAntigo.remove();
    document.getElementById('app-faixa').innerHTML = faixaHtml(s, ativa, principais, operacao);
    posicionarCta();
    medidorCta.observe(document.getElementById('faixa-cta'));
    const rapidos = [
      { id: 'conversas', href: 'conversas.html', label: 'Conversas', icon: 'chat' },
      { id: 'respostas', href: 'respostas.html', label: 'Respostas', icon: 'book' },
      { id: 'lacunas', href: 'lacunas.html', label: 'Lacunas', icon: 'lacuna', ponto: { aberto: t.lacunasAbertas > 0, rotulo: 'com lacunas abertas' } },
    ];
    document.getElementById('app-mobile-nav').innerHTML = rapidos.map(i => `
      <a href="${i.href}" data-nav="${i.id}" class="${ativa === i.id ? 'ativo' : ''}" ${ativa === i.id ? 'aria-current="page"' : ''}>
        ${ico(i.icon)}<span>${esc(i.label)}</span>
        ${i.ponto ? `<span class="m-ponto" data-nav-ponto="${i.id}" ${i.ponto.aberto ? '' : 'hidden'}><span class="sr-only">${esc(i.ponto.rotulo)}</span></span>` : ''}
      </a>`).join('') + `<button type="button" id="btn-abrir-mais" aria-expanded="false" aria-controls="mobile-sheet">${ico('menu')}<span>Mais</span></button>`;
    const antiga = document.getElementById('mobile-sheet');
    if (antiga) antiga.remove();
    const sheet = document.createElement('div');
    sheet.id = 'mobile-sheet';
    sheet.className = 'mobile-sheet';
    sheet.hidden = true;
    sheet.innerHTML = folhaMaisHtml(s, ativa);
    document.body.appendChild(sheet);
    ligarFolhaMais();
    ligarConta();
    ligarBusca();
    S.ligarDestinos(document.getElementById('faixa-destinos'), ativa);
    document.querySelectorAll('[data-sair]').forEach(b => b.addEventListener('click', async () => {
      await api.post('/auth/sair');
      location.href = '/entrar.html';
    }));
    aplicarNomeAssistente();
    if (ctaAtual) definirCta(ctaAtual);
    return s;
  }

  /* Ponto de status da navegação: aparece com lacuna aberta e some quando zera (sem número, sem pulso) */
  async function atualizarPontoNav() {
    const s = await carregarSessao(true);
    S.atualizarPonto('lacunas', s.totais.lacunasAbertas > 0);
    aplicarNomeAssistente();
    return s;
  }

  Object.assign(S, { montarShell, atualizarPontoNav, carregarSessao, aplicarNomeAssistente, nomeAssistente, definirCta, faisca });
})(window);
