/* Sineta — Testar a assistente: chat de teste real, passa pelo mesmo motor do WhatsApp e não envia nada */
(function () {
  const S = window.SINETA;
  const { esc, api } = S;
  const $ = id => document.getElementById(id);
  const boxMsgs = $('sim-mensagens');
  const filaEl = $('sim-fila');
  const estado = { bot: 'Bia', ocupado: false, respostas: [], saudacao: '', tom: '' };
  const FORA_DA_BASE = 'Vocês aceitam coelho e hamster?';
  const esperar = ms => new Promise(r => setTimeout(r, S.reduzMovimento() ? 0 : ms));
  const ctx = () => ({ bot: estado.bot, cliente: 'Cliente (teste)', animar: true });

  function msgBotSineta(m) {
    return `
      <div class="msg msg-bot anim-balao">
        <div class="balao">${esc(m.texto)}</div>
        <div class="msg-meta anim-fonte">
          <span><span class="msg-autor">${esc(estado.bot)} (IA)</span> · ${esc(m.hora)}</span>
          <span class="chip chip-alerta badge-sineta tocou" data-sineta-disparada="true">${S.ico('sinetaOndas')}<span>Sineta${m.motivo ? ` · ${esc(m.motivo)}` : ''}</span></span>
          <span class="linha-duvida">${S.ico('alert')}<span>Dúvida</span></span>
        </div>
      </div>`;
  }

  const msgHtml = m => (m.autor === 'bot' && m.tocouSineta ? msgBotSineta(m) : S.msgHtml(m, ctx()));

  function saudacaoHtml() {
    return `<div class="msg msg-bot anim-balao"><div class="balao">${esc(estado.saudacao)}</div>
      <div class="msg-meta"><span><span class="msg-autor">${esc(estado.bot)} (IA)</span> · saudação configurada</span></div></div>`;
  }

  function filaVazia() {
    filaEl.innerHTML = '<p data-fila-vazia style="font-size:var(--fs-xs);color:var(--ameixa-media);">Nenhuma sineta tocada nesta conversa de teste.</p>';
  }

  function cartaoNaFila(pergunta, motivo) {
    const vazio = filaEl.querySelector('[data-fila-vazia]');
    if (vazio) vazio.remove();
    const cartao = document.createElement('div');
    cartao.className = 'fila-cartao entra';
    cartao.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong>Cliente (teste)</strong>
        <span class="chip chip-alerta badge-sineta tocou">${S.ico('sinetaOndas')}<span>Sineta · agora</span></span>
      </div>
      <p>${esc(pergunta)}</p>
      <span class="fila-motivo">${esc(motivo)}</span>`;
    filaEl.prepend(cartao);
  }

  async function atualizarContagens() {
    const [resp, lac] = await Promise.all([api.get('/respostas'), api.get('/lacunas?status=aberta')]);
    estado.respostas = resp.itens.filter(r => r.status === 'ativa');
    const n = lac.itens.length;
    $('sim-contagens').innerHTML = `${estado.respostas.length === 1 ? 'Resposta ativa' : 'Respostas ativas'} agora: <strong class="num">${estado.respostas.length}</strong> · ${n === 1 ? 'Lacuna aberta' : 'Lacunas abertas'}: <strong class="num">${n}</strong>`;
    $('sim-subtitulo').textContent = `Lendo ${S.plural(estado.respostas.length, 'resposta aprovada', 'respostas aprovadas')} · tom ${estado.tom}`;
    renderProntas();
    S.atualizarContadoresNav();
  }

  function renderProntas() {
    const perguntas = estado.respostas.slice(0, 3).map(r => ({ texto: r.titulo, fora: false }));
    perguntas.push({ texto: FORA_DA_BASE, fora: true });
    $('prontas-lista').innerHTML = perguntas.map(p => `
      <button type="button" class="btn-pronta" data-pergunta="${esc(p.texto)}" ${p.fora ? 'style="border-style:dashed;border-color:var(--ameixa-media);"' : ''}>
        ${esc(p.texto)}${p.fora ? '<span class="chip chip-atencao" style="margin-top:6px;">Provavelmente sem resposta na base</span>' : ''}
      </button>`).join('');
    $('prontas-lista').querySelectorAll('[data-pergunta]').forEach(b => b.addEventListener('click', () => enviar(b.dataset.pergunta)));
  }

  function ligarFonte(el) {
    const btn = el.querySelector('[data-fonte-id]');
    if (btn) btn.addEventListener("click", () => abrirFonte(btn.dataset.fonteId));
  }

  async function abrirFonte(id) {
    const r = (await api.get('/respostas')).itens.find(x => x.id === id);
    if (!r) return;
    S.abrirModal({
      titulo: r.titulo,
      corpoHtml: `<p style="font-size:var(--fs-sm);color:var(--ameixa-media);margin-bottom:10px;">Tema: <strong>${esc(r.tema)}</strong></p><div class="md-previa">${S.mdHtml(r.markdown)}</div>`,
      acoesHtml: '<a class="btn btn-escuro btn-sm" href="respostas.html">Editar resposta</a><button type="button" class="btn btn-secundario btn-sm" data-modal-fechar>Fechar</button>',
    });
  }

  async function enviar(texto) {
    const q = texto.trim();
    if (!q || estado.ocupado) return;
    estado.ocupado = true;
    boxMsgs.insertAdjacentHTML('beforeend', S.msgHtml({ autor: 'cliente', hora: 'agora', texto: q }, ctx()));
    boxMsgs.scrollTop = boxMsgs.scrollHeight;
    const pontos = S.reduzMovimento() ? null : S.digitando(boxMsgs, estado.bot);
    try {
      const [res] = await Promise.all([api.post('/testar', { texto: q }), esperar(900)]);
      if (pontos) pontos.remove();
      const el = document.createElement('div');
      if (res.sineta) {
        el.innerHTML = msgBotSineta({ texto: res.resposta, hora: 'agora', motivo: res.motivo });
        boxMsgs.appendChild(el.firstElementChild);
        S.tocarSinetaAnimacao($('sim-ico-sineta'));
        S.tocarSinetaAnimacao(boxMsgs.lastElementChild.querySelector('.sineta-ico'));
        cartaoNaFila(q, res.motivo);
        S.toast('A sineta tocou! Numa conversa real, a equipe seria avisada agora.');
      } else {
        el.innerHTML = S.msgHtml({ autor: 'bot', hora: 'agora', texto: res.resposta, fonteId: res.fonte && res.fonte.id, fonteTitulo: res.fonte && res.fonte.titulo, confianca: 'certeza' }, ctx());
        boxMsgs.appendChild(el.firstElementChild);
        ligarFonte(boxMsgs.lastElementChild);
      }
      boxMsgs.scrollTop = boxMsgs.scrollHeight;
      await atualizarContagens();
    } catch (erro) {
      if (pontos) pontos.remove();
      S.toast('Não consegui testar agora. Tente de novo em instantes.', 'erro');
    } finally {
      estado.ocupado = false;
    }
  }

  async function carregarTranscricao() {
    const { mensagens } = await api.get('/testar');
    boxMsgs.innerHTML = saudacaoHtml() + mensagens.map(m => msgHtml(m)).join('');
    boxMsgs.querySelectorAll('.msg-bot').forEach(ligarFonte);
    boxMsgs.scrollTop = boxMsgs.scrollHeight;
  }

  async function reiniciar() {
    await api.del('/testar');
    boxMsgs.innerHTML = saudacaoHtml();
    filaVazia();
    S.toast('Conversa de teste reiniciada.');
  }

  async function iniciar() {
    const sessao = await S.montarShell('testar');
    estado.bot = sessao.assistente.nome;
    const cfg = await api.get('/assistente');
    estado.saudacao = cfg.greeting || `Oi! Aqui é ${estado.bot}. Como posso ajudar?`;
    estado.tom = cfg.tone;
    $('sim-ico-sineta').innerHTML = S.ico('sineta');
    filaVazia();
    await carregarTranscricao();
    await atualizarContagens();
    $('sim-form').addEventListener('submit', e => { e.preventDefault(); const inp = $('sim-input'); const t = inp.value; inp.value = ''; enviar(t); });
    $('btn-limpar-sim').addEventListener('click', reiniciar);
  }

  iniciar();
})();
