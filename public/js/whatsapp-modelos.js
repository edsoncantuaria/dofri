/* Bazex — modelos aprovados na Meta: o que pode ser enviado fora das 24 horas */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { api, esc, toast } = S;

  const campo = (id, rotulo, valor, extra = '') =>
    `<div class="campo"><label for="${id}">${rotulo}</label><input id="${id}" class="input" type="text" autocomplete="off" value="${esc(valor)}" ${extra}></div>`;

  const linha = m => `<fieldset class="conexao-modelo" data-modelo="${esc(m.id)}">
      <legend>${esc(m.nome)} <span class="chip ${m.aprovadoNaMeta ? 'chip-sucesso' : 'chip-atencao'}">${m.aprovadoNaMeta ? 'Nome registrado' : 'Sem aprovação registrada'}</span></legend>
      <p class="conexao-nota">${esc(m.corpo)}</p>
      <div class="grid-2">
        ${campo(`meta-nome-${m.id}`, 'Nome aprovado na Meta', m.nomeNaMeta, 'data-nome maxlength="512"')}
        ${campo(`meta-idioma-${m.id}`, 'Idioma', m.idioma, 'data-idioma maxlength="6"')}
      </div>
      <button type="button" class="btn btn-secundario btn-sm" data-salvar-modelo>Salvar modelo</button>
    </fieldset>`;

  const novo = `<fieldset class="conexao-modelo" data-novo-modelo>
      <legend>Novo modelo</legend>
      <div class="grid-2">
        ${campo('modelo-novo-titulo', 'Nome no painel', '', 'maxlength="80"')}
        ${campo('modelo-novo-meta', 'Nome aprovado na Meta', '', 'maxlength="512"')}
      </div>
      <div class="campo">
        <label for="modelo-novo-corpo">Texto aprovado (use {{nome}} onde a Meta tem {{1}})</label>
        <textarea id="modelo-novo-corpo" class="textarea" rows="3" maxlength="1024"></textarea>
      </div>
      ${campo('modelo-novo-idioma', 'Idioma', 'pt_BR', 'maxlength="6"')}
      <button type="button" class="btn btn-secundario btn-sm" id="btn-modelo-novo">Adicionar modelo</button>
    </fieldset>`;

  async function enviar(host, acao, sucesso) {
    try {
      await acao();
      toast(sucesso);
      await montarModelosMeta(host);
    } catch (e) {
      toast((e.detalhes && e.detalhes[0] && e.detalhes[0].mensagem) || 'Não foi possível salvar o modelo. Confira os campos.', 'erro');
    }
  }

  async function montarModelosMeta(host) {
    const { itens } = await api.get('/modelos');
    host.innerHTML = `<h3>Modelos aprovados</h3>
      <p class="conexao-nota">A Meta aprova o modelo no painel dela; aqui você só registra o nome e o idioma aprovados.</p>
      ${itens.map(linha).join('')}${novo}`;
    const valor = (el, seletor) => el.querySelector(seletor).value.trim();
    host.querySelectorAll('[data-modelo]').forEach(el => el.querySelector('[data-salvar-modelo]').addEventListener('click', () => enviar(host,
      () => api.put(`/modelos/${el.dataset.modelo}`, { metaName: valor(el, '[data-nome]'), metaLanguage: valor(el, '[data-idioma]') }),
      'Modelo salvo.')));
    host.querySelector('#btn-modelo-novo').addEventListener('click', () => enviar(host,
      () => api.post('/modelos', {
        nome: valor(host, '#modelo-novo-titulo'),
        corpo: valor(host, '#modelo-novo-corpo'),
        metaName: valor(host, '#modelo-novo-meta'),
        metaLanguage: valor(host, '#modelo-novo-idioma'),
      }),
      'Modelo adicionado.'));
  }

  S.montarModelosMeta = montarModelosMeta;
})(window);
