/* Sineta — Conversas: fila ativa, busca no servidor, período, resolvidas e painel lateral */
(function () {
  const S = window.SINETA;
  const { esc, api } = S;
  const A = S.conversaAcoes;
  const desktop = () => window.innerWidth > 860;
  const POLL_MS = 15000;

  const estado = { filtro: 'ativas', resolvidas: false, q: '', periodo: 'hoje', itens: [], contagem: {}, selecionadaId: null, trocaId: null, bot: 'Bia' };

  const filtroServidor = () => (estado.resolvidas ? 'resolvida' : estado.filtro);
  const conta = st => estado.contagem[st] || 0;

  async function carregarLista() {
    const params = new URLSearchParams({ filtro: filtroServidor(), q: estado.q, periodo: estado.periodo });
    const dados = await api.get(`/conversas?${params}`);
    estado.itens = dados.itens;
    estado.contagem = dados.contagem;
  }

  async function renderKPIs() {
    const r = await api.get(`/relatorios?periodo=${estado.periodo}`);
    document.getElementById('kpi-periodo').textContent = r.periodoLabel;
    document.getElementById('kpi-total').textContent = r.totalConversas;
    document.getElementById('kpi-bot-detalhe').textContent = `${S.rotulo(r.totalConversas, 'conversa', 'conversas')} · ${r.totalBot} pela ${estado.bot} + ${S.plural(r.totalSineta, 'sineta', 'sinetas')}`;
    document.getElementById('kpi-taxa').textContent = `${r.taxaBot}%`;
    document.getElementById('kpi-lacunas').textContent = r.lacunasAbertas;
    document.getElementById('kpi-lacunas-rot').textContent = S.rotulo(r.lacunasAbertas, 'lacuna aberta', 'lacunas abertas');
    S.atualizarContadoresNav();
  }

  function renderFiltros() {
    const ativas = conta('sineta') + conta('bot') + conta('comigo');
    const abas = [
      { id: 'ativas', label: 'Todas', n: ativas },
      { id: 'sineta', label: 'Sineta', n: conta('sineta') },
      { id: 'bot', label: `Com a ${estado.bot}`, n: conta('bot') },
      { id: 'comigo', label: 'Comigo', n: conta('comigo') },
    ];
    const bar = document.getElementById('filtros-bar');
    bar.innerHTML = abas.map(t => {
      const ativo = !estado.resolvidas && estado.filtro === t.id;
      return `<button type="button" class="filtro-pill ${ativo ? 'ativo' : ''}" data-filtro="${t.id}" role="tab" aria-selected="${ativo}">
        <span>${esc(t.label)}</span><span class="num">${t.n}</span></button>`;
    }).join('');
    bar.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
      estado.filtro = b.dataset.filtro;
      estado.resolvidas = false;
      recarregar(true);
    }));
    const btn = document.getElementById('btn-resolvidas');
    btn.setAttribute('aria-pressed', String(estado.resolvidas));
    document.getElementById('num-resolvidas').textContent = conta('resolvida');
  }

  const nomeGrupo = st => ({ sineta: 'Aguardando equipe', comigo: 'Comigo', bot: `Em atendimento com a ${estado.bot}`, resolvida: 'Resolvidas' }[st]);

  function itemHtml(c, i, entrada, maiorEspera) {
    const pulsa = c.status === 'sineta' && c.esperaMin === maiorEspera && c.esperaMin > S.SLA_MIN;
    const ativo = desktop() && c.id === estado.selecionadaId;
    return `
      <button type="button" class="conv-item ${ativo ? 'ativo' : ''} ${entrada ? 'entra' : ''}" style="--i:${Math.min(i, 7)}" data-conv-id="${esc(c.id)}" ${ativo ? 'aria-current="true"' : ''}>
        <div class="conv-item-topo">
          <strong class="conv-nome">${esc(c.cliente)}</strong>
          ${c.status === 'sineta' ? S.esperaChip(c, pulsa) : `<span class="num conv-hora">${esc(c.ultimaMsgHora)}</span>`}
        </div>
        <div class="conv-item-meta">
          ${S.chipStatus(c, estado.bot, estado.trocaId === c.id, true)}
          <span class="conv-item-pet">${esc(c.pet || c.telefone)}</span>
        </div>
        <p class="conv-item-preview"><span class="prev-autor">Cliente:</span> ${esc(c.previa)}</p>
      </button>`;
  }

  function vazioHtml() {
    if (estado.q) return `<div class="card"><h3 style="margin-bottom:6px;">Nenhuma conversa encontrada</h3><p style="font-size:var(--fs-sm);color:var(--ameixa-media);">Nada com “${esc(estado.q)}” no nome, telefone ou pet. Confira a grafia ou limpe a busca.</p></div>`;
    if (estado.resolvidas) return '<div class="card"><h3 style="margin-bottom:6px;">Nenhuma conversa resolvida neste período</h3><p style="font-size:var(--fs-sm);color:var(--ameixa-media);">Escolha um período maior para ver as resolvidas anteriores.</p></div>';
    return `<div class="card"><h3 style="margin-bottom:6px;">Fila vazia</h3><p style="font-size:var(--fs-sm);color:var(--ameixa-media);margin-bottom:14px;">Nenhuma conversa ativa agora. Quando um cliente escrever no WhatsApp, ela aparece aqui. Para ver o fluxo funcionando, faça um teste.</p><a class="btn btn-secundario btn-sm" href="testar.html">Testar a ${esc(estado.bot)}</a></div>`;
  }

  function renderLista(entrada) {
    const lista = document.getElementById('conv-lista');
    if (!estado.itens.length) { lista.innerHTML = vazioHtml(); return; }
    if (!estado.itens.some(c => c.id === estado.selecionadaId)) estado.selecionadaId = estado.itens[0].id;
    const maiorEspera = Math.max(0, ...estado.itens.filter(c => c.status === 'sineta').map(c => c.esperaMin));
    let grupo = null;
    lista.innerHTML = estado.itens.map((c, i) => {
      let cabecalho = '';
      if (c.status !== grupo) {
        grupo = c.status;
        const n = estado.itens.filter(x => x.status === grupo).length;
        cabecalho = `<h2 class="fila-grupo" data-grupo="${grupo}">${esc(nomeGrupo(grupo))}<span class="num">${n}</span></h2>`;
      }
      return cabecalho + itemHtml(c, i, entrada, maiorEspera);
    }).join('');
    lista.querySelectorAll('[data-conv-id]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.convId;
      if (!desktop()) { location.href = `conversa.html?id=${encodeURIComponent(id)}`; return; }
      estado.selecionadaId = id;
      lista.querySelectorAll('[data-conv-id]').forEach(b => {
        const ativo = b.dataset.convId === id;
        b.classList.toggle('ativo', ativo);
        if (ativo) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      renderPainel();
    }));
  }

  async function renderPainel() {
    const painel = document.getElementById('painel-lateral');
    if (!desktop()) return;
    if (!estado.selecionadaId) { painel.innerHTML = '<div style="padding:24px;color:var(--ameixa-media);">Selecione uma conversa para ver o histórico.</div>'; return; }
    const id = estado.selecionadaId;
    const { conversa: c } = await api.get(`/conversas/${encodeURIComponent(id)}`);
    if (id !== estado.selecionadaId) return;
    painel.innerHTML = `
      <div class="painel-topo">
        <div class="painel-topo-info">
          <div class="painel-topo-nome"><h3>${esc(c.cliente)}</h3>${S.chipStatus(c, estado.bot, estado.trocaId === c.id)}</div>
          <div style="font-size:var(--fs-xs);color:var(--ameixa-media);margin-top:2px;">${esc(c.pet || c.telefone)}</div>
        </div>
        <div class="painel-topo-acoes">${A.acoesTopoHtml(c, `conversa.html?id=${encodeURIComponent(c.id)}`)}</div>
      </div>
      ${c.status === 'sineta' ? `<div class="painel-resumo">${S.resumoEquipeHtml(c, false, { colapsavel: true, linha: true })}</div>` : ''}
      <div class="painel-corpo"><div class="chat-lista">${S.mensagensHtml(c, estado.bot, false)}</div></div>
      <div class="painel-compositor" id="p-compositor"></div>`;
    const corpo = painel.querySelector('.painel-corpo');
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
    await carregarLista();
    renderFiltros();
    renderLista(entrada);
    await renderPainel();
  }

  function ligarControles() {
    const toggle = document.getElementById('resumo-toggle');
    const corpo = document.getElementById('resumo-corpo');
    document.getElementById('resumo-chevron').innerHTML = S.ico('chevron');
    toggle.addEventListener('click', () => {
      const abrir = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(abrir));
      corpo.classList.toggle('aberto', abrir);
    });
    document.getElementById('busca-ico').innerHTML = S.ico('search');
    const btnBusca = document.getElementById('btn-busca');
    btnBusca.innerHTML = S.ico('search');
    btnBusca.addEventListener('click', () => {
      const aberta = document.getElementById('busca-wrap').classList.toggle('aberta');
      btnBusca.setAttribute('aria-expanded', String(aberta));
      if (aberta) document.getElementById('busca').focus();
    });
    let espera = null;
    document.getElementById('busca').addEventListener('input', e => {
      clearTimeout(espera);
      espera = setTimeout(() => { estado.q = e.target.value.trim(); recarregar(true); }, 250);
    });
    document.getElementById('sel-periodo').addEventListener('change', e => { estado.periodo = e.target.value; renderKPIs(); recarregar(true); });
    document.getElementById('btn-resolvidas').addEventListener('click', () => { estado.resolvidas = !estado.resolvidas; recarregar(true); });
  }

  /* Atualiza a fila sem tocar no painel aberto (quem digita não perde o texto) */
  async function atualizarSilencioso() {
    if (document.hidden) return;
    await carregarLista();
    renderFiltros();
    renderLista(false);
    S.atualizarContadoresNav();
  }

  async function iniciar() {
    const sessao = await S.montarShell('conversas');
    estado.bot = sessao.assistente.nome;
    document.getElementById('neg-linha').textContent = `${sessao.negocio.nome} · ${estado.bot} ativa`;
    ligarControles();
    await Promise.all([renderKPIs(), recarregar(true)]);
    setInterval(atualizarSilencioso, POLL_MS);
  }

  iniciar();
})();
