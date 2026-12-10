/* Sineta — conversa cheia: histórico, ações, compositor único e coluna de detalhes */
(function () {
  const S = window.SINETA;
  const { esc, api } = S;
  const A = S.conversaAcoes;
  const id = new URLSearchParams(location.search).get('id');
  const estado = { bot: 'Bia', conv: null, primeira: true, troca: false, compositor: null };

  function cabecalhoHtml(c) {
    return `
      <div class="pagina-topo-esq">
        <div class="conv-nome-linha">
          <h1>${esc(c.cliente)}</h1>
          ${S.chipStatus(c, estado.bot, estado.troca).replace('data-status-badge', 'data-status-badge id="badge-status-conv"')}
        </div>
        <p class="pagina-apoio" style="font-size:var(--fs-sm);">${esc(c.pet || c.telefone)}${c.teste ? ' · conversa de teste' : ''}</p>
      </div>
      <div class="pagina-acoes">${A.acoesTopoHtml(c, null)}</div>`;
  }

  function sugestoesHtml(sugestoes) {
    if (!sugestoes.length) return '<p style="font-size:var(--fs-xs);color:var(--ameixa-media);">Nenhuma resposta aprovada nova combina com esta conversa. Se a dúvida é nova, crie uma resposta a partir dela.</p>';
    return sugestoes.map(r => `
      <button type="button" class="sugestao" data-sugestao="${esc(r.id)}" aria-label="Inserir no campo de resposta: ${esc(r.titulo)}">
        <span class="sugestao-topo"><strong>${esc(r.titulo)}</strong><span class="sug-inserir" aria-hidden="true">${S.ico('plus')}Inserir</span></span>
        <span class="sugestao-texto">${esc(S.mdPlano(r.markdown))}</span>
      </button>`).join('');
  }

  function janelaHtml(c) {
    const aberta = c.janelaAberta;
    return `
      <div class="lateral-bloco">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <strong style="font-size:var(--fs-sm);">Janela de 24h</strong>
          <button type="button" class="btn-info" aria-expanded="false" aria-label="Sobre a janela de 24h"
            data-info-titulo="Janela de 24h do WhatsApp"
            data-info="O WhatsApp permite texto livre até 24 horas depois da última mensagem do cliente. Depois disso, só um modelo de mensagem aprovado pode ser enviado.">i</button>
        </div>
        <span class="chip ${aberta ? 'chip-sucesso' : ''} num" style="align-self:flex-start;">${aberta ? `Aberta · ${esc(c.janela24h)}` : 'Encerrada'}</span>
      </div>`;
  }

  function lateralHtml(c, sugestoes) {
    const ultimaPergunta = c.previa ? `?pergunta=${encodeURIComponent(c.previa)}` : '';
    return `
      ${c.resumoEquipe ? `<div class="resumo-lateral">${S.resumoEquipeHtml(c, true, { colapsavel: true, compacto: true })}</div>` : ''}
      <div><h3 style="margin-bottom:4px;">Dados do cliente</h3></div>
      <div class="lateral-dados">
        <div><strong>Nome:</strong> ${esc(c.cliente)}</div>
        <div><strong>WhatsApp:</strong> <span class="num">${esc(c.telefone)}</span></div>
        <div><strong>Pet:</strong> ${esc(c.pet || '—')}</div>
        <div><strong>Atendente atual:</strong> ${esc(c.atendente || 'Ninguém assumiu')}</div>
      </div>
      ${janelaHtml(c)}
      <div class="lateral-bloco">
        <h3>Respostas sugeridas para este caso</h3>
        ${sugestoesHtml(sugestoes)}
        <a class="btn btn-suave btn-sm" href="respostas.html${ultimaPergunta}">${S.ico('plus')}<span>Criar resposta a partir desta dúvida</span></a>
      </div>
      <div class="lateral-bloco lateral-atalhos">
        <a class="btn btn-suave btn-sm" href="lacunas.html">${S.ico('lacuna')}<span>Ver lacunas</span></a>
        <a class="btn btn-suave btn-sm" href="respostas.html">${S.ico('book')}<span>Abrir minhas respostas</span></a>
      </div>`;
  }

  async function render() {
    const { conversa: c, sugestoes } = await api.get(`/conversas/${encodeURIComponent(id)}`);
    estado.conv = c;
    document.getElementById('conv-header').innerHTML = cabecalhoHtml(c);
    const corpo = document.getElementById('conv-mensagens');
    corpo.innerHTML = `<div class="chat-lista">${S.mensagensHtml(c, estado.bot, estado.primeira)}</div>`;
    S.ligarFadeRolagem(corpo);
    document.getElementById('conv-lateral').innerHTML = lateralHtml(c, sugestoes);
    S.ligarResumo(document.getElementById('conv-lateral'));
    A.ligarFontes(corpo);
    A.ligarAcoesTopo(document.getElementById('conv-header'), c, aoMudar);
    estado.compositor = await A.montarCompositorConversa(document.getElementById('compositor-host'), c, aoMudar);
    document.querySelectorAll('[data-sugestao]').forEach(btn => btn.addEventListener('click', () => {
      const r = sugestoes.find(x => x.id === btn.dataset.sugestao);
      estado.compositor.inserir(S.mdPlano(r.markdown));
      S.toast(`Resposta “${r.titulo}” inserida. Revise antes de enviar.`);
    }));
    if (estado.primeira && c.status === 'sineta') {
      const ico = document.querySelector('#badge-status-conv .sineta-ico');
      if (ico) setTimeout(() => S.tocarSinetaAnimacao(ico), 300);
    }
    corpo.scrollTop = corpo.scrollHeight;
    estado.primeira = false;
    estado.troca = false;
    S.atualizarContadoresNav();
  }

  async function aoMudar(acao) {
    estado.troca = acao === 'assumir' || acao === 'responder' || acao === 'devolver' || acao === 'resolver';
    await render();
  }

  async function iniciar() {
    if (!id) { location.href = 'conversas.html'; return; }
    const sessao = await S.montarShell('conversas');
    estado.bot = sessao.assistente.nome;
    try {
      await render();
    } catch (erro) {
      document.querySelector('.conv-detalhe-grid').innerHTML = `<div class="card"><h2>Conversa não encontrada</h2><p style="color:var(--ameixa-media);margin:8px 0 14px;">Ela pode ter sido apagada ou pertencer a outro negócio.</p><a class="btn btn-secundario btn-sm" href="conversas.html">Voltar para conversas</a></div>`;
    }
  }

  iniciar();
})();
