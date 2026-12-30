/* Vozra — Caderno de lacunas: dúvidas sem resposta agrupadas, viram resposta aprovada */
(function () {
  const S = window.DOFRI;
  const { esc, api, ico } = S;
  const estado = { aba: 'abertas', ordem: 'perguntadas', categoria: '', termo: '', abertas: [], resolvidas: [], temas: [], bot: 'Bia' };
  const lista = document.getElementById('lista-lacunas');
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esperar = ms => new Promise(r => setTimeout(r, S.reduzMovimento() ? 0 : ms));
  const rotuloVerMais = n => (n === 1 ? `+ ver mais ${S.plural(n, 'mensagem', 'mensagens')}` : `+ ver outras ${S.plural(n, 'mensagem', 'mensagens')}`);
  const fonte = () => (estado.aba === 'abertas' ? estado.abertas : estado.resolvidas);

  async function carregar() {
    const [a, r, resp] = await Promise.all([api.get('/lacunas?status=aberta'), api.get('/lacunas?status=resolvida'), api.get('/respostas')]);
    estado.abertas = a.itens;
    estado.resolvidas = r.itens;
    estado.respostas = resp.itens;
    const temas = new Set(['Geral']);
    resp.itens.forEach(x => temas.add(x.tema));
    [...a.itens, ...r.itens].forEach(l => l.tema && temas.add(l.tema));
    estado.temas = [...temas];
    document.getElementById('filtro-cat').innerHTML = `<option value="">Todas categorias</option>${estado.temas.map(t => `<option>${esc(t)}</option>`).join('')}`;
  }

  function visiveis() {
    const termo = norm(estado.termo);
    return fonte().filter(l => {
      if (estado.categoria && l.tema !== estado.categoria) return false;
      if (!termo) return true;
      return norm([l.pergunta, l.tema, ...l.mencoes.map(m => `${m.cliente} ${m.trecho}`)].join(' ')).includes(termo);
    }).sort((a, b) => (estado.ordem === 'perguntadas' ? b.ocorrencias - a.ocorrencias : 0));
  }

  function situacaoHtml(sit) {
    if (sit.tipo === 'aguardando') return `<span class="lac-sit" data-situacao="aguardando">${ico('clock')}${sit.aguardando} aguardando</span>`;
    if (sit.tipo === 'manual') return `<span class="lac-sit lac-sit-manual" data-situacao="manual">${ico('check')}Respondida manualmente</span>`;
    return '<span class="lac-sit lac-sit-sem" data-situacao="sem">Sem conversa ativa</span>';
  }

  function acoesAbertaHtml(l) {
    const reais = l.mencoes.filter(m => !m.teste);
    const abrir = reais.length > 1
      ? `<button type="button" class="link-acao" data-ver-conversas="${l.id}">Ver conversas (${reais.length}) ${ico('arrow')}</button>`
      : reais[0] ? `<a class="link-acao" href="conversa.html?id=${encodeURIComponent(reais[0].conversaId)}">Abrir conversa ${ico('arrow')}</a>` : '';
    const ignorar = l.situacao.tipo === 'manual' ? '' : `<button type="button" class="btn btn-fantasma btn-sm arquivar" data-ignorar="${l.id}">${ico('archive')}<span>Ignorar lacuna</span></button>`;
    return `<div class="lacuna-acoes"><button type="button" class="btn btn-escuro btn-sm" data-virar="${l.id}">Virar resposta</button>${abrir}${ignorar}</div>`;
  }

  function cartaoAberto(l, i, entrada) {
    const [primeira, ...outras] = l.mencoes;
    const n = outras.length;
    return `
      <article class="lacuna-card ${entrada ? 'entra' : ''}" style="--i:${Math.min(i, 7)}" data-lacuna-card="${l.id}">
        <div class="lacuna-meta">
          <span class="chip freq freq-${Math.min(l.ocorrencias, 3)} num">${S.plural(l.ocorrencias, 'cliente perguntou', 'clientes perguntaram')}</span>
          ${l.tema ? `<span class="chip">${esc(l.tema)}</span>` : ''}
          <span>${esc(l.ultimaVez)}</span>
          ${situacaoHtml(l.situacao)}
        </div>
        <h2>“${esc(l.pergunta)}”</h2>
        <div class="lacuna-citacoes">
          ${primeira ? `<div class="lacuna-trecho"><span><strong>${esc(primeira.cliente)}:</strong> “${esc(primeira.trecho)}”</span>
            ${n ? `<button type="button" class="link-acao" data-expandir="${l.id}" aria-expanded="false" aria-controls="outras-${l.id}">${rotuloVerMais(n)}</button>` : ''}</div>` : ''}
          ${n ? `<div class="expande lacuna-outras" id="outras-${l.id}" inert><div><ul>
            ${outras.map(c => `<li><span><strong>${esc(c.cliente)}:</strong> “${esc(c.trecho)}”</span><span class="quando">${esc(c.quando)}</span></li>`).join('')}
          </ul></div></div>` : ''}
        </div>
        ${acoesAbertaHtml(l)}
      </article>`;
  }

  function cartaoResolvido(l, i, entrada) {
    const resp = estado.respostas.find(r => r.id === l.respostaId);
    return `
      <article class="lacuna-card ${entrada ? 'entra' : ''}" style="--i:${Math.min(i, 7)}" data-lacuna-card="${l.id}">
        <div class="lacuna-meta">
          <span class="chip chip-sucesso chip-conf${l.id === estado.aprovadaAgora ? ' carimbo' : ''}">${ico('check')}<span>Virou resposta aprovada</span></span>
          ${l.tema ? `<span class="chip">${esc(l.tema)}</span>` : ''}
          ${l.ocorrencias ? `<span class="chip num">${S.plural(l.ocorrencias, 'cliente perguntou', 'clientes perguntaram')}</span>` : ''}
        </div>
        <h2>“${esc(l.pergunta)}”</h2>
        ${resp ? `<div class="lacuna-resposta"><strong>Resposta criada: ${esc(resp.titulo)}</strong><p>${esc(S.mdPlano(resp.markdown))}</p></div>` : ''}
        <div class="lacuna-acoes"><a class="link-acao" href="respostas.html">Abrir em Respostas ${ico('arrow')}</a></div>
      </article>`;
  }

  function vazio() {
    if (estado.termo || estado.categoria) return '<div class="card"><h2 style="margin-bottom:6px;">Nenhuma lacuna com esses filtros</h2><p style="color: var(--tinta-2);margin-bottom:var(--sp-4);">Tente outra palavra ou outra categoria.</p><button type="button" class="btn btn-secundario btn-sm" id="btn-limpar">Limpar filtros</button></div>';
    if (estado.aba === 'abertas') return `<div class="card"><h2 style="margin-bottom:6px;">Nenhuma lacuna aberta</h2><p style="color: var(--tinta-2);margin-bottom:var(--sp-4);">Quando a ${esc(estado.bot)} não souber responder uma pergunta fora das regras de chamado, ela aparece aqui. Faça um teste para ver como funciona.</p><a class="btn btn-secundario btn-sm" href="testar.html">Testar a ${esc(estado.bot)}</a></div>`;
    return '<div class="card"><h2>Nenhuma lacuna virou resposta ainda</h2></div>';
  }

  function render(entrada) {
    document.getElementById('lac-total').textContent = estado.aba === 'abertas'
      ? S.plural(estado.abertas.length, 'lacuna aberta', 'lacunas abertas')
      : S.plural(estado.resolvidas.length, 'lacuna virou resposta', 'lacunas viraram resposta');
    const itens = visiveis();
    lista.innerHTML = itens.length ? itens.map((l, i) => (estado.aba === 'abertas' ? cartaoAberto(l, i, entrada) : cartaoResolvido(l, i, entrada))).join('') : vazio();
    S.aplicarNomeAssistente();
    const limpar = document.getElementById('btn-limpar');
    if (limpar) limpar.addEventListener('click', () => { estado.termo = ''; estado.categoria = ''; document.getElementById('busca').value = ''; const selCat = document.getElementById('filtro-cat'); selCat.value = ''; if (selCat._sincronizar) selCat._sincronizar(); render(true); });
    lista.querySelectorAll('[data-expandir]').forEach(btn => btn.addEventListener('click', () => {
      const alvo = document.getElementById(btn.getAttribute('aria-controls'));
      const abrir = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(abrir));
      alvo.classList.toggle('aberto', abrir);
      alvo.inert = !abrir;
      btn.textContent = abrir ? 'Ocultar outras mensagens' : rotuloVerMais(alvo.querySelectorAll('li').length);
    }));
    lista.querySelectorAll('[data-virar]').forEach(btn => btn.addEventListener('click', () => abrirEditor(estado.abertas.find(x => x.id === btn.dataset.virar))));
    lista.querySelectorAll('[data-ignorar]').forEach(btn => btn.addEventListener('click', () => confirmarIgnorar(estado.abertas.find(x => x.id === btn.dataset.ignorar))));
    lista.querySelectorAll('[data-ver-conversas]').forEach(btn => btn.addEventListener('click', () => abrirGaveta(estado.abertas.find(x => x.id === btn.dataset.verConversas))));
  }

  /* Gaveta "Ver conversas (N)": todas as conversas em que essa dúvida apareceu */
  function abrirGaveta(l) {
    const itens = l.mencoes.filter(m => !m.teste);
    S.abrirModal({
      titulo: `Conversas desta dúvida (${itens.length})`,
      corpoHtml: `<ul class="gaveta-lista">${itens.map(m => `
        <li><div><strong>${esc(m.cliente)}</strong>${m.pet ? ` <span class="gaveta-pet">${esc(m.pet)}</span>` : ''}<p>“${esc(m.trecho)}”</p><span class="quando">${esc(m.quando)}</span></div>
        <a class="btn btn-secundario btn-sm" href="conversa.html?id=${encodeURIComponent(m.conversaId)}">Abrir</a></li>`).join('')}</ul>`,
      acoesHtml: '<button type="button" class="btn btn-secundario btn-sm" data-modal-fechar>Fechar</button>',
    });
  }

  /* Remove a lacuna da lista: o cartão encolhe e some, os demais deslizam para cima (FLIP). */
  async function sairDaLista(id) {
    const card = lista.querySelector(`[data-lacuna-card="${id}"]`);
    if (card) card.classList.add('lacuna-saindo');
    await esperar(280);
    await carregar();
    S.flipLista(lista, '[data-lacuna-card]', 'data-lacuna-card', () => render(false));
  }

  async function confirmarIgnorar(l) {
    const ok = await S.confirmar({
      titulo: 'Ignorar esta lacuna?',
      texto: `“${l.pergunta}” sai do caderno sem criar resposta. Se outro cliente perguntar de novo, ela volta a aparecer.`,
      rotulo: 'Ignorar lacuna',
      perigo: true,
    });
    if (!ok) return;
    await api.post(`/lacunas/${l.id}/ignorar`);
    await sairDaLista(l.id);
    S.atualizarPontoNav();
    S.toast('Lacuna ignorada.');
  }

  function abrirEditor(l) {
    S.abrirModal({
      titulo: 'Virar resposta aprovada',
      corpoHtml: `
        <form id="form-virar-resp" novalidate style="display:flex;flex-direction:column;gap:14px;">
          <div class="campo"><label for="vr-titulo">Título da resposta</label>
            <input id="vr-titulo" class="input" type="text" maxlength="120" value="${esc(l.pergunta.replace(/\?$/, ''))}" required></div>
          <div class="campo"><label for="vr-tema">Tema</label>
            <input id="vr-tema" class="input" type="text" list="vr-temas" maxlength="60" value="${esc(l.tema || estado.temas[0] || 'Geral')}" required>
            <datalist id="vr-temas">${estado.temas.map(t => `<option value="${esc(t)}"></option>`).join('')}</datalist></div>
          <div class="campo"><label for="vr-md">Resposta que a ${esc(estado.bot)} vai usar</label>
            <textarea id="vr-md" class="textarea" rows="4" maxlength="4000" placeholder="Escreva a resposta oficial que você aprova para os clientes." required></textarea></div>
          <p class="erro-form" id="vr-erro" role="alert" hidden></p>
          <div class="modal-acoes" style="margin-top:8px;">
            <button type="button" class="btn btn-secundario btn-sm" data-modal-fechar>Cancelar</button>
            <button type="submit" class="btn btn-primario btn-sm">Aprovar e remover lacuna</button>
          </div>
        </form>`,
    });
    document.getElementById('vr-md').focus();
    document.getElementById('form-virar-resp').addEventListener('submit', async e => {
      e.preventDefault();
      if (!S.validar(e.currentTarget)) return;
      const titulo = document.getElementById('vr-titulo').value.trim();
      const tema = document.getElementById('vr-tema').value.trim();
      const markdown = document.getElementById('vr-md').value.trim();
      if (!titulo || !tema || !markdown) return;
      try {
        await api.post(`/lacunas/${l.id}/virar-resposta`, { titulo, tema, status: 'ativa', palavras: [], markdown });
      } catch {
        const alvo = document.getElementById('vr-erro');
        alvo.textContent = 'Não foi possível salvar a resposta. Confira os campos e tente de novo.';
        alvo.hidden = false;
        return;
      }
      const card = lista.querySelector(`[data-lacuna-card="${l.id}"]`);
      const alvoNav = [...document.querySelectorAll('[data-nav="respostas"]')].find(el => el.offsetParent !== null);
      estado.aprovadaAgora = l.id;
      S.fecharModal();
      const voo = S.voarChip(card, alvoNav, titulo.length > 28 ? `${titulo.slice(0, 27)}…` : titulo);
      await sairDaLista(l.id);
      await voo;
      if (alvoNav) S.animarClasse(alvoNav, 'pulso-badge');
      S.atualizarPontoNav();
      S.toast(`Resposta aprovada! A ${estado.bot} já sabe responder isso.`);
    });
  }

  function ligarControles() {
    document.getElementById('ico-busca').innerHTML = ico('search');
    document.querySelectorAll('[data-aba]').forEach(b => b.addEventListener('click', () => {
      estado.aba = b.dataset.aba;
      document.querySelectorAll('[data-aba]').forEach(x => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-selected', String(x === b)); });
      render(true);
    }));
    document.getElementById('busca').addEventListener('input', e => { estado.termo = e.target.value.trim(); render(false); });
    document.getElementById('filtro-cat').addEventListener('change', e => { estado.categoria = e.target.value; render(true); });
    document.getElementById('ordem').addEventListener('change', e => { estado.ordem = e.target.value; render(true); });
  }

  async function iniciar() {
    try {
      const sessao = await S.montarShell('lacunas');
      estado.bot = sessao.assistente.nome;
      await carregar();
    } catch {
      S.estadoErro(lista, () => location.reload());
      return;
    }
    ligarControles();
    render(true);
  }

  iniciar();
})();
