/* Bazex — ações sobre uma conversa, iguais no painel lateral e na conversa cheia */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { ico, esc, api, toast, confirmar, menuAcoes, montarCompositor } = S;

  const ERROS = {
    janela_fechada: 'Fora da janela de 24 horas só um modelo aprovado pode ser enviado.',
    conversa_resolvida: 'Esta conversa já foi resolvida.',
    nao_encontrada: 'Esta conversa não foi encontrada.',
    confirmacao_necessaria: 'Confirme a ação para continuar.',
    modelo_invalido: 'Esse modelo não está disponível.',
    modelo_nao_aprovado: 'Esse modelo ainda não tem aprovação da Meta registrada. Informe o nome aprovado antes de usar fora das 24 horas.',
  };

  let dadosCompositor = null;
  function carregarDadosCompositor() {
    if (!dadosCompositor) {
      dadosCompositor = Promise.all([api.get('/respostas'), api.get('/modelos')]).then(([r, m]) => ({
        respostas: r.itens.filter(x => x.status === 'ativa'),
        modelos: m.itens,
      }));
    }
    return dadosCompositor;
  }

  /* Executa uma chamada da API e avisa o resultado; devolve true se deu certo */
  async function executar(chamada, sucesso) {
    try {
      const retorno = await chamada();
      if (sucesso) toast(sucesso);
      return retorno || true;
    } catch (erro) {
      toast(ERROS[erro.codigo] || 'Não foi possível concluir. Tente de novo.', 'erro');
      return false;
    }
  }

  const resolverConfirmando = async c => {
    const ok = await confirmar({
      titulo: 'Resolver esta conversa?',
      texto: `A conversa de ${c.cliente} sai da fila e vai para as resolvidas. O cliente não recebe nenhuma mensagem. Se ele escrever de novo, abre uma conversa nova.`,
      rotulo: 'Resolver conversa',
    });
    return ok ? executar(() => api.post(`/conversas/${c.id}/resolver`, { confirmado: true }), `Conversa de ${c.cliente} resolvida.`) : false;
  };

  const acoes = {
    assumir: c => executar(() => api.post(`/conversas/${c.id}/assumir`), `Você assumiu a conversa de ${c.cliente}. A ${S.nomeAssistente()} pausou aqui.`),
    devolver: c => executar(() => api.post(`/conversas/${c.id}/devolver`), `Conversa devolvida para ${S.nomeAssistente()}.`),
    resolver: resolverConfirmando,
    reabrir: c => executar(() => api.post(`/conversas/${c.id}/reabrir`), 'Conversa reaberta.'),
  };

  /* Botões do topo. "Resolver" só aparece direto depois de assumir; antes fica no menu "…" com confirmação (requisito 2). */
  function acoesTopoHtml(c, expandirHref) {
    const bot = esc(S.nomeAssistente());
    const naFila = c.status === 'sineta' || c.status === 'bot';
    const partes = [];
    if (naFila) partes.push('<button type="button" class="btn btn-primario btn-sm" data-acao="assumir">Assumir</button>');
    if (c.status === 'comigo') {
      partes.push(`<button type="button" class="btn btn-secundario btn-sm" data-acao="devolver">Devolver para ${bot}</button>`);
      partes.push('<button type="button" class="btn btn-suave btn-sm" data-acao="resolver">Resolver</button>');
    }
    if (naFila) {
      partes.push(`<span class="acoes-menu"><button type="button" class="btn btn-fantasma btn-icone" data-acao-menu aria-label="Mais ações da conversa">${ico('more')}</button></span>`);
    }
    if (c.status === 'resolvida') partes.push('<button type="button" class="btn btn-suave btn-sm" data-acao="reabrir">Reabrir conversa</button>');
    if (expandirHref) {
      partes.push(`<a class="btn btn-fantasma btn-icone" href="${expandirHref}" aria-label="Abrir conversa completa" data-dica="Abrir conversa completa">${ico('expand')}</a>`);
    }
    return partes.join('');
  }

  function ligarAcoesTopo(raiz, c, aoMudar) {
    raiz.querySelectorAll('[data-acao]').forEach(b => b.addEventListener('click', async () => {
      if (await acoes[b.dataset.acao](c)) aoMudar(b.dataset.acao);
    }));
    const menu = raiz.querySelector('[data-acao-menu]');
    if (menu) {
      menuAcoes(menu, [{ rotulo: 'Resolver sem responder…', perigo: true, onClick: async () => { if (await acoes.resolver(c)) aoMudar('resolver'); } }]);
    }
  }

  /* Compositor da conversa: mesmo componente no painel e na tela cheia */
  async function montarCompositorConversa(host, c, aoMudar) {
    const dados = await carregarDadosCompositor();
    const sessao = await S.carregarSessao();
    const enviar = (corpo, sucesso) => executar(() => api.post(`/conversas/${c.id}/responder`, corpo)).then(retorno => {
      if (!retorno) return;
      if (retorno.delivery === 'enviada') toast(sucesso);
      else toast('A mensagem ficou salva, mas não saiu pelo WhatsApp. Confira o Status do sistema.', 'erro');
      aoMudar('responder');
    });
    return montarCompositor(host, {
      id: `comp-${c.id}`,
      atendente: sessao.usuario.nome,
      janelaAberta: c.janelaAberta,
      assumeAoEnviar: c.status === 'sineta' || c.status === 'bot',
      respostas: dados.respostas,
      modelos: dados.modelos,
      onEnviar: texto => enviar({ texto }, 'Resposta enviada.'),
      onModelo: modeloId => enviar({ modeloId }, 'Modelo enviado.'),
      onNota: texto => executar(() => api.post(`/conversas/${c.id}/nota`, { texto }), 'Nota interna salva.').then(ok => ok && aoMudar('nota')),
    });
  }

  function abrirFonte(id, respostas) {
    const r = respostas.find(x => x.id === id);
    if (!r) return;
    S.abrirModal({
      titulo: r.titulo,
      corpoHtml: `<p style="font-size:var(--fs-sm);color: var(--tinta-2);margin-bottom:10px;">Tema: <strong>${esc(r.tema)}</strong></p><div class="md-previa">${S.mdHtml(r.markdown)}</div>`,
      acoesHtml: '<a class="btn btn-escuro btn-sm" href="respostas.html">Editar resposta</a><button type="button" class="btn btn-secundario btn-sm" data-modal-fechar>Fechar</button>',
    });
  }

  async function ligarFontes(raiz) {
    const botoes = raiz.querySelectorAll('[data-fonte-id]');
    if (!botoes.length) return;
    const { respostas } = await carregarDadosCompositor();
    const todas = (await api.get('/respostas')).itens.concat(respostas);
    botoes.forEach(b => b.addEventListener('click', () => abrirFonte(b.dataset.fonteId, todas)));
  }

  Object.assign(S, { conversaAcoes: { acoes, acoesTopoHtml, ligarAcoesTopo, montarCompositorConversa, ligarFontes, executar } });
})(window);
