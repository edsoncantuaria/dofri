/* Sineta — Começar: cadastro e onboarding em 4 passos, tudo salvo no D1 */
(function () {
  const S = window.SINETA;
  const { api } = S;
  const $ = id => document.getElementById(id);
  const estado = { passo: 1, maximo: 1, logado: false, cidade: '', importou: false };
  const ERROS = {
    email_em_uso: 'Já existe uma conta com esse e-mail. Entre ou recupere a senha.',
    dados_invalidos: 'Confira os campos: e-mail válido e senha com pelo menos 8 caracteres.',
  };

  function mostrar(passo) {
    estado.passo = passo;
    estado.maximo = Math.max(estado.maximo, passo);
    [1, 2, 3, 4].forEach(n => { $(`step-${n}`).hidden = n !== passo; });
    document.querySelectorAll('[data-step]').forEach(b => {
      const n = Number(b.dataset.step);
      b.classList.toggle('ativo', n === passo);
      b.classList.toggle('feito', n < passo);
      b.disabled = n > estado.maximo;
      b.setAttribute('aria-selected', n === passo ? 'true' : 'false');
    });
    window.scrollTo({ top: 0 });
  }

  function erroPasso1(texto) {
    const el = $('erro-onb');
    el.textContent = texto;
    el.hidden = !texto;
  }

  function camposValidos(ids) {
    const invalido = ids.map($).find(el => !el.checkValidity());
    if (invalido) invalido.reportValidity();
    return !invalido;
  }

  async function salvarPasso1() {
    const ids = ['onb-negocio', 'onb-bot', ...(estado.logado ? [] : ['onb-nome', 'onb-email', 'onb-senha'])];
    if (!camposValidos(ids)) return false;
    erroPasso1('');
    try {
      if (!estado.logado) {
        await api.post('/auth/registrar', { negocio: $('onb-negocio').value, nome: $('onb-nome').value, email: $('onb-email').value, senha: $('onb-senha').value });
        estado.logado = true;
        $('bloco-conta').hidden = true;
        $('link-painel').hidden = false;
      }
      const cfg = await api.get('/assistente');
      await api.put('/assistente', { ...cfg, name: $('onb-bot').value });
      await api.put('/negocio', { nome: $('onb-negocio').value, cidade: estado.cidade });
      await S.carregarSessao(true);
      S.aplicarNomeAssistente();
      return true;
    } catch (erro) {
      erroPasso1(ERROS[erro.codigo] || 'Não consegui salvar agora. Tente de novo.');
      return false;
    }
  }

  async function prepararPasso2() {
    const sessao = await S.carregarSessao();
    $('onb-webhook').value = sessao.webhook.url;
    $('onb-negocio-id').value = sessao.webhook.negocio;
    await verificarWhatsapp();
  }

  async function verificarWhatsapp() {
    const r = await api.get('/whatsapp/status');
    const ok = r.status === 'conectado';
    $('wa-status-titulo').textContent = ok ? 'WhatsApp conectado' : 'Aguardando a primeira mensagem';
    $('wa-status-chip').textContent = ok ? 'Conectado' : 'Aguardando';
    $('wa-status-chip').className = `chip ${ok ? 'chip-sucesso' : ''}`;
    $('wa-status-texto').textContent = ok
      ? `O gateway já entregou ${r.mensagensRecebidas} ${r.mensagensRecebidas === 1 ? 'mensagem' : 'mensagens'} reais.`
      : 'A conexão só conta como feita depois que o gateway entregar uma mensagem real. Você pode continuar e conectar depois.';
  }

  async function importar(corpo) {
    const resumo = $('md-resumo');
    try {
      const r = await api.post('/respostas/importar', corpo);
      estado.importou = true;
      resumo.textContent = `${r.importadas} ${r.importadas === 1 ? 'resposta importada' : 'respostas importadas'}. Revise e ative em “Minhas respostas”.`;
      resumo.className = 'chip chip-sucesso';
    } catch (erro) {
      resumo.textContent = erro.codigo === 'nada_para_importar'
        ? 'Não encontrei títulos (#, ## ou ###) com texto abaixo. Cada título vira uma resposta.'
        : 'Não consegui importar agora. Tente de novo.';
      resumo.className = 'chip chip-atencao';
    }
    resumo.hidden = false;
  }

  function ligarImportacao() {
    $('opt-modelos').addEventListener('click', () => { if (!estado.importou) importar({ modelos: true }); });
    $('opt-colar').addEventListener('click', () => { $('box-colar-md').hidden = false; $('onb-md').focus(); });
    $('btn-importar-md').addEventListener('click', () => importar({ markdown: $('onb-md').value }));
    $('input-md').addEventListener('change', async e => {
      const arquivo = e.target.files[0];
      if (arquivo) importar({ markdown: await arquivo.text() });
    });
  }

  async function prepararPasso4() {
    const cfg = await api.get('/assistente');
    $('onb-horario').value = cfg.hours.segSex;
    $('onb-resp').value = cfg.responsible;
    $('regra-reclamacao').checked = cfg.rules.humanRequest && cfg.rules.complaint;
  }

  async function concluir() {
    if (!camposValidos(['onb-horario', 'onb-resp'])) return;
    const botao = $('btn-concluir-onb');
    botao.disabled = true;
    try {
      const cfg = await api.get('/assistente');
      const regra = $('regra-reclamacao').checked;
      await api.put('/assistente', {
        ...cfg,
        hours: { ...cfg.hours, segSex: $('onb-horario').value },
        responsible: $('onb-resp').value,
        rules: { ...cfg.rules, humanRequest: regra, complaint: regra },
      });
      await api.put('/negocio', { nome: $('onb-negocio').value, cidade: estado.cidade, concluirOnboarding: true });
      location.assign('/conversas.html');
    } catch {
      S.toast('Não consegui concluir agora. Tente de novo.', 'erro');
      botao.disabled = false;
    }
  }

  async function ir(destino) {
    if (estado.passo === 1 && destino > 1 && !(await salvarPasso1())) return;
    if (destino === 2) await prepararPasso2();
    if (destino === 4) await prepararPasso4();
    mostrar(destino);
  }

  async function carregarConta() {
    if (!(await api.get('/auth/sessao')).logado) return;
    estado.logado = true;
    const sessao = await S.carregarSessao(true);
    estado.cidade = sessao.negocio.cidade || '';
    $('bloco-conta').hidden = true;
    $('link-painel').hidden = false;
    $('onb-negocio').value = sessao.negocio.nome;
    $('onb-bot').value = sessao.assistente.nome;
    $('btn-passo-1').textContent = 'Continuar para WhatsApp';
  }

  async function iniciar() {
    $('onb-logo').innerHTML = S.ico('sineta');
    await carregarConta();
    document.querySelectorAll('[data-proximo]').forEach(b => b.addEventListener('click', () => ir(Number(b.dataset.proximo))));
    document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => ir(Number(b.dataset.step))));
    $('btn-wa-verificar').addEventListener('click', verificarWhatsapp);
    $('btn-concluir-onb').addEventListener('click', concluir);
    ligarImportacao();
    mostrar(1);
  }

  iniciar();
})();
