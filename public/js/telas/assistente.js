/* Vozra — A assistente: identidade, tom, horário e regras da sineta, salvos no D1 */
(function () {
  const S = window.DOFRI;
  const { api } = S;
  const $ = id => document.getElementById(id);
  const PREVIA = {
    direta: 'Atendemos, sim. Quer agendar?',
    calorosa: 'Claro! Atendemos, sim. Posso ver um horário para você?',
    formal: 'Prezado(a), realizamos esse atendimento. Deseja agendar um horário?',
  };
  let tom = 'calorosa';

  function definirTom(valor) {
    tom = valor;
    document.querySelectorAll('[data-tom]').forEach(b => {
      const ativo = b.dataset.tom === valor;
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    });
    $('previa-tom-texto').textContent = PREVIA[valor];
  }

  const listaPalavras = txt => txt.split(',').map(p => p.trim()).filter(Boolean);

  function preencher(cfg, negocio) {
    $('ass-nome').value = cfg.name;
    $('ass-foto').value = cfg.photoUrl || '';
    $('ass-foto').dispatchEvent(new Event('change', { bubbles: true }));
    $('ass-negocio').value = negocio.nome;
    $('ass-saudacao').value = cfg.greeting;
    $('ass-fora').value = cfg.afterHours;
    $('hor-seg').value = cfg.hours.segSex;
    $('hor-sab').value = cfg.hours.sabado;
    $('hor-dom').value = cfg.hours.domingo;
    $('r-humano').checked = cfg.rules.humanRequest;
    $('r-reclamacao').checked = cfg.rules.complaint;
    $('r-preco-limite').checked = cfg.rules.valueAbove;
    $('r-valor').value = cfg.rules.valueAboveReais;
    $('r-palavras').value = cfg.rules.keywords.join(', ');
    $('dest-resp').value = cfg.responsible;
    $('dest-wa').value = cfg.notifyNumber;
    definirTom(cfg.tone);
  }

  function coletar(base) {
    return {
      name: $('ass-nome').value,
      photoUrl: $('ass-foto').value || '',
      tone: tom,
      greeting: $('ass-saudacao').value,
      afterHours: $('ass-fora').value,
      hours: { segSex: $('hor-seg').value, sabado: $('hor-sab').value, domingo: $('hor-dom').value },
      rules: {
        humanRequest: $('r-humano').checked,
        complaint: $('r-reclamacao').checked,
        noAnswer: true,
        valueAbove: $('r-preco-limite').checked,
        valueAboveReais: Number($('r-valor').value) || 0,
        keywords: listaPalavras($('r-palavras').value),
      },
      responsible: $('dest-resp').value,
      notifyPanel: true,
      notifyNumber: $('dest-wa').value,
      neverPromisePrice: base.neverPromisePrice,
    };
  }

  const ABAS = ['identidade', 'regras', 'whatsapp'];
  const abaDoHash = () => (ABAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : ABAS[0]);

  /* O CTA de salvar vale para os formulários; a conexão do WhatsApp tem o próprio botão */
  function ajustarSalvar() {
    const botao = $('btn-salvar-assistente');
    if (botao) botao.hidden = abaDoHash() === 'whatsapp';
  }

  function mostrarAba(nome) {
    document.querySelectorAll('[data-aba]').forEach(b => {
      const ativa = b.dataset.aba === nome;
      b.setAttribute('aria-selected', String(ativa));
      b.tabIndex = ativa ? 0 : -1;
    });
    document.querySelectorAll('[data-painel-aba]').forEach(p => { p.hidden = p.dataset.painelAba !== nome; });
    if (location.hash !== `#${nome}`) history.replaceState(null, '', `#${nome}`);
    ajustarSalvar();
  }

  function ligarAbas() {
    const abas = [...document.querySelectorAll('[data-aba]')];
    abas.forEach((b, i) => {
      b.addEventListener('click', () => mostrarAba(b.dataset.aba));
      b.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const alvo = abas[(i + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length];
        mostrarAba(alvo.dataset.aba);
        alvo.focus();
      });
    });
    window.addEventListener('hashchange', () => mostrarAba(abaDoHash()));
    if (location.hash) mostrarAba(abaDoHash());
  }

  async function salvar(base, cidade) {
    const form = $('form-assistente');
    if (!S.validar(form)) {
      // o primeiro campo com erro pode estar numa aba escondida
      const ruim = form.querySelector('[aria-invalid="true"]');
      if (ruim) { mostrarAba(ruim.closest('[data-painel-aba]').dataset.painelAba); ruim.focus(); }
      return;
    }
    const botao = $('btn-salvar-assistente');
    if (botao) botao.disabled = true;
    try {
      await api.put('/assistente', coletar(base));
      await api.put('/negocio', { nome: $('ass-negocio').value, cidade });
      await S.carregarSessao(true);
      await S.montarShell('assistente');
      ajustarSalvar();
      S.toast('Alterações salvas. A assistente já usa a nova configuração.');
    } catch {
      S.toast('Não foi possível salvar. Confira os campos e tente de novo.', 'erro');
    } finally {
      const atual = $('btn-salvar-assistente');
      if (atual) atual.disabled = false;
    }
  }

  async function iniciar() {
    ligarAbas();
    const sessao = await S.montarShell('assistente');
    const cfg = await api.get('/assistente');
    preencher(cfg, sessao.negocio);
    document.querySelectorAll('[data-tom]').forEach(b => b.addEventListener('click', () => definirTom(b.dataset.tom)));
    S.definirCta({ id: 'btn-salvar-assistente', rotulo: 'Salvar alterações', icone: 'check', aoClicar: () => salvar(cfg, sessao.negocio.cidade) });
    ajustarSalvar();
    $('form-assistente').addEventListener('submit', e => e.preventDefault());
    await S.montarConexaoWhatsapp($('conexao-whatsapp'));
  }

  iniciar();
})();
