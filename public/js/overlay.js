/* Vozra — toast, modal próprio (alertdialog) e popover ⓘ acessível */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});
  const { ico, esc } = S;
  /* Toast não-intrusivo */
  function toast(mensagem, tipo) {
    let pilha = document.getElementById('toast-pilha');
    if (!pilha) {
      pilha = document.createElement('div');
      pilha.id = 'toast-pilha';
      pilha.className = 'toast-pilha';
      document.body.appendChild(pilha);
    }
    const el = document.createElement('div');
    el.className = 'toast' + (tipo === 'erro' ? ' toast-erro' : '');
    el.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
    el.innerHTML = `${ico(tipo === 'erro' ? 'alert' : 'check')}<span>${esc(mensagem)}</span><button type="button" class="toast-fechar" aria-label="Fechar aviso">${ico('close')}</button>`;
    pilha.appendChild(el);
    const sair = () => {
      el.classList.add('saindo');
      setTimeout(() => el.remove(), 180);
    };
    el.querySelector('.toast-fechar').addEventListener('click', sair);
    setTimeout(sair, 3400);
  }

  /* Modal próprio (alertdialog/dialog) com foco preso e Esc */
  let modalAnteriorFoco = null;
  function abrirModal({ titulo, corpoHtml, acoesHtml, alerta = false }) {
    fecharModal();
    modalAnteriorFoco = document.activeElement;
    const fundo = document.createElement('div');
    fundo.className = 'modal-fundo';
    fundo.id = 'sineta-modal-fundo';
    fundo.innerHTML = `
      <div class="modal-caixa" role="${alerta ? 'alertdialog' : 'dialog'}" aria-modal="true" aria-labelledby="sineta-modal-titulo">
        <div class="modal-topo">
          <h2 id="sineta-modal-titulo">${esc(titulo)}</h2>
          <button type="button" class="btn btn-fantasma btn-sm" data-modal-fechar aria-label="Fechar janela">${ico('close')}</button>
        </div>
        <div class="modal-corpo">${corpoHtml}</div>
        ${acoesHtml ? `<div class="modal-acoes">${acoesHtml}</div>` : ''}
      </div>
    `;
    document.body.appendChild(fundo);
    fundo.addEventListener('click', e => {
      if (e.target === fundo || e.target.closest('[data-modal-fechar]')) fecharModal();
    });
    const foco = fundo.querySelector('button, input, textarea, select, a');
    if (foco) foco.focus();

    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        fecharModal();
      } else if (e.key === 'Tab') {
        const focaveis = fundo.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
        if (!focaveis.length) return;
        const first = focaveis[0];
        const last = focaveis[focaveis.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    };
    fundo._onKey = onKey;
    document.addEventListener('keydown', onKey);
    return fundo;
  }

  function fecharModal() {
    const fundo = document.getElementById('sineta-modal-fundo');
    if (!fundo) return;
    if (fundo._onKey) document.removeEventListener('keydown', fundo._onKey);
    fundo.remove();
    if (modalAnteriorFoco && typeof modalAnteriorFoco.focus === 'function') {
      modalAnteriorFoco.focus();
    }
    modalAnteriorFoco = null;
  }


  /* Confirmação no modal do produto (nunca confirm() nativo). Resolve true só ao confirmar. */
  function confirmar({ titulo, texto, rotulo, perigo = false, rotuloVoltar = 'Cancelar' }) {
    return new Promise(resolver => {
      const fundo = abrirModal({
        titulo,
        alerta: true,
        corpoHtml: `<p style="font-size:var(--fs-sm);color: var(--tinta-2);">${esc(texto)}</p>`,
        acoesHtml: `<button type="button" class="btn ${perigo ? 'btn-perigo' : 'btn-escuro'} btn-sm" data-confirmar>${esc(rotulo)}</button><button type="button" class="btn btn-secundario btn-sm" data-modal-fechar>${esc(rotuloVoltar)}</button>`,
      });
      let decidido = false;
      fundo.querySelector('[data-confirmar]').addEventListener('click', () => { decidido = true; fecharModal(); resolver(true); });
      const observador = new MutationObserver(() => {
        if (!document.body.contains(fundo)) { observador.disconnect(); if (!decidido) resolver(false); }
      });
      observador.observe(document.body, { childList: true });
    });
  }

  /* Menu "…" acessível: itens [{ rotulo, onClick, perigo }]. Fecha com Esc e clique fora. */
  function menuAcoes(botao, itens) {
    let menu = null;
    function fechar() {
      if (!menu) return;
      menu.remove();
      menu = null;
      botao.setAttribute('aria-expanded', 'false');
    }
    botao.setAttribute('aria-haspopup', 'menu');
    botao.setAttribute('aria-expanded', 'false');
    botao.addEventListener('click', e => {
      e.stopPropagation();
      if (menu) { fechar(); return; }
      menu = document.createElement('div');
      menu.className = 'menu-acoes';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = itens.map((it, i) => `<button type="button" role="menuitem" class="menu-acoes-item${it.perigo ? ' perigo' : ''}" data-i="${i}">${esc(it.rotulo)}</button>`).join('');
      botao.parentElement.appendChild(menu);
      botao.setAttribute('aria-expanded', 'true');
      menu.querySelector('button').focus();
      menu.addEventListener('click', ev => {
        const item = itens[Number(ev.target.closest('[data-i]')?.dataset.i)];
        if (!item) return;
        fechar();
        item.onClick();
      });
      menu.addEventListener('keydown', ev => {
        if (ev.key === 'Escape') { fechar(); botao.focus(); }
      });
    });
    document.addEventListener('click', e => { if (menu && !menu.contains(e.target)) fechar(); });
  }

  /* Popover ⓘ acessível (abre com clique/Enter, fecha com Esc e clique fora, seguro em 390px) */
  let popAberto = null;
  let popBtnAtivo = null;

  function fecharPopover() {
    if (popAberto) {
      popAberto.remove();
      popAberto = null;
    }
    if (popBtnAtivo) {
      popBtnAtivo.setAttribute('aria-expanded', 'false');
      popBtnAtivo = null;
    }
  }

  function initPopovers() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-info]');
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        if (popBtnAtivo === btn) {
          fecharPopover();
          return;
        }
        fecharPopover();
        const titulo = btn.getAttribute('data-info-titulo') || 'Como funciona';
        const texto = btn.getAttribute('data-info');
        const box = document.createElement('div');
        box.className = 'popover-caixa';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-label', titulo);
        box.innerHTML = `
          <button type="button" class="popover-fechar" aria-label="Fechar explicação">${ico('close')}</button>
          <div class="popover-titulo">${esc(titulo)}</div>
          <div>${esc(texto)}</div>
        `;
        document.body.appendChild(box);

        const rect = btn.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const bw = box.offsetWidth;
        const bh = box.offsetHeight;
        let left = Math.min(Math.max(16, rect.left - bw / 2 + rect.width / 2), vw - bw - 16);
        let top = rect.bottom + 10;
        if (top + bh > vh - 16) top = Math.max(16, rect.top - bh - 10);
        box.style.left = left + 'px';
        box.style.top = top + 'px';

        btn.setAttribute('aria-expanded', 'true');
        popAberto = box;
        popBtnAtivo = btn;

        box.querySelector('.popover-fechar').addEventListener('click', ev => {
          ev.stopPropagation();
          fecharPopover();
          btn.focus();
        });
        return;
      }
      if (popAberto && !e.target.closest('.popover-caixa')) {
        fecharPopover();
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && popAberto) {
        e.stopImmediatePropagation();
        const b = popBtnAtivo;
        fecharPopover();
        if (b) b.focus();
      }
    });
  }

  /* ---------- Movimento (só transform/opacity; reduced-motion = estado final direto) ---------- */

  Object.assign(S, { toast, abrirModal, fecharModal, initPopovers, confirmar, menuAcoes });
})(window);
