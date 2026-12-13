/* Bazex — landing: conversa de exemplo animada, resumo para a equipe e planos reais da API */
(function () {
  const S = window.SINETA;
  const $ = id => document.getElementById(id);
  const BOT = 'Assistente';
  const MSG_CHAMADO = 'Essa pergunta não tem resposta aprovada. A conversa foi passada para a equipe continuar com você.';
  const EXEMPLO = {
    cliente: 'Cliente',
    mensagens: [
      { autor: 'cliente', hora: '10:02', texto: 'Oi! Quanto custa o banho para um cachorro médio?' },
      { autor: 'bot', hora: '10:02', texto: 'O banho completo para porte médio (10 a 22 kg) sai por R$ 75, com limpeza de ouvido e corte de unhas.', fonteId: 'exemplo', fonteTitulo: 'Preços de banho por porte', confianca: 'certeza' },
      { autor: 'cliente', hora: '10:03', texto: 'E vocês aceitam gato bravo no banho e tosa?' },
      { autor: 'bot', hora: '10:03', texto: MSG_CHAMADO, tocouSineta: true, motivo: 'Pergunta sem resposta aprovada' },
    ],
    resumo: {
      id: 'exemplo',
      motivoSineta: 'Pergunta sem resposta aprovada',
      resumoEquipe: {
        oQueQuer: 'Saber se o banho e tosa atende gato agitado.',
        jaRespondido: 'O preço do banho para porte médio, com a fonte citada.',
        sugestao: 'Responder pelo painel e transformar a dúvida em resposta aprovada.',
      },
    },
  };
  const esperar = ms => new Promise(r => setTimeout(r, S.reduzMovimento() ? 0 : ms));
  const reais = centavos => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const hero = $('hero-chat');
  const status = $('hero-status');
  const botao = $('btn-hero-tocar');
  let rodando = false;

  function estadoHero(final) {
    status.innerHTML = final
      ? `<span class="chip chip-alerta badge-sineta tocou troca-estado">${S.ico('sinetaOndas')}<span>Aguardando · equipe chamada</span></span>`
      : `<span class="chip troca-estado">${BOT} atendendo</span>`;
    if (final) S.tocarSinetaAnimacao(status.querySelector('.sineta-ico'));
  }

  function mostrar(passo) {
    passo.hidden = false;
    S.animarClasse(passo, 'anim-balao');
    hero.scrollTop = hero.scrollHeight;
  }

  async function digitar() {
    const el = S.digitando(hero, BOT);
    await esperar(1000);
    el.remove();
  }

  /* pergunta → digita → responde com fonte → pergunta sem resposta → digita → chama a equipe */
  async function ciclo(passos) {
    if (rodando) return;
    rodando = true;
    botao.disabled = true;
    hero.removeAttribute('data-pronto');
    passos.forEach(p => { p.hidden = true; });
    estadoHero(false);
    await esperar(350);
    mostrar(passos[0]);
    await esperar(500);
    await digitar();
    mostrar(passos[1]);
    await esperar(1300);
    mostrar(passos[2]);
    await esperar(500);
    await digitar();
    mostrar(passos[3]);
    estadoHero(true);
    hero.setAttribute('data-pronto', 'true');
    botao.disabled = false;
    rodando = false;
  }

  function montarHero() {
    hero.innerHTML = EXEMPLO.mensagens
      .map((m, i) => S.msgHtml(m, { bot: BOT, cliente: EXEMPLO.cliente }).replace('<div class="msg ', `<div data-passo="${i + 1}" class="msg `))
      .join('');
    $('hero-sub').textContent = 'Conversa de exemplo · WhatsApp';
    $('hero-rodape').textContent = 'Exemplo ilustrativo, sem dados reais';
    hero.querySelectorAll('[data-fonte-id]').forEach(btn => btn.addEventListener('click', () => S.abrirModal({
      titulo: 'Preços de banho por porte',
      corpoHtml: `<div class="md-previa">${S.mdHtml('### Banho completo\n- Porte pequeno (até 10 kg): R$ 55\n- Porte médio (10 a 22 kg): R$ 75\n- Porte grande (acima de 22 kg): R$ 95')}</div>`,
      acoesHtml: '<button type="button" class="btn btn-secundario btn-sm" data-modal-fechar>Fechar</button>',
    })));
    const passos = [...hero.querySelectorAll('[data-passo]')];
    botao.addEventListener('click', () => {
      S.toast('Chamado enviado: a equipe recebeu o resumo da conversa.');
      if (S.reduzMovimento()) S.tocarSinetaAnimacao(status.querySelector('.sineta-ico'));
      else ciclo(passos);
    });
    if (S.reduzMovimento()) { hero.setAttribute('data-pronto', 'true'); estadoHero(true); } else ciclo(passos);
  }

  function montarResumo() {
    const caixa = $('landing-resumo');
    caixa.innerHTML = S.resumoEquipeHtml(EXEMPLO.resumo, true, { titulo: 'Resumo para a equipe' });
  }

  function planoHtml(p) {
    return `
      <article class="plano-card ${p.destaque ? 'destaque' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <h3>Plano ${S.esc(p.nome)}</h3>
          ${p.destaque ? '<span class="chip">Recomendado</span>' : ''}
        </div>
        <div>
          <div class="plano-preco">${reais(p.precoCentavos)}<span style="font-size:var(--fs-sm);font-weight:500;">/mês</span></div>
          <div style="font-size:var(--fs-xs);margin-top:4px;opacity:0.85;">ou em até 12× no cartão</div>
        </div>
        <p style="font-size:var(--fs-sm);opacity:0.88;">${S.esc(p.descricao)}</p>
        <ul class="plano-lista">${p.itens.map(i => `<li>${S.ico('check')}<span>${S.esc(i)}</span></li>`).join('')}</ul>
        <a class="btn ${p.destaque ? 'btn-claro' : 'btn-secundario'} btn-bloco plano-cta" href="comecar.html">Escolher plano ${S.esc(p.nome)}</a>
      </article>`;
  }

  async function montarPlanos() {
    try {
      const { planos } = await S.api.get('/planos');
      $('landing-planos').innerHTML = planos.map(planoHtml).join('');
    } catch {
      $('landing-planos').innerHTML = '<p class="pagina-apoio">Não foi possível carregar os planos agora. Recarregue a página em instantes.</p>';
    }
  }

  ['logo-marca', 'footer-marca'].forEach(id => { $(id).innerHTML = S.ico('marca'); });
  $('palco-sineta-ico').innerHTML = S.ico('sineta');
  $('seta-lacuna').innerHTML = S.ico('arrow');
  $('btn-palco-sineta').addEventListener('click', () => {
    S.tocarSinetaAnimacao($('palco-sineta-ico'));
    S.toast('Chamado enviado: a equipe recebeu o resumo da conversa.');
  });
  montarHero();
  montarResumo();
  montarPlanos();
})();
