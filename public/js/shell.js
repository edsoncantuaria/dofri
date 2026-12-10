/* Sineta — shell do app: sidebar desktop, topo e barra inferior mobile, contadores da navegação */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { ico, esc, api, animarClasse } = S;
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

  function marcaHtml(href, mini) {
    return `<a class="marca" href="${href}"${mini ? ' style="font-size:1.25rem;"' : ''}>
      <span class="marca-badge"${mini ? ' style="width:32px;height:32px;"' : ''}>${ico('sineta')}</span><span>Sineta</span></a>`;
  }

  function linksHtml(itens, ativa, classe) {
    return itens.map(item => `
      <li><a class="${classe} ${ativa === item.id ? 'ativo' : ''}" href="${item.href}" data-nav="${item.id}" ${ativa === item.id ? 'aria-current="page"' : ''}>
        <span class="nav-link-esq">${ico(item.icon)}<span>${esc(item.label)}</span></span>
        ${item.badge != null ? `<span class="nav-contador" data-nav-badge="${item.id}" ${item.badge > 0 ? '' : 'hidden'}>${item.badge}</span>` : ''}
      </a></li>`).join('');
  }

  function sidebarHtml(s, ativa, itens) {
    const rotuloDemo = s.negocio.demo ? '<span class="selo-demo" title="Todos os dados deste negócio são fictícios">Dados de demonstração</span>' : '';
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">${marcaHtml('/index.html')}</div>
      <div class="sidebar-negocio">
        <span class="sidebar-negocio-nome">${esc(s.negocio.nome)}</span>
        <span class="sidebar-negocio-meta">${esc(s.assistente.nome)} ativa</span>
        ${rotuloDemo}
      </div>
      <nav aria-label="Menu principal"><ul class="nav-lista">${linksHtml(itens, ativa, 'nav-link')}</ul></nav>
      <div class="sidebar-rodape">
        <a class="nav-link nav-link-discreto ${ativa === 'estados' ? 'ativo' : ''}" href="estados.html"><span class="nav-link-esq">${ico('estados')}<span>Status do sistema</span></span></a>
        <a class="nav-link nav-link-discreto" href="index.html"><span class="nav-link-esq">${ico('sineta')}<span>Página inicial</span></span></a>
        <button type="button" class="nav-link nav-link-discreto nav-sair" data-sair><span class="nav-link-esq">${ico('arrow')}<span>Sair (${esc(s.usuario.nome)})</span></span></button>
      </div>`;
  }

  function folhaMaisHtml(s, ativa) {
    const bot = esc(s.assistente.nome);
    const link = (id, href, icone, texto) => `<a class="nav-link ${ativa === id ? 'ativo' : ''}" href="${href}"><span class="nav-link-esq">${ico(icone)}<span>${texto}</span></span></a>`;
    return `
      <div class="mobile-sheet-painel" role="dialog" aria-label="Mais páginas">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="font-family:var(--font-display);">${esc(s.negocio.nome)}</strong>
          <button type="button" class="btn-menu-mobile" id="btn-fechar-mais" aria-label="Fechar menu">${ico('close')}</button>
        </div>
        ${link('testar', 'testar.html', 'testar', `Testar ${bot}`)}
        ${link('assistente', 'assistente.html', 'assistente', `A ${bot}`)}
        ${link('relatorios', 'relatorios.html', 'chart', 'Relatórios')}
        ${link('plano', 'plano.html', 'plano', 'Plano e pagamento')}
        ${link('estados', 'estados.html', 'estados', 'Status do sistema')}
        <button type="button" class="nav-link nav-link-discreto nav-sair" data-sair><span class="nav-link-esq">${ico('arrow')}<span>Sair</span></span></button>
      </div>`;
  }

  function ligarFolhaMais() {
    const sheet = document.getElementById('mobile-sheet');
    const abrir = document.getElementById('btn-abrir-mais');
    const alternar = ligado => { sheet.hidden = !ligado; abrir.setAttribute('aria-expanded', String(ligado)); };
    abrir.addEventListener('click', () => alternar(sheet.hidden));
    sheet.querySelector('#btn-fechar-mais').addEventListener('click', () => alternar(false));
    sheet.addEventListener('click', e => { if (e.target === sheet) alternar(false); });
  }

  async function montarShell(ativa) {
    const s = await carregarSessao();
    const t = s.totais;
    const bot = s.assistente.nome;
    const principais = [
      { id: 'conversas', href: 'conversas.html', label: 'Conversas', icon: 'chat', badge: t.filaSineta },
      { id: 'respostas', href: 'respostas.html', label: 'Minhas respostas', icon: 'book' },
      { id: 'lacunas', href: 'lacunas.html', label: 'Lacunas', icon: 'lacuna', badge: t.lacunasAbertas },
      { id: 'testar', href: 'testar.html', label: `Testar ${bot}`, icon: 'testar' },
      { id: 'assistente', href: 'assistente.html', label: `A ${bot}`, icon: 'assistente' },
      { id: 'relatorios', href: 'relatorios.html', label: 'Relatórios', icon: 'chart' },
      { id: 'plano', href: 'plano.html', label: 'Plano e pagamento', icon: 'plano' },
    ];
    document.getElementById('app-sidebar').innerHTML = sidebarHtml(s, ativa, principais);
    document.getElementById('app-mobile-topo').innerHTML = `
      ${marcaHtml('conversas.html', true)}
      <div class="mobile-topo-dir">
        ${s.negocio.demo ? '<span class="selo-demo">Demonstração</span>' : ''}
        <button type="button" class="btn-menu-mobile" id="btn-abrir-mais" aria-expanded="false" aria-controls="mobile-sheet">${ico('menu')}<span>Mais</span></button>
      </div>`;
    const rapidos = [
      { id: 'conversas', href: 'conversas.html', label: 'Conversas', icon: 'chat', badge: t.filaSineta },
      { id: 'respostas', href: 'respostas.html', label: 'Respostas', icon: 'book' },
      { id: 'lacunas', href: 'lacunas.html', label: 'Lacunas', icon: 'lacuna', badge: t.lacunasAbertas },
    ];
    document.getElementById('app-mobile-nav').innerHTML = rapidos.map(i => `
      <a href="${i.href}" data-nav="${i.id}" class="${ativa === i.id ? 'ativo' : ''}" ${ativa === i.id ? 'aria-current="page"' : ''}>
        ${ico(i.icon)}<span>${esc(i.label)}</span>
        ${i.badge != null ? `<span class="m-badge" data-nav-badge="${i.id}" ${i.badge > 0 ? '' : 'hidden'}>${i.badge}</span>` : ''}
      </a>`).join('');
    const antiga = document.getElementById('mobile-sheet');
    if (antiga) antiga.remove();
    const sheet = document.createElement('div');
    sheet.id = 'mobile-sheet';
    sheet.className = 'mobile-sheet';
    sheet.hidden = true;
    sheet.innerHTML = folhaMaisHtml(s, ativa);
    document.body.appendChild(sheet);
    ligarFolhaMais();
    document.querySelectorAll('[data-sair]').forEach(b => b.addEventListener('click', async () => {
      await api.post('/auth/sair');
      location.href = '/entrar.html';
    }));
    aplicarNomeAssistente();
    return s;
  }

  /* Contadores da navegação: sobe = pulso (scale 1→1.25→1), desce = tick */
  async function atualizarContadoresNav() {
    const s = await carregarSessao(true);
    const alvo = { conversas: s.totais.filaSineta, lacunas: s.totais.lacunasAbertas };
    Object.keys(alvo).forEach(chave => {
      document.querySelectorAll(`[data-nav-badge="${chave}"]`).forEach(el => {
        const antes = Number(el.textContent) || 0;
        el.textContent = alvo[chave];
        el.hidden = alvo[chave] === 0;
        if (alvo[chave] > antes) animarClasse(el, 'pulso-badge');
        else if (alvo[chave] < antes) animarClasse(el, 'tick');
      });
    });
    aplicarNomeAssistente();
    return s;
  }

  Object.assign(S, { montarShell, atualizarContadoresNav, carregarSessao, aplicarNomeAssistente, nomeAssistente });
})(window);
