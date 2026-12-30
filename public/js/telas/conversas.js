/* Vozra — Conversas: fila ativa plana por espera, busca no servidor, período, resolvidas e drawer sob demanda */
(function () {
  const S = window.DOFRI;
  const { esc, api } = S;
  const A = S.conversaAcoes;
  const POLL_MS = 15000;

  const estado = { filtro: 'ativas', resolvidas: false, q: '', periodo: 'hoje', itens: [], selecionadaId: null, trocaId: null, bot: 'Bia' };
  let focoAnterior = null;

  const filtroServidor = () => (estado.resolvidas ? 'resolvida' : estado.filtro);

  let pedidoLista = null;

  /* Cada busca cancela a anterior: resposta velha nunca sobrescreve a nova. false = descartada. */
  async function carregarLista() {
    if (pedidoLista) pedidoLista.abort();
    const pedido = (pedidoLista = new AbortController());
    const params = new URLSearchParams({ filtro: filtroServidor(), q: estado.q, periodo: estado.periodo });
    try {
      const dados = await api.get(`/conversas?${params}`, { signal: pedido.signal });
      if (pedido.signal.aborted) return false;
      estado.itens = dados.itens;
      return true;
    } catch (erro) {
      if (pedido.signal.aborted) return false;
      throw erro;
    } finally {
      if (pedidoLista === pedido) pedidoLista = null;
    }
  }

  let pedidoKpis = null;

  async function renderKPIs() {
    if (pedidoKpis) pedidoKpis.abort();
    const pedido = (pedidoKpis = new AbortController());
    let r;
    try {
      r = await api.get(`/relatorios?periodo=${estado.periodo}`, { signal: pedido.signal });
    } catch {
      return; // os números ficam como estavam; a lista mostra o erro com nova tentativa
    }
    if (pedido.signal.aborted) return;
    document.getElementById('kpi-periodo').textContent = r.periodoLabel;
    document.getElementById('kpi-total').textContent = r.totalConversas;
    document.getElementById('kpi-bot-detalhe').textContent = `${S.rotulo(r.totalConversas, 'conversa', 'conversas')} · ${r.totalBot} pela ${estado.bot} + ${S.plural(r.totalSineta, 'chamado', 'chamados')}`;
    document.getElementById('kpi-taxa').textContent = `${r.taxaBot}%`;
    document.getElementById('kpi-lacunas').textContent = r.lacunasAbertas;
    document.getElementById('kpi-lacunas-rot').textContent = S.rotulo(r.lacunasAbertas, 'lacuna aberta', 'lacunas abertas');
    S.atualizarPontoNav();
  }

  function renderFiltros() {
    const abas = [
      { id: 'ativas', label: 'Todas' },
      { id: 'sineta', label: 'Aguardando' },
      { id: 'bot', label: `Com a ${estado.bot}` },
      { id: 'comigo', label: 'Atribuídas' },
    ];
    const bar = document.getElementById('filtros-bar');
    bar.innerHTML = abas.map(t => {
      const ativo = !estado.resolvidas && estado.filtro === t.id;
      return `<button type="button" class="filtro-pill ${ativo ? 'ativo' : ''}" data-filtro="${t.id}" role="tab" aria-selected="${ativo}">
        <span>${esc(t.label)}</span></button>`;
    }).join('');
    bar.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
      estado.filtro = b.dataset.filtro;
      estado.resolvidas = false;
      recarregar(true);
    }));
    const btn = document.getElementById('btn-resolvidas');
    btn.setAttribute('aria-pressed', String(estado.resolvidas));
  }

  function itemHtml(c, i, entrada, maiorEspera) {
    const pulsa = c.status === 'sineta' && c.esperaMin === maiorEspera && c.esperaMin > S.SLA_MIN;
    const ativo = c.id === estado.selecionadaId;
    return `
      <button type="button" class="conv-item ${ativo ? 'ativo' : ''} ${entrada ? 'entra' : ''}" style="--i:${Math.min(i, 7)}" data-conv-id="${esc(c.id)}" ${ativo ? 'aria-current="true"' : ''}>
        <div class="conv-item-topo">
          <strong class="conv-nome">${esc(c.cliente)}</strong>
          ${c.status === 'sineta' ? S.esperaChip(c, pulsa) : `<span class="num conv-hora">${esc(c.ultimaMsgHora)}</span>`}
        </div>
        <div class="conv-item-meta">
          <span class="conv-item-pet">${esc(c.pet || c.telefone)}</span>
        </div>
        <p class="conv-item-preview"><span class="prev-autor">Cliente:</span> ${esc(c.previa)}</p>
      </button>`;
  }

  function vazioHtml() {
    if (estado.q) return `<div class="card"><h3 style="margin-bottom:6px;">Nenhuma conversa encontrada</h3><p style="font-size:var(--fs-sm);color: var(--tinta-2);">Nada com “${esc(estado.q)}” no nome, telefone ou pet. Confira a grafia ou limpe a busca.</p></div>`;
    if (estado.resolvidas) return '<div class="card"><h3 style="margin-bottom:6px;">Nenhuma conversa resolvida neste período</h3><p style="font-size:var(--fs-sm);color: var(--tinta-2);">Escolha um período maior para ver as resolvidas anteriores.</p></div>';
    return `<div class="card"><h3 style="margin-bottom:6px;">Fila vazia</h3><p style="font-size:var(--fs-sm);color: var(--tinta-2);margin-bottom:14px;">Nenhuma conversa ativa agora. Quando um cliente escrever no WhatsApp, ela aparece aqui. Para ver o fluxo funcionando, faça um teste.</p><a class="btn btn-secundario btn-sm" href="testar.html">Testar a ${esc(estado.bot)}</a></div>`;
  }

  function ordenarPorEspera(itens) {
    return [...itens].sort((a, b) => {
      const aEspera = a.status === 'sineta' ? (a.esperaMin || 0) + 1 : 0;
      const bEspera = b.status === 'sineta' ? (b.esperaMin || 0) + 1 : 0;
      return bEspera - aEspera;
    });
  }

  function atualizarSelecaoLista() {
    document.querySelectorAll('#conv-lista [data-conv-id]').forEach(b => {
      const ativo = b.dataset.convId === estado.selecionadaId;
      b.classList.toggle('ativo', ativo);
      if (ativo) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  }

  function fecharDrawer() {
    const fundo = document.getElementById('conv-drawer-fundo');
    if (!fundo || fundo.hidden) return;
    fundo.hidden = true;
    document.body.classList.remove('com-painel');
    estado.selecionadaId = null;
    atualizarSelecaoLista();
    if (focoAnterior && typeof focoAnterior.focus === 'function') focoAnterior.focus();
    focoAnterior = null;
  }

  function renderLista(entrada) {
    const lista = document.getElementById('conv-lista');
    if (!estado.itens.length) { lista.innerHTML = vazioHtml(); return; }
    const ordenados = ordenarPorEspera(estado.itens);
    const maiorEspera = Math.max(0, ...ordenados.filter(c => c.status === 'sineta').map(c => c.esperaMin));
    lista.innerHTML = ordenados.map((c, i) => itemHtml(c, i, entrada, maiorEspera)).join('');
    lista.querySelectorAll('[data-conv-id]').forEach(btn => btn.addEventListener('click', () => {
      focoAnterior = btn;
      estado.selecionadaId = btn.dataset.convId;
      atualizarSelecaoLista();
      renderPainel();
    }));
  }

  async function renderPainel() {
    const fundo = document.getElementById('conv-drawer-fundo');
    const painel = document.getElementById('painel-lateral');
    if (!estado.selecionadaId) { fundo.hidden = true; document.body.classList.remove('com-painel'); return; }
    const id = estado.selecionadaId;
    const { conversa: c } = await api.get(`/conversas/${encodeURIComponent(id)}`);
    if (id !== estado.selecionadaId) return;
    fundo.hidden = false;
    document.body.classList.add('com-painel');
    painel.innerHTML = `
      <div class="painel-topo">
        <div class="painel-topo-info">
          <div class="painel-topo-nome"><h3>${esc(c.cliente)}</h3>${S.chipStatus(c, estado.bot, estado.trocaId === c.id)}</div>
          <div style="font-size:var(--fs-xs);color: var(--tinta-2);margin-top:2px;">${esc(c.pet || c.telefone)}</div>
        </div>
        <div class="painel-topo-acoes">
          ${A.acoesTopoHtml(c, null)}
          <button type="button" class="btn btn-fantasma btn-icone" data-fechar-drawer aria-label="Fechar conversa">${S.ico('close')}</button>
        </div>
      </div>
      ${c.status === 'sineta' ? `<div class="painel-resumo">${S.resumoEquipeHtml(c, false, { colapsavel: true, linha: true })}</div>` : ''}
      <div class="painel-corpo"><div class="chat-lista">${S.mensagensHtml(c, estado.bot, false)}</div></div>
      <div class="painel-compositor" id="p-compositor"></div>`;
    const corpo = painel.querySelector('.painel-corpo');
    painel.querySelector('[data-fechar-drawer]').addEventListener('click', fecharDrawer);
    S.ligarResumo(painel);
    A.ligarFontes(painel);
    A.ligarAcoesTopo(painel, c, aoMudar(c));
    await A.montarCompositorConversa(painel.querySelector('#p-compositor'), c, aoMudar(c));
    corpo.scrollTop = corpo.scrollHeight;
    S.ligarFadeRolagem(corpo);
  }

  /* Mudança de estado: badge troca com crossfade + scale e o cartão se reposiciona (FLIP) ou sai da lista. */
  const aoMudar = c => async acao => {
    await carregarLista();
    estado.trocaId = acao === 'responder' || acao === 'assumir' ? c.id : null;
    S.flipLista(document.getElementById('conv-lista'), '[data-conv-id]', 'data-conv-id', () => {
      renderFiltros();
      renderLista(false);
    });
    await Promise.all([renderPainel(), renderKPIs()]);
    estado.trocaId = null;
  };

  async function recarregar(entrada) {
    try {
      if (!(await carregarLista())) return;
    } catch {
      renderFiltros();
      S.estadoErro(document.getElementById('conv-lista'), () => { renderKPIs(); recarregar(true); });
      return;
    }
    renderFiltros();
    renderLista(entrada);
    if (estado.selecionadaId) await renderPainel();
  }

  function ligarControles() {
    let espera = null;
    const campoBusca = document.getElementById('busca');
    estado.q = campoBusca.value.trim();
    campoBusca.addEventListener('input', e => {
      clearTimeout(espera);
      espera = setTimeout(() => { estado.q = e.target.value.trim(); recarregar(true); }, 250);
    });
    document.getElementById('sel-periodo').addEventListener('change', e => { estado.periodo = e.target.value; renderKPIs(); recarregar(true); });
    document.getElementById('btn-resolvidas').addEventListener('click', () => { estado.resolvidas = !estado.resolvidas; recarregar(true); });
    const fundo = document.getElementById('conv-drawer-fundo');
    fundo.addEventListener('click', e => { if (e.target === fundo) fecharDrawer(); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || fundo.hidden) return;
      if (document.getElementById('sineta-modal-fundo') || document.querySelector('.popover-caixa')) return;
      fecharDrawer();
    });
  }

  /* Atualiza a fila sem tocar no drawer aberto (quem digita não perde o texto) */
  async function atualizarSilencioso() {
    if (document.hidden || pedidoLista) return;
    try {
      if (!(await carregarLista())) return;
    } catch {
      return; // sem rede: mantém o que está na tela
    }
    renderFiltros();
    renderLista(false);
    S.atualizarPontoNav();
  }

  async function iniciar() {
    let sessao;
    try {
      sessao = await S.montarShell('conversas');
    } catch {
      S.estadoErro(document.getElementById('conv-lista'), () => location.reload());
      return;
    }
    estado.bot = sessao.assistente.nome;
    S.definirCta({ rotulo: `Testar ${estado.bot}`, href: 'testar.html', icone: 'testar' });
    ligarControles();
    document.getElementById('neg-linha').textContent = `${sessao.negocio.nome} · ${estado.bot} ativa`;
    await Promise.all([renderKPIs(), recarregar(true)]);
    setInterval(atualizarSilencioso, POLL_MS);
  }

  iniciar();
})();
