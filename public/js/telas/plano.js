/* Dofri — Plano e pagamento: planos, modalidades (à vista, 2–12×, metade, parcial) e histórico de cobranças */
(function () {
  const S = window.DOFRI;
  const { api, esc } = S;
  const $ = id => document.getElementById(id);
  const estado = { planos: [], cobrancas: [], atual: null, configurado: false, planoId: null, modo: 'avista', parcelas: 3, parcialReais: '' };
  const STATUS = { pendente: 'Aguardando pagamento', parcial: 'Pago parcialmente', pago: 'Pago', cancelada: 'Cancelada' };
  const RETORNO = {
    ok: 'Pagamento recebido pelo Mercado Pago. A confirmação chega por webhook e atualiza o histórico em instantes.',
    pendente: 'Pagamento pendente no Mercado Pago. Assim que for aprovado, o histórico é atualizado.',
    falhou: 'O pagamento não foi concluído. Nada foi cobrado; você pode tentar de novo.',
  };

  const brl = centavos => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const plano = () => estado.planos.find(p => p.id === estado.planoId);

  /** Mesma regra do servidor (src/billing/plans.ts): o resto de centavos vai na primeira parcela. */
  function parcelas(total, n) {
    const base = Math.floor(total / n);
    return Array.from({ length: n }, (_, i) => ({ numero: i + 1, centavos: i === 0 ? base + (total - base * n) : base }));
  }

  function agora() {
    const total = plano().precoCentavos;
    if (estado.modo === 'metade') return Math.ceil(total / 2);
    if (estado.modo === 'parcial') return Math.round(Number(estado.parcialReais) * 100) || 0;
    return total;
  }

  function parcialValido() {
    const c = agora();
    return c >= 1000 && c < plano().precoCentavos;
  }

  function renderPlanos() {
    $('planos-seletor').innerHTML = estado.planos.map(p => `
      <button type="button" class="plano-opt${p.id === estado.planoId ? ' ativo' : ''}" data-plano="${p.id}" aria-pressed="${p.id === estado.planoId}">
        <strong>${esc(p.nome)}${p.destaque ? ' · recomendado' : ''}</strong>
        <span class="kpi-valor num">${brl(p.precoCentavos)}<span class="un">/mês</span></span>
        <span class="kpi-detalhe">${esc(p.descricao)}</span>
        <span class="kpi-detalhe">${p.itens.map(esc).join(' · ')}</span>
      </button>`).join('');
    document.querySelectorAll('[data-plano]').forEach(b => b.addEventListener('click', () => { estado.planoId = b.dataset.plano; renderPlanos(); renderDetalhe(); }));
  }

  function detalheParcelado(total) {
    const linhas = parcelas(total, estado.parcelas).map(p => `<tr><td>${p.numero}ª</td><td class="num">${brl(p.centavos)}</td></tr>`).join('');
    return `
      <div class="campo">
        <label for="sel-parcelas">Número de parcelas</label>
        <select id="sel-parcelas" class="select">${Array.from({ length: 11 }, (_, i) => i + 2).map(n => `<option value="${n}"${n === estado.parcelas ? ' selected' : ''}>${n}× de ${brl(Math.floor(total / n))}</option>`).join('')}</select>
      </div>
      <p class="kpi-detalhe" style="margin-top:8px;">O Mercado Pago aplica o parcelamento no cartão. A soma das parcelas fecha exatamente em ${brl(total)}.</p>
      <table class="tabela-parcelas"><thead><tr><th>Parcela</th><th class="num">Valor</th></tr></thead><tbody>${linhas}</tbody></table>`;
  }

  function detalheParcial(total) {
    return `
      <div class="campo">
        <label for="inp-parcial">Valor a pagar agora (R$)</label>
        <input id="inp-parcial" class="input num" type="number" inputmode="decimal" min="10" max="${total / 100 - 0.01}" step="0.01" value="${esc(estado.parcialReais)}" aria-describedby="ajuda-parcial">
        <span class="campo-ajuda" id="ajuda-parcial">Mínimo de R$ 10,00 e menos que ${brl(total)}. O saldo fica registrado e pode ser pago depois.</span>
      </div>
      <p class="kpi-detalhe" id="saldo-parcial" style="margin-top:8px;"></p>`;
  }

  function renderDetalhe() {
    document.querySelectorAll('[data-mod]').forEach(b => {
      const ativo = b.dataset.mod === estado.modo;
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-checked', ativo ? 'true' : 'false');
    });
    const total = plano().precoCentavos;
    const alvo = $('detalhe-modalidade');
    if (estado.modo === 'avista') alvo.innerHTML = `<p>Você paga <strong class="num">${brl(total)}</strong> de uma vez, por Pix, cartão ou boleto, no checkout.</p>`;
    if (estado.modo === 'metade') alvo.innerHTML = `<p>Agora: <strong class="num">${brl(agora())}</strong>. Saldo de <strong class="num">${brl(total - agora())}</strong> fica registrado para pagar depois.</p>`;
    if (estado.modo === 'parcelado') {
      alvo.innerHTML = detalheParcelado(total);
      S.melhorarControles(alvo);
      $('sel-parcelas').addEventListener('change', e => {
        estado.parcelas = Number(e.target.value);
        renderDetalhe();
        const sel = $('sel-parcelas');
        if (sel && sel._focar) sel._focar();
      });
    }
    if (estado.modo === 'parcial') {
      alvo.innerHTML = detalheParcial(total);
      $('inp-parcial').addEventListener('input', e => { estado.parcialReais = e.target.value; atualizarSaldoParcial(); atualizarBotao(); });
      atualizarSaldoParcial();
    }
    atualizarBotao();
  }

  function atualizarSaldoParcial() {
    const total = plano().precoCentavos;
    $('saldo-parcial').textContent = parcialValido() ? `Agora ${brl(agora())} · saldo de ${brl(total - agora())} a pagar depois.` : '';
  }

  function atualizarBotao() {
    const botao = $('btn-pagar');
    const aviso = $('aviso-config');
    aviso.hidden = estado.configurado;
    if (!estado.configurado) aviso.innerHTML = `${S.ico('alert')}<span><strong>Pagamento não configurado neste ambiente.</strong> Defina <code>MERCADOPAGO_ACCESS_TOKEN</code> e <code>MERCADOPAGO_WEBHOOK_SECRET</code> para abrir o Checkout Pro. As cobranças só são geradas com o checkout ativo.</span>`;
    botao.disabled = !estado.configurado || (estado.modo === 'parcial' && !parcialValido());
    botao.textContent = estado.modo === 'avista' || estado.modo === 'parcelado' ? `Pagar ${brl(plano().precoCentavos)}` : `Pagar ${brl(agora())} agora`;
  }

  async function pagar() {
    const botao = $('btn-pagar');
    botao.disabled = true;
    const corpo = { planId: estado.planoId, mode: estado.modo };
    if (estado.modo === 'parcelado') corpo.installments = estado.parcelas;
    if (estado.modo === 'parcial') corpo.partialReais = Number(estado.parcialReais);
    try {
      const r = await api.post('/plano/cobrancas', corpo);
      window.location.assign(r.checkoutUrl);
    } catch {
      S.toast('Não foi possível abrir o checkout agora. Confira os dados e tente de novo.', 'erro');
      atualizarBotao();
    }
  }

  async function pagarSaldo(id, botao) {
    botao.disabled = true;
    try {
      const r = await api.post(`/plano/cobrancas/${id}/saldo`, {});
      window.location.assign(r.checkoutUrl);
    } catch {
      S.toast('Não foi possível abrir o checkout do saldo.', 'erro');
      botao.disabled = false;
    }
  }

  async function cancelar(id, botao) {
    const c = estado.cobrancas.find(x => x.id === id);
    const temPago = c && c.pagoCentavos > 0;
    const confirmado = await S.confirmar({
      titulo: 'Cancelar esta cobrança?',
      texto: temPago
        ? `O link de pagamento deixa de valer. O que já foi pago (${brl(c.pagoCentavos)}) continua registrado e o recibo segue disponível.`
        : 'O link de pagamento deixa de valer. Nada foi cobrado até agora, e uma nova cobrança pode ser criada quando quiser.',
      rotulo: 'Cancelar cobrança',
      rotuloVoltar: 'Manter cobrança',
      perigo: true,
    });
    if (!confirmado) { botao.focus(); return; }
    try {
      await api.post(`/plano/cobrancas/${id}/cancelar`, {});
      const d = await api.get('/plano');
      Object.assign(estado, { cobrancas: d.cobrancas, atual: d.atual });
      renderAtual();
      renderHistorico();
      S.toast('Cobrança cancelada. Os pagamentos já recebidos continuam registrados.');
    } catch {
      S.toast('Não foi possível cancelar agora. Atualize a página e tente de novo.', 'erro');
    }
  }

  function renderHistorico() {
    const alvo = $('historico-lista');
    if (!estado.cobrancas.length) {
      alvo.innerHTML = '<p class="kpi-detalhe">Nenhuma cobrança ainda. Escolha um plano ao lado para começar.</p>';
      return;
    }
    alvo.innerHTML = estado.cobrancas.map(c => `
      <article class="cobranca">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
          <strong>Plano ${esc(c.plano)}</strong>
          <span class="chip ${c.status === 'pago' ? 'chip-sucesso' : c.status === 'cancelada' ? 'chip-neutro' : 'chip-atencao'}">${STATUS[c.status] || esc(c.status)}</span>
        </div>
        <span class="kpi-detalhe">${esc(c.data)} · ${esc(c.modalidade)}</span>
        <span class="kpi-detalhe">Pago <strong class="num">${brl(c.pagoCentavos)}</strong> de <strong class="num">${brl(c.totalCentavos)}</strong>${c.restanteCentavos > 0 ? ` · saldo <strong class="num">${brl(c.restanteCentavos)}</strong>` : ''}</span>
        <div class="cobranca-acoes">
          ${c.restanteCentavos > 0 && estado.configurado && c.status === 'parcial' ? `<button type="button" class="btn btn-secundario btn-sm" data-saldo="${c.id}">Pagar saldo de ${brl(c.restanteCentavos)}</button>` : ''}
          ${c.pagoCentavos > 0 ? `<a class="btn btn-secundario btn-sm" href="recibo.html?id=${encodeURIComponent(c.id)}">${S.ico('recibo')}<span>Ver recibo</span></a>` : ''}
          ${c.status === 'pendente' || c.status === 'parcial' ? `<button type="button" class="btn btn-fantasma btn-sm" data-cancelar="${c.id}">Cancelar cobrança</button>` : ''}
        </div>
      </article>`).join('');
    alvo.querySelectorAll('[data-cancelar]').forEach(b => b.addEventListener('click', () => cancelar(b.dataset.cancelar, b)));
    alvo.querySelectorAll('[data-saldo]').forEach(b => b.addEventListener('click', () => pagarSaldo(b.dataset.saldo, b)));
  }

  function renderAtual() {
    const chip = $('chip-plano-atual');
    const p = estado.atual && estado.planos.find(x => x.id === estado.atual.planId);
    chip.hidden = !p;
    if (p) chip.textContent = `Plano ${p.nome} · ${brl(p.precoCentavos)}/mês${estado.atual.status === 'saldo_pendente' ? ' · saldo pendente' : ''}`;
  }

  function retornoDoCheckout() {
    const chave = new URLSearchParams(window.location.search).get('pagamento');
    if (!chave || !RETORNO[chave]) return;
    const el = $('retorno-pagamento');
    el.textContent = RETORNO[chave];
    el.hidden = false;
  }

  async function iniciar() {
    await S.montarShell('plano');
    const d = await api.get('/plano');
    Object.assign(estado, { planos: d.planos, cobrancas: d.cobrancas, atual: d.atual, configurado: d.pagamentoConfigurado });
    estado.planoId = (d.atual && d.atual.planId) || (d.planos.find(p => p.destaque) || d.planos[0]).id;
    document.querySelectorAll('[data-mod]').forEach(b => b.addEventListener('click', () => { estado.modo = b.dataset.mod; renderDetalhe(); }));
    $('btn-pagar').addEventListener('click', pagar);
    renderAtual();
    renderPlanos();
    renderDetalhe();
    renderHistorico();
    retornoDoCheckout();
  }

  iniciar();
})();
