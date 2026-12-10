/* Sineta — Status do sistema: estado real das integrações deste ambiente */
(function () {
  const S = window.SINETA;
  const { api, esc } = S;
  const $ = id => document.getElementById(id);

  const carta = ({ titulo, chip, tom, texto, acoes = '', borda = '' }) => `
    <article class="estado-card"${borda ? ` style="border-color:var(--${borda});"` : ''}>
      <div class="estado-head"><h3>${titulo}</h3><span class="chip ${tom}">${chip}</span></div>
      <p class="estado-meta">${texto}</p>
      ${acoes ? `<div class="estado-acoes">${acoes}</div>` : ''}
    </article>`;
  const link = (href, texto, classe = 'btn-secundario') => `<a class="btn ${classe} btn-sm" href="${href}">${texto}</a>`;

  function whatsapp(wa) {
    return wa.status === 'conectado'
      ? carta({ titulo: 'WhatsApp conectado', chip: 'Funcionando', tom: 'chip-sucesso', borda: 'sucesso', texto: `O provedor já entregou ${wa.mensagensRecebidas} ${wa.mensagensRecebidas === 1 ? 'mensagem real' : 'mensagens reais'} a este negócio.` })
      : carta({ titulo: 'WhatsApp aguardando a primeira mensagem', chip: 'Não conectado', tom: 'chip-atencao', borda: 'atencao', texto: 'Nenhuma mensagem real chegou do provedor ainda. A conexão só conta depois da primeira entrega.', acoes: link('comecar.html', 'Ver dados de conexão') });
  }

  function respostas(n) {
    return n > 0
      ? carta({ titulo: 'Respostas aprovadas', chip: `${n} ativas`, tom: 'chip-sucesso', texto: `A ${esc(S.nomeAssistente())} responde usando ${S.plural(n, 'resposta aprovada', 'respostas aprovadas')}.`, acoes: link('respostas.html', 'Ver respostas') })
      : carta({ titulo: 'Nenhuma resposta aprovada', chip: 'Primeiro uso', tom: 'chip-atencao', borda: 'atencao', texto: `Sem respostas ativas, a ${esc(S.nomeAssistente())} toca a sineta para toda pergunta.`, acoes: link('respostas.html', 'Criar primeira resposta', 'btn-escuro') });
  }

  function fila(n) {
    return n > 0
      ? carta({ titulo: 'Sineta tocando', chip: `${n} na fila`, tom: 'chip-alerta', borda: 'alerta-borda', texto: `${S.plural(n, 'conversa espera', 'conversas esperam')} uma pessoa da equipe.`, acoes: link('conversas.html', 'Assumir conversas', 'btn-escuro') })
      : carta({ titulo: 'Nenhuma sineta tocando', chip: 'Tudo em dia', tom: 'chip-sucesso', texto: 'A fila da sineta está vazia agora.', acoes: link('conversas.html', 'Ver conversas') });
  }

  function ia(modo) {
    const dados = {
      openrouter: ['Funcionando', 'chip-sucesso', 'sucesso', 'A IA do OpenRouter lê só as respostas aprovadas para entender perguntas parecidas.'],
      teste: ['Modo de teste', 'chip-atencao', 'atencao', 'Este ambiente usa um respondedor determinístico no lugar da IA (<code>AI_STUB</code>). Não use em produção.'],
      nao_configurada: ['Não configurada', 'chip-atencao', 'atencao', 'Sem <code>OPENROUTER_API_KEY</code>, só respostas aprovadas com palavra-chave batendo são usadas; o resto toca a sineta.'],
    }[modo];
    return carta({ titulo: 'Inteligência artificial', chip: dados[0], tom: dados[1], borda: dados[2], texto: dados[3] });
  }

  const integracao = (ok, titulo, okTexto, faltaTexto, variavel) => ok
    ? carta({ titulo, chip: 'Configurado', tom: 'chip-sucesso', texto: okTexto })
    : carta({ titulo, chip: 'Não configurado', tom: 'chip-atencao', borda: 'atencao', texto: `${faltaTexto} Defina <code>${variavel}</code> neste ambiente.` });

  function navegador(online) {
    return online
      ? carta({ titulo: 'Conexão do navegador', chip: 'Online', tom: 'chip-sucesso', texto: 'Este navegador está conectado. Novas conversas aparecem sozinhas.' })
      : carta({ titulo: 'Você está sem conexão', chip: 'Offline', tom: 'chip-atencao', borda: 'atencao', texto: 'O navegador perdeu a internet. A assistente continua no servidor; as mensagens novas só aparecem quando você reconectar.' });
  }

  async function carregar() {
    const grade = $('status-grade');
    grade.setAttribute('aria-busy', 'true');
    try {
      const [wa, st, sessao] = await Promise.all([api.get('/whatsapp/status'), api.get('/status'), S.carregarSessao(true)]);
      grade.innerHTML = [
        whatsapp(wa),
        fila(sessao.totais.filaSineta),
        respostas(st.respostasAtivas),
        ia(st.ia),
        st.provedorWhatsapp === 'meta'
          ? integracao(st.envioWhatsapp, 'Envio de respostas pelo WhatsApp', 'As respostas saem direto pela Cloud API da Meta.', 'Respostas escritas no painel ficam salvas, mas não chegam ao cliente. Confira o número em “A assistente”.', 'META_ACCESS_TOKEN, META_APP_SECRET e META_VERIFY_TOKEN')
          : integracao(st.envioWhatsapp, 'Envio de respostas pelo WhatsApp', 'As respostas do painel saem pelo fluxo n8n e pelo WAHA.', 'Respostas escritas no painel ficam salvas, mas não chegam ao cliente.', 'N8N_OUTBOUND_URL'),
        integracao(st.email, 'E-mail de redefinição de senha', 'Os links de redefinição saem pelo nó SMTP do n8n.', 'Ninguém consegue receber o link de redefinição de senha.', 'N8N_EMAIL_URL'),
        integracao(st.pagamento, 'Pagamento (Mercado Pago)', 'O Checkout Pro está ativo, com parcelamento em até 12×.', 'Pagamento não configurado neste ambiente.', 'MERCADOPAGO_ACCESS_TOKEN'),
        navegador(navigator.onLine),
      ].join('');
    } catch {
      grade.innerHTML = carta({ titulo: 'Não consegui ler o status', chip: 'Erro', tom: 'chip-erro', borda: 'erro', texto: 'O servidor não respondeu. Suas conversas no WhatsApp continuam salvas.', acoes: '<button type="button" class="btn btn-escuro btn-sm" id="btn-tentar-status">Tentar de novo</button>' });
      $('btn-tentar-status').addEventListener('click', carregar);
    }
    grade.setAttribute('aria-busy', 'false');
  }

  async function iniciar() {
    await S.montarShell('estados');
    $('btn-atualizar-status').addEventListener('click', carregar);
    window.addEventListener('online', carregar);
    window.addEventListener('offline', carregar);
    carregar();
  }

  iniciar();
})();
