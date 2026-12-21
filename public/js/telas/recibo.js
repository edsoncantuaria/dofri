/* Dofri — recibo de uma cobrança: pagamentos aprovados, totais e impressão */
(function () {
  const S = window.DOFRI;
  const { api, esc } = S;
  const $ = id => document.getElementById(id);
  const brl = centavos => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const STATUS = { pendente: 'Aguardando pagamento', parcial: 'Pago parcialmente', pago: 'Pago', cancelada: 'Cobrança cancelada' };

  async function iniciar() {
    await S.montarShell('plano');
    $('ico-voltar').innerHTML = S.ico('voltar');
    $('btn-imprimir').addEventListener('click', () => window.print());
    const id = new URLSearchParams(location.search).get('id') || '';
    let recibo;
    try {
      recibo = await api.get(`/plano/cobrancas/${encodeURIComponent(id)}/recibo`);
    } catch {
      const erro = $('recibo-erro');
      erro.textContent = 'Recibo indisponível: a cobrança não existe ou ainda não tem pagamento aprovado.';
      erro.hidden = false;
      $('btn-imprimir').hidden = true;
      return;
    }
    const c = recibo.cobranca;
    $('r-plano').textContent = c.plano;
    $('r-negocio').textContent = recibo.negocio;
    $('r-id').textContent = c.id;
    $('r-modalidade').textContent = c.modalidade;
    $('r-data').textContent = c.data;
    $('r-status').textContent = STATUS[c.status] || c.status;
    $('r-pagamentos').innerHTML = recibo.pagamentos.map(p => `<tr><td>${esc(p.data)}</td><td class="mono">…${esc(p.referencia)}</td><td class="num">${brl(p.valorCentavos)}</td></tr>`).join('');
    $('r-totais').innerHTML = `
      <tr><th scope="row" colspan="2">Total pago</th><td class="num">${brl(c.pagoCentavos)}</td></tr>
      <tr><th scope="row" colspan="2">Valor do plano</th><td class="num">${brl(c.totalCentavos)}</td></tr>
      ${c.restanteCentavos > 0 ? `<tr><th scope="row" colspan="2">Saldo em aberto</th><td class="num">${brl(c.restanteCentavos)}</td></tr>` : ''}`;
    ['recibo-dados', 'recibo-tabela', 'recibo-nota'].forEach(x => { $(x).hidden = false; });
  }

  iniciar();
})();
