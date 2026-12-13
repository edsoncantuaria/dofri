/* Bazex — compositor único (split view e conversa cheia): abas Resposta/Nota interna, "/" e emoji */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const { ico, esc, mdPlano, toast } = S;
  const EMOJIS = ['🙂', '👍', '🙏', '🐶', '🐱', '🐾', '🛁', '✂️', '📅', '✅', '❤️', '😊'];
  const INFO_JANELA = 'O WhatsApp só permite texto livre até 24 horas depois da última mensagem do cliente. Depois disso, só um modelo de mensagem aprovado pode ser enviado para reabrir a conversa.';

  function semAcento(texto) {
    return String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function barraHtml(o) {
    return `
      <div class="compositor-barra">
        <span class="compositor-modo" data-modo>Resposta</span>
        <div class="compositor-ferramentas" role="toolbar" aria-label="Ferramentas da mensagem">
          <button type="button" class="btn-ferr" data-ferr="respostas" aria-haspopup="listbox" aria-expanded="false" aria-label="Inserir resposta aprovada (atalho: barra)">${ico('book')}<span class="btn-ferr-tecla" aria-hidden="true">/</span></button>
          <button type="button" class="btn-ferr" data-ferr="emoji" aria-haspopup="true" aria-expanded="false" aria-label="Inserir emoji">${ico('smile')}</button>
          <button type="button" class="btn-ferr" data-ferr="mais" aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações do compositor">…</button>
        </div>
        ${o.assumeAoEnviar ? '<button type="button" class="btn-info aviso-assumir" aria-expanded="false" aria-label="Sobre assumir ao enviar" data-info-titulo="Assumir ao enviar" data-info="Ao enviar uma resposta, esta conversa passa a ficar atribuída ao atendente e a assistente pausa aqui.">i</button>' : ''}
      </div>`;
  }

  function linhaHtml(o) {
    const modelos = (o.modelos || []).map(m => `<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join('');
    return `
      <div class="compositor-linha" data-linha-texto>
        <label for="${o.id}-texto" class="sr-only">Mensagem</label>
        <input id="${o.id}-texto" class="input" type="text" placeholder="Responder como ${esc(o.atendente)}…" autocomplete="off" maxlength="4000">
        <button type="submit" class="btn btn-escuro">Enviar</button>
      </div>
      <div class="compositor-janela" data-linha-modelo hidden>
        <p class="compositor-janela-aviso">
          <span>Fora da janela de 24 horas: só dá para enviar um modelo aprovado.</span>
          <button type="button" class="btn-info" aria-expanded="false" aria-label="Sobre a janela de 24 horas" data-info-titulo="Janela de 24 horas do WhatsApp" data-info="${esc(INFO_JANELA)}">i</button>
        </p>
        <div class="compositor-linha">
          <label for="${o.id}-modelo" class="sr-only">Modelo aprovado</label>
          <select id="${o.id}-modelo" class="select">${modelos || '<option value="">Nenhum modelo cadastrado</option>'}</select>
          <button type="button" class="btn btn-escuro" data-enviar-modelo ${modelos ? '' : 'disabled'}>Enviar modelo</button>
        </div>
      </div>`;
  }

  /**
   * Monta o compositor em `host`. opções: id, atendente, janelaAberta, assumeAoEnviar, respostas (ativas),
   * modelos, onEnviar(texto), onNota(texto), onModelo(id). Cada callback devolve uma Promise.
   */
  function montarCompositor(host, o) {
    host.innerHTML = `<form class="compositor" novalidate>${barraHtml(o)}${linhaHtml(o)}</form>`;
    const form = host.querySelector('form');
    const input = form.querySelector('input.input');
    const linhaTexto = form.querySelector('[data-linha-texto]');
    const linhaModelo = form.querySelector('[data-linha-modelo]');
    const btnResp = form.querySelector('[data-ferr="respostas"]');
    const btnEmoji = form.querySelector('[data-ferr="emoji"]');
    const btnMais = form.querySelector('[data-ferr="mais"]');
    let aba = 'resposta';
    let menu = null;

    function fechar() {
      if (menu) { menu.remove(); menu = null; }
      btnResp.setAttribute('aria-expanded', 'false');
      btnEmoji.setAttribute('aria-expanded', 'false');
      btnMais.setAttribute('aria-expanded', 'false');
    }
    function abrir(html, rotulo) {
      fechar();
      menu = document.createElement('div');
      menu.className = 'menu-flutuante';
      menu.setAttribute('role', 'dialog');
      menu.setAttribute('aria-label', rotulo);
      menu.innerHTML = html;
      form.appendChild(menu);
      return menu;
    }
    function inserir(texto) {
      input.value = (input.value && !input.value.startsWith('/') ? `${input.value} ` : '') + texto;
      fechar();
      input.focus();
    }
    function aplicarAba() {
      const nota = aba === 'nota';
      const bloqueado = !o.janelaAberta && !nota;
      form.querySelector('[data-modo]').textContent = nota ? 'Nota interna' : 'Resposta';
      linhaTexto.hidden = bloqueado;
      linhaModelo.hidden = !bloqueado;
      form.classList.toggle('compositor-nota', nota);
      form.querySelectorAll('.compositor-ferramentas .btn-ferr').forEach(b => { b.disabled = bloqueado; });
      input.placeholder = nota ? 'Nota interna: só a equipe vê, nada vai ao WhatsApp…' : `Responder como ${o.atendente}…`;
      const aviso = form.querySelector('.aviso-assumir');
      if (aviso) aviso.hidden = nota;
      fechar();
    }

    function listaRespostas(filtro) {
      const f = semAcento(filtro);
      const itens = o.respostas.filter(r => !f || semAcento(`${r.titulo} ${r.tema}`).includes(f));
      const m = abrir(`
        <div class="menu-titulo">Respostas aprovadas</div>
        <ul class="menu-lista" role="listbox" aria-label="Respostas aprovadas">
          ${itens.length ? itens.map(r => `
            <li role="presentation"><button type="button" role="option" class="menu-item" data-resp-id="${esc(r.id)}">
              <strong>${esc(r.titulo)}</strong><span>${esc(mdPlano(r.markdown))}</span>
            </button></li>`).join('') : '<li class="menu-vazio">Nenhuma resposta com esse nome.</li>'}
        </ul>`, 'Inserir resposta aprovada');
      btnResp.setAttribute('aria-expanded', 'true');
      m.querySelectorAll('[data-resp-id]').forEach(b => b.addEventListener('click', () => {
        const r = o.respostas.find(x => x.id === b.dataset.respId);
        input.value = '';
        inserir(mdPlano(r.markdown));
        toast(`Resposta “${r.titulo}” inserida. Revise antes de enviar.`);
      }));
    }

    btnMais.addEventListener('click', () => {
      if (menu && btnMais.getAttribute('aria-expanded') === 'true') { fechar(); return; }
      const m = abrir(`<ul class="menu-lista" role="menu" aria-label="Mais ações"><li role="presentation"><button type="button" role="menuitem" class="menu-item" data-trocar-modo><strong>${aba === 'nota' ? 'Voltar à resposta' : 'Nota interna'}</strong><span>${aba === 'nota' ? 'Mensagem que vai ao cliente' : 'Só a equipe vê, nada vai ao WhatsApp'}</span></button></li></ul>`, 'Mais ações do compositor');
      btnMais.setAttribute('aria-expanded', 'true');
      m.querySelector('[data-trocar-modo]').addEventListener('click', () => { aba = aba === 'nota' ? 'resposta' : 'nota'; aplicarAba(); input.focus(); });
    });
    btnResp.addEventListener('click', () => { if (menu && btnResp.getAttribute('aria-expanded') === 'true') fechar(); else listaRespostas(''); });
    btnEmoji.addEventListener('click', () => {
      if (menu && btnEmoji.getAttribute('aria-expanded') === 'true') { fechar(); return; }
      const m = abrir(`<div class="menu-emojis" role="group" aria-label="Emojis">${EMOJIS.map(e => `<button type="button" class="menu-emoji" data-emoji="${e}" aria-label="Inserir ${e}">${e}</button>`).join('')}</div>`, 'Inserir emoji');
      btnEmoji.setAttribute('aria-expanded', 'true');
      m.querySelectorAll('[data-emoji]').forEach(b => b.addEventListener('click', () => { input.value += b.dataset.emoji; fechar(); input.focus(); }));
    });
    input.addEventListener('input', () => {
      if (input.value.startsWith('/')) listaRespostas(input.value.slice(1));
      else if (menu && btnResp.getAttribute('aria-expanded') === 'true') fechar();
    });
    input.addEventListener('keydown', e => {
      if (!menu) return;
      if (e.key === 'Enter' && input.value.startsWith('/')) {
        e.preventDefault();
        const primeiro = menu.querySelector('[data-resp-id]');
        if (primeiro) primeiro.click();
      } else if (e.key === 'ArrowDown') {
        const primeiro = menu.querySelector('button');
        if (primeiro) { e.preventDefault(); primeiro.focus(); }
      }
    });
    form.addEventListener('keydown', e => {
      if (!menu) return;
      if (e.key === 'Escape') { e.stopPropagation(); fechar(); input.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const itens = [...menu.querySelectorAll('button')];
      const i = itens.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      itens[(i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length].focus();
    });
    document.addEventListener('click', e => { if (menu && !e.target.closest('.menu-flutuante, .compositor-ferramentas')) fechar(); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const texto = input.value.trim();
      if (!texto || (!o.janelaAberta && aba === 'resposta')) return;
      input.disabled = true;
      try {
        if (aba === 'nota') await o.onNota(texto); else await o.onEnviar(texto);
        input.value = '';
      } finally {
        input.disabled = false;
      }
    });
    form.querySelector('[data-enviar-modelo]').addEventListener('click', () => {
      const id = form.querySelector('select').value;
      if (id) o.onModelo(id);
    });

    aplicarAba();
    function inserirTexto(texto) {
      aba = 'resposta';
      aplicarAba();
      input.value = texto;
      input.focus();
    }
    return { focar: () => input.focus(), inserir: inserirTexto };
  }

  Object.assign(S, { montarCompositor });
})(window);
