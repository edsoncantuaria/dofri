/* Bazex — blocos de conversa compartilhados (balões, status, resumo para a equipe) */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { ico, esc } = S;
  /* ---------- Blocos compartilhados de conversa ---------- */
  const SLA_MIN = 10; // espera acima disso vira âmbar (e pulsa no cartão de maior espera)

  /* Status da conversa. curto=true omite o tempo (a lista mostra a espera em chip próprio). */
  function chipStatus(c, bot, troca, curto) {
    const t = troca ? ' troca-estado' : '';
    if (c.status === 'sineta') return `<span class="chip chip-alerta badge-sineta${t}" data-status-badge>${ico('sinetaOndas')}<span>${curto ? 'Aguardando' : `Aguardando · há ${c.esperaMin} min`}</span></span>`;
    if (c.status === 'bot') return `<span class="chip${t}" data-status-badge>Com a ${esc(bot)}</span>`;
    if (c.status === 'comigo') return `<span class="chip chip-ameixa${t}" data-status-badge>Comigo (${esc(c.atendente || 'Equipe')})</span>`;
    return `<span class="chip chip-sucesso${t}" data-status-badge>Resolvida</span>`;
  }

  /* Tempo de espera da fila; acima do SLA fica âmbar e, no cartão de maior espera, pulsa 3× e fica com o ponto. */
  function esperaChip(c, pulsa) {
    if (c.status !== 'sineta') return '';
    const alta = c.esperaMin > SLA_MIN;
    return `<span class="espera num${alta ? ' espera-alta' : ''}" title="Espera até alguém assumir">${alta ? `<i class="sla-ponto${pulsa ? ' sla-pulsa' : ''}" aria-hidden="true"></i>` : ico('clock')}<span>${c.esperaMin} min</span></span>`;
  }

  /* Um chip ou nenhum: a confiança vira parte da linha de fonte ("✓ Fonte: …") ou de dúvida. */
  function linhaConfianca(m, animar) {
    if (m.autor !== 'bot') return '';
    if (m.fonteTitulo) {
      return `<button type="button" class="chip-fonte${animar ? ' anim-fonte' : ''}" data-fonte-id="${esc(m.fonteId)}" aria-label="Certeza. Fonte: ${esc(m.fonteTitulo)}. Abrir resposta aprovada">${ico('check')}<span>Fonte: ${esc(m.fonteTitulo)}</span></button>`;
    }
    if (m.tocouSineta) {
      const motivo = m.motivo ? ` · ${esc(m.motivo)}` : '';
      return `<span class="chip chip-alerta badge-sineta tocou">${ico('sinetaOndas')}<span>Aguardando${motivo}</span></span><span class="linha-duvida">${ico('alert')}<span>Dúvida</span></span>`;
    }
    if (m.confianca === 'duvida') return `<span class="linha-duvida">${ico('alert')}<span>Dúvida</span></span>`;
    return '';
  }

  /* Uma mensagem da conversa com rótulo de autor: "Bia (IA) · 10:11", "Carla · 10:18" */
  function msgHtml(m, ctx) {
    const bot = ctx.bot;
    const cls = m.autor === 'cliente' ? 'msg-cliente' : m.autor === 'nota' ? 'msg-nota' : m.autor === 'humano' ? 'msg-humano' : 'msg-bot';
    const autor = m.autor === 'bot' ? `${bot} (IA)`
      : m.autor === 'humano' ? (m.responsavel || 'Equipe')
        : m.autor === 'nota' ? 'Nota interna'
          : String(ctx.cliente || 'Cliente').split(' ')[0];
    const extra = [linhaConfianca(m, ctx.animar)];
    if (m.autor === 'nota') extra.push('<span>só a equipe vê</span>');
    const anexo = m.anexo ? `<div class="balao-anexo">${ico('clip')}<span>${esc(m.anexo)}</span></div>` : '';
    return `
      <div class="msg ${cls}${ctx.animar ? ' anim-balao' : ''}">
        <div class="balao">${esc(m.texto)}${anexo}</div>
        <div class="msg-meta"><span><span class="msg-autor">${esc(autor)}</span> · <span class="num">${esc(m.hora)}</span></span>${extra.join('')}</div>
      </div>`;
  }

  /* Separador discreto de data entre dias diferentes (e no topo, para ancorar conversas curtas) */
  function separadorDia(m) {
    return `<div class="chat-dia" role="separator"><span>${esc(m.dia)}</span></div>`;
  }

  /* Todas as mensagens, com o separador de data quando o dia muda */
  function mensagensHtml(c, bot, animar) {
    let dia = null;
    return c.mensagens.map(m => {
      const sep = m.diaChave !== dia ? separadorDia(m) : '';
      dia = m.diaChave;
      return sep + msgHtml(m, { bot, cliente: c.cliente, animar });
    }).join('');
  }

  /* Resumo para a equipe: superfície clara e marca de "interno". colapsavel → cabeçalho vira botão
     e o estado (aberto/fechado) fica guardado na sessão. */
  /* Cada variante lembra o estado na sessão: o painel de Conversas nasce colapsado numa linha,
     o resumo da conversa aberta nasce aberto (compacto, na coluna direita). */
  const CHAVE_RESUMO = 'sineta_resumo_aberto';
  const CHAVE_RESUMO_LINHA = 'sineta_resumo_linha_aberto';
  function resumoAberto(linha) {
    try {
      const v = sessionStorage.getItem(linha ? CHAVE_RESUMO_LINHA : CHAVE_RESUMO);
      return v == null ? !linha : v === '1';
    } catch { return !linha; }
  }

  /* opts.colapsavel → cabeçalho vira botão; opts.linha → colapsado numa linha ("motivo" + "Ver resumo");
     opts.compacto → versão estreita da coluna direita. */
  function resumoEquipeHtml(c, completo, opts) {
    const r = c.resumoEquipe;
    if (!r) return '';
    const o = opts || {};
    const titulo = o.titulo || 'Resumo para a equipe';
    const aberto = !o.colapsavel || resumoAberto(o.linha);
    const corpo = `
        ${c.motivoSineta && !o.linha ? `<span class="resumo-sineta-motivo">${esc(c.motivoSineta)}</span>` : ''}
        ${o.linha ? `<span class="chip chip-interno chip-conf">${ico('eyeoff')}<span>Só a equipe vê</span></span>` : ''}
        <ul>
          <li><strong>O que quer:</strong> ${esc(r.oQueQuer)}</li>
          <li><strong>Já respondido:</strong> ${esc(r.jaRespondido)}</li>
          ${completo ? `<li><strong>Próximo passo sugerido:</strong> ${esc(r.sugestao)}</li>` : ''}
        </ul>`;
    const classes = `resumo-sineta${o.linha ? ' resumo-linha' : ''}${o.compacto ? ' resumo-compacto' : ''}`;
    const corpoHtml = `<div class="expande resumo-corpo${aberto ? ' aberto' : ''}" id="resumo-corpo-${esc(c.id)}" ${aberto ? '' : 'inert'}><div><div class="resumo-corpo-in">${corpo}</div></div></div>`;
    if (o.linha) {
      return `
      <div class="${classes}" role="note" aria-label="Resumo interno para a equipe" data-resumo-linha>
        <div class="resumo-linha-topo">
          <span class="resumo-linha-texto">${ico('lock')}<span>${esc(c.motivoSineta || titulo)}</span></span>
          <button type="button" class="resumo-toggle resumo-toggle-linha" data-resumo-toggle data-rotulo-aberto="Ocultar resumo" data-rotulo-fechado="Ver resumo" aria-expanded="${aberto}" aria-controls="resumo-corpo-${esc(c.id)}">
            <span data-resumo-rotulo>${aberto ? 'Ocultar resumo' : 'Ver resumo'}</span><span class="sr-only"> para a equipe</span>${ico('chevron')}
          </button>
        </div>
        ${corpoHtml}
      </div>`;
    }
    const rotulo = o.colapsavel
      ? `<button type="button" class="resumo-toggle" data-resumo-toggle aria-expanded="${aberto}" aria-controls="resumo-corpo-${esc(c.id)}">${ico('lock')}<span>${esc(titulo)}</span>${ico('chevron')}</button>`
      : `<span>${ico('lock')}${esc(titulo)}</span>`;
    return `
      <div class="${classes}" role="note" aria-label="Resumo interno para a equipe">
        <div class="resumo-sineta-topo">
          ${rotulo}
          <span class="chip chip-interno chip-conf">${ico('eyeoff')}<span>Só a equipe vê</span></span>
        </div>
        ${o.colapsavel ? corpoHtml : corpo}
      </div>`;
  }

  /* Liga o colapso do resumo (clique) e guarda o estado na sessão */
  function ligarResumo(raiz) {
    raiz.querySelectorAll('[data-resumo-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const abrir = btn.getAttribute('aria-expanded') !== 'true';
        const alvo = document.getElementById(btn.getAttribute('aria-controls'));
        btn.setAttribute('aria-expanded', String(abrir));
        alvo.classList.toggle('aberto', abrir);
        alvo.inert = !abrir;
        const rot = btn.querySelector('[data-resumo-rotulo]');
        if (rot) rot.textContent = abrir ? btn.dataset.rotuloAberto : btn.dataset.rotuloFechado;
        const linha = !!btn.closest('[data-resumo-linha]');
        try { sessionStorage.setItem(linha ? CHAVE_RESUMO_LINHA : CHAVE_RESUMO, abrir ? '1' : '0'); } catch { /* sessão privada */ }
      });
    });
  }


  Object.assign(S, { chipStatus, esperaChip, msgHtml, mensagensHtml, resumoEquipeHtml, ligarResumo, SLA_MIN });
})(window);
