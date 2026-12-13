/* Bazex — conexão do WhatsApp: escolha do provedor (WAHA ou Meta Cloud API) e estado real de cada um */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { api, esc, toast } = S;

  const INFO = {
    escolha: ['Qual provedor escolher', 'WAHA conecta o seu número como o WhatsApp Web: é rápido, mas é uma conexão não oficial. A Meta Cloud API é a via oficial: exige mais preparo, mas não depende de uma conexão que o WhatsApp pode barrar.'],
    waha: ['WAHA: conexão não oficial', 'A conexão com o seu número usa o mesmo caminho do WhatsApp Web, com leitura de QR code. Funciona em minutos e sem aprovação da Meta. O risco: não é uma conexão oficial, então o WhatsApp pode bloquear o número se detectar uso automatizado. Prefira um número que você aceite arriscar e evite mensagens em massa.'],
    meta: ['Meta Cloud API: conexão oficial', 'É a API oficial do WhatsApp. Exige uma conta business verificada na Meta e um número cadastrado nela. Depois de 24 horas sem mensagem do cliente, só vai um modelo de mensagem aprovado pela Meta. Em troca, não há risco de bloqueio por conexão não oficial.'],
    segredos: ['Onde ficam as chaves da Meta', 'O token de acesso, o app secret e o token de verificação ficam como secrets do servidor (wrangler secret put), nunca no banco de dados nem nesta tela. Aqui você só informa o identificador do número, que não é segredo.'],
  };

  const info = (chave, rotulo) =>
    `<button type="button" class="btn-info" aria-expanded="false" aria-label="${esc(rotulo)}" data-info-titulo="${esc(INFO[chave][0])}" data-info="${esc(INFO[chave][1])}">i</button>`;
  const chip = (ok, sim, nao) => `<span class="chip ${ok ? 'chip-sucesso' : 'chip-atencao'}">${ok ? sim : nao}</span>`;
  const campoCopia = (id, rotulo, valor) =>
    `<div class="campo"><label for="${id}">${rotulo}</label><input id="${id}" class="input num" type="text" readonly value="${esc(valor)}"></div>`;

  function opcao(id, titulo, desc, rotulo) {
    return `<div class="conexao-opcao-linha">
      <button type="button" class="conexao-opcao" data-provedor="${id}" id="conexao-${id}" aria-pressed="false"><strong>${titulo}</strong><span class="conexao-opcao-desc">${desc}</span></button>
      ${info(id, rotulo)}
    </div>`;
  }

  function painelWaha(d) {
    return `<div class="conexao-painel" data-painel="waha" hidden>
      <div class="conexao-estado">${chip(d.waha.configurado, 'Servidor configurado', 'Não configurado neste servidor')}
        <span class="conexao-nota">O WAHA entrega aqui; a resposta sai pelo n8n. O WAHA fica na sua rede.</span></div>
      <div class="grid-2">
        ${campoCopia('onb-webhook', 'URL que o WAHA chama (POST)', d.waha.webhook)}
        ${campoCopia('onb-negocio-id', 'Identificador do negócio', d.waha.negocio)}
      </div>
      <p class="campo-ajuda">O WAHA assina cada entrega com <code>WHATSAPP_HOOK_HMAC_KEY</code>. O número é pareado por QR code no painel do WAHA.</p>
    </div>`;
  }

  function painelMeta(d) {
    return `<div class="conexao-painel" data-painel="meta" hidden>
      <div class="conexao-estado">
        ${chip(d.meta.segredosNoServidor, 'Chaves no servidor', 'Chaves ausentes no servidor')}
        ${chip(Boolean(d.meta.numeroId), 'Número informado', 'Número não informado')}
        ${info('segredos', 'Onde ficam as chaves da Meta')}
      </div>
      <div class="campo">
        <label for="meta-numero-id">Identificador do número (phone_number_id)</label>
        <input id="meta-numero-id" class="input num" type="text" inputmode="numeric" maxlength="24" autocomplete="off" value="${esc(d.meta.numeroId)}">
        <span class="campo-ajuda">Painel da Meta: WhatsApp → Configuração da API. Só dígitos.</span>
      </div>
      ${campoCopia('meta-webhook', 'URL do webhook na Meta', d.meta.webhook)}
      <p class="campo-ajuda">Assine o campo <code>messages</code> e use o mesmo token de verificação configurado como secret.</p>
      <p class="campo-ajuda">O aviso de chamado para o número da equipe é texto livre: pela Meta, só chega se esse número escreveu para o seu nas últimas 24 horas.</p>
      <div class="conexao-modelos" id="conexao-modelos"></div>
    </div>`;
  }

  function estadoGeral(r) {
    const ok = r.status === 'conectado';
    return { ok, titulo: ok ? 'WhatsApp conectado' : 'Aguardando a primeira mensagem', chip: ok ? 'Conectado' : 'Aguardando',
      texto: ok ? `O provedor já entregou ${r.mensagensRecebidas} ${r.mensagensRecebidas === 1 ? 'mensagem' : 'mensagens'} reais.`
        : 'A conexão só conta como feita depois que o provedor entregar uma mensagem real. Você pode continuar e conectar depois.' };
  }

  async function atualizarStatus(raiz) {
    const e = estadoGeral(await api.get('/whatsapp/status'));
    raiz.querySelector('#wa-status-titulo').textContent = e.titulo;
    const c = raiz.querySelector('#wa-status-chip');
    c.textContent = e.chip;
    c.className = `chip ${e.ok ? 'chip-sucesso' : ''}`;
    raiz.querySelector('#wa-status-texto').textContent = e.texto;
  }

  function mostrarProvedor(raiz, id) {
    raiz.querySelectorAll('[data-provedor]').forEach(b => {
      const ativo = b.dataset.provedor === id;
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    });
    raiz.querySelectorAll('[data-painel]').forEach(p => { p.hidden = p.dataset.painel !== id; });
    raiz.dataset.provedor = id;
  }

  async function salvar(raiz) {
    const provedor = raiz.dataset.provedor;
    const metaNumeroId = provedor === 'meta' ? raiz.querySelector('#meta-numero-id').value.trim() : '';
    if (provedor === 'meta' && !metaNumeroId) {
      toast('Informe o identificador do número da Cloud API para usar a Meta.', 'erro');
      raiz.querySelector('#meta-numero-id').focus();
      return;
    }
    try {
      await api.put('/whatsapp', { provedor, metaNumeroId });
      toast('Provedor de WhatsApp salvo.');
      await montarConexaoWhatsapp(raiz);
    } catch (e) {
      toast(e.codigo === 'numero_em_uso'
        ? 'Esse identificador já está em uso por outro negócio.'
        : 'Não foi possível salvar. Confira o identificador do número e tente de novo.', 'erro');
    }
  }

  async function montarConexaoWhatsapp(raiz) {
    const d = await api.get('/whatsapp');
    raiz.innerHTML = `
      <div class="conexao-titulo"><h2>Conexão do WhatsApp</h2>${info('escolha', 'Como escolher o provedor')}</div>
      <div class="conexao-opcoes" role="group" aria-label="Provedor de WhatsApp">
        ${opcao('waha', 'WAHA', 'Rápido: conecta por QR code. Conexão não oficial, com risco de bloqueio do número.', 'Sobre o WAHA')}
        ${opcao('meta', 'Meta Cloud API', 'Oficial: exige conta business verificada e modelos aprovados fora das 24 horas.', 'Sobre a Meta Cloud API')}
      </div>
      ${painelWaha(d)}${painelMeta(d)}
      <div class="status-wa">
        <div class="conexao-estado"><strong id="wa-status-titulo"></strong><span class="chip" id="wa-status-chip"></span></div>
        <p id="wa-status-texto" class="conexao-nota"></p>
        <div class="conexao-acoes">
          <button type="button" class="btn btn-secundario btn-sm" id="btn-wa-verificar">Verificar conexão</button>
          <button type="button" class="btn btn-secundario btn-sm" id="btn-conexao-salvar">Salvar provedor</button>
        </div>
      </div>`;
    raiz.querySelectorAll('[data-provedor]').forEach(b => b.addEventListener('click', () => mostrarProvedor(raiz, b.dataset.provedor)));
    raiz.querySelector('#btn-wa-verificar').addEventListener('click', () => atualizarStatus(raiz));
    raiz.querySelector('#btn-conexao-salvar').addEventListener('click', () => salvar(raiz));
    mostrarProvedor(raiz, d.provedor);
    await S.montarModelosMeta(raiz.querySelector('#conexao-modelos'));
    await atualizarStatus(raiz);
  }

  S.montarConexaoWhatsapp = montarConexaoWhatsapp;
})(window);
