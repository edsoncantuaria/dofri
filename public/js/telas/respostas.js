/* Sineta — Minhas respostas aprovadas: lista por tema, editor markdown e prévia ao vivo */
(function () {
  const S = window.SINETA;
  const { esc, api } = S;
  const $ = id => document.getElementById(id);
  const estado = { respostas: [], tema: 'Todos', editandoId: null, tom: 'calorosa' };
  const PREFIXO = { direta: '', formal: 'Com certeza.', calorosa: 'Claro!' };

  const campos = () => ({
    titulo: $('edit-titulo').value.trim(),
    tema: $('edit-tema').value.trim(),
    status: $('edit-status').value,
    markdown: $('edit-md').value.trim(),
    palavras: $('edit-palavras').value.split(',').map(p => p.trim()).filter(Boolean),
  });

  function atualizarPrevia() {
    const { titulo, markdown } = campos();
    const prefixo = PREFIXO[estado.tom];
    $('previa-balao').innerHTML = (prefixo ? `<p>${prefixo}</p>` : '') + (markdown ? S.mdHtml(markdown) : '<p>Digite o conteúdo acima para ver a prévia.</p>');
    $('previa-fonte').textContent = `da resposta: ${titulo || 'Nova resposta'}`;
    const ativo = $('edit-status').value === 'ativa';
    const chip = $('editor-status-chip');
    chip.textContent = ativo ? 'Ativa' : 'Rascunho';
    chip.className = `chip ${ativo ? 'chip-sucesso' : 'chip-atencao'}`;
  }

  function carregarEditor(resp, rascunhoTitulo) {
    estado.editandoId = resp ? resp.id : null;
    $('editor-titulo').textContent = resp ? 'Editar resposta' : 'Nova resposta aprovada';
    $('edit-titulo').value = resp ? resp.titulo : rascunhoTitulo || '';
    $('edit-tema').value = resp ? resp.tema : (estado.respostas[0] ? estado.respostas[0].tema : 'Geral');
    $('edit-status').value = resp ? resp.status : 'ativa';
    $('edit-md').value = resp ? resp.markdown : '';
    $('edit-palavras').value = resp ? resp.palavras.join(', ') : '';
    const btn = $('btn-desativar-resp');
    btn.hidden = !resp;
    if (resp) btn.textContent = resp.status === 'ativa' ? 'Desativar' : 'Reativar';
    atualizarPrevia();
  }

  const temas = () => [...new Set(estado.respostas.map(r => r.tema))];

  function renderTemas() {
    $('lista-temas').innerHTML = temas().map(t => `<option value="${esc(t)}"></option>`).join('');
    const itens = ['Todos', ...temas()];
    const bar = $('temas-bar');
    bar.innerHTML = itens.map(t => {
      const n = t === 'Todos' ? estado.respostas.length : estado.respostas.filter(r => r.tema === t).length;
      return `<button type="button" class="filtro-pill ${estado.tema === t ? 'ativo' : ''}" data-tema="${esc(t)}"><span>${esc(t)}</span><span class="num">${n}</span></button>`;
    }).join('');
    bar.querySelectorAll('[data-tema]').forEach(b => b.addEventListener('click', () => { estado.tema = b.dataset.tema; renderTemas(); renderLista(); }));
  }

  function resumo(markdown) {
    const txt = S.mdPlano(markdown, ' · ');
    return txt.length > 140 ? `${txt.slice(0, 140).trimEnd()}…` : txt;
  }

  function renderLista() {
    const lista = $('resp-lista');
    const itens = estado.respostas.filter(r => estado.tema === 'Todos' || r.tema === estado.tema);
    if (!itens.length) {
      lista.innerHTML = '<div class="card"><h3 style="margin-bottom:6px;">Nenhuma resposta aprovada ainda</h3><p style="font-size:var(--fs-sm);color:var(--ameixa-media);">Sem respostas aprovadas, a assistente toca a sineta em toda pergunta. Crie a primeira ao lado ou importe modelos na configuração inicial.</p></div>';
      return;
    }
    lista.innerHTML = itens.map(r => `
      <article class="resp-item ${r.id === estado.editandoId ? 'selecionada' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
          <div>
            <h3 style="margin-bottom:4px;">${esc(r.titulo)}</h3>
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
              <span class="chip">${esc(r.tema)}</span>
              <span class="chip ${r.status === 'ativa' ? 'chip-sucesso' : 'chip-atencao'}">${r.status === 'ativa' ? 'Ativa' : 'Rascunho'}</span>
              <span class="num" style="font-size:var(--fs-xs);color:var(--ameixa-media);">${r.usos === 0 ? 'Ainda não usada' : `Usada ${r.usos}× no período`}</span>
            </div>
          </div>
          <button type="button" class="btn btn-secundario btn-sm" data-editar="${esc(r.id)}">Editar</button>
        </div>
        <p style="font-size:var(--fs-sm);color:var(--ameixa-media);">${esc(resumo(r.markdown))}</p>
      </article>`).join('');
    lista.querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => {
      carregarEditor(estado.respostas.find(x => x.id === b.dataset.editar));
      renderLista();
    }));
  }

  async function recarregar() {
    estado.respostas = (await api.get('/respostas?periodo=30d')).itens;
    renderTemas();
    renderLista();
  }

  async function salvar(e) {
    e.preventDefault();
    const dados = campos();
    if (!dados.titulo || !dados.markdown || !dados.tema) return;
    try {
      if (estado.editandoId) {
        await api.put(`/respostas/${estado.editandoId}`, dados);
        S.toast('Resposta atualizada!');
      } else {
        estado.editandoId = (await api.post('/respostas', dados)).id;
        S.toast('Nova resposta aprovada e salva!');
      }
    } catch (erro) {
      S.toast('Não consegui salvar. Confira título, tema e conteúdo.', 'erro');
      return;
    }
    await recarregar();
    carregarEditor(estado.respostas.find(x => x.id === estado.editandoId));
  }

  async function alternarStatus() {
    const r = estado.respostas.find(x => x.id === estado.editandoId);
    if (!r) return;
    const desativar = r.status === 'ativa';
    const ok = await S.confirmar({
      titulo: desativar ? 'Desativar esta resposta?' : 'Reativar esta resposta?',
      texto: desativar
        ? `A assistente vai parar de responder usando “${r.titulo}” e passará a tocar a sineta quando a pergunta for sobre isso. A resposta vira rascunho e nada é apagado.`
        : `A assistente volta a responder usando “${r.titulo}”.`,
      rotulo: desativar ? 'Desativar agora' : 'Reativar',
      perigo: desativar,
    });
    if (!ok) return;
    await api.put(`/respostas/${r.id}`, { titulo: r.titulo, tema: r.tema, status: desativar ? 'rascunho' : 'ativa', markdown: r.markdown, palavras: r.palavras });
    S.toast(desativar ? 'Resposta movida para rascunho.' : 'Resposta reativada!');
    await recarregar();
    carregarEditor(estado.respostas.find(x => x.id === r.id));
  }

  async function iniciar() {
    await S.montarShell('respostas');
    estado.tom = (await api.get('/assistente')).tone;
    await recarregar();
    const pergunta = new URLSearchParams(location.search).get('pergunta');
    if (pergunta) carregarEditor(null, pergunta.replace(/\?$/, ''));
    else carregarEditor(estado.respostas[0] || null);
    renderLista();
    $('btn-nova-resp').addEventListener('click', () => { carregarEditor(null); renderLista(); $('edit-titulo').focus(); });
    ['edit-titulo', 'edit-md', 'edit-status'].forEach(id => { $(id).addEventListener('input', atualizarPrevia); $(id).addEventListener('change', atualizarPrevia); });
    $('form-resp').addEventListener('submit', salvar);
    $('btn-desativar-resp').addEventListener('click', alternarStatus);
  }

  iniciar();
})();
