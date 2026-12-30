/* Vozra — ícones, plural e markdown seguro das respostas aprovadas */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});
  /* Ícones: só do pacote @phosphor-icons/core (public/js/icones.js, produzido por scripts/build-assets.mjs). */
  const ICONES = global.DOFRI_ICONES || {};
  function ico(nome) {
    const interior = ICONES[nome];
    return interior ? `<svg class="ico${nome.startsWith('sineta') ? ' sineta-ico' : ''}" viewBox="0 0 256 256" aria-hidden="true">${interior}</svg>` : '';
  }

  /* Única função de singular/plural do app: plural(1, 'mensagem', 'mensagens') → "1 mensagem" */
  function rotulo(n, singular, plurais) {
    return n === 1 ? singular : plurais;
  }
  function plural(n, singular, plurais) {
    return `${n} ${rotulo(n, singular, plurais)}`;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Markdown básico das respostas aprovadas: títulos (#), listas (-) e **negrito**.
     Escapa antes de marcar, então o resultado é seguro para innerHTML. */
  function mdInline(linha) {
    return esc(linha).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function mdHtml(markdown) {
    const saida = [];
    let lista = false;
    const fecharLista = () => { if (lista) { saida.push('</ul>'); lista = false; } };
    String(markdown || '').split('\n').forEach(bruta => {
      const linha = bruta.trim();
      const item = linha.match(/^[-*]\s+(.*)$/);
      const titulo = linha.match(/^#{1,6}\s*(.*)$/);
      if (item) {
        if (!lista) { saida.push('<ul>'); lista = true; }
        saida.push(`<li>${mdInline(item[1])}</li>`);
        return;
      }
      fecharLista();
      if (titulo) saida.push(`<p class="md-titulo">${mdInline(titulo[1])}</p>`);
      else if (linha) saida.push(`<p>${mdInline(linha)}</p>`);
    });
    fecharLista();
    return saida.join('');
  }

  /* Mesma marcação, sem símbolos: para resumos de cartão e respostas em texto corrido. */
  function mdPlano(markdown, separador) {
    return String(markdown || '').split('\n')
      .map(l => l.trim().replace(/^#{1,6}\s*/, '').replace(/^[-*]\s+/, '').replace(/\*\*/g, ''))
      .filter(Boolean)
      .join(separador == null ? ' ' : separador);
  }



  /* Controles proprios: seletor, calendario, numero com passo e foto.
     O campo nativo fica oculto como fonte do valor (formulario e eventos
     continuam iguais); nada da UI do sistema aparece. */
  const rotuloDe = (el) => el.getAttribute('aria-label') || (el.id && document.querySelector(`label[for="${el.id}"]`) ? document.querySelector(`label[for="${el.id}"]`).textContent.trim() : '') || (el.closest('label') ? el.closest('label').childNodes[0].textContent.trim() : '') || el.name || '';
  const disparar = (el) => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  let caixaAberta = null;
  const fecharCaixa = () => { if (caixaAberta) { caixaAberta.caixa.remove(); caixaAberta.botao.setAttribute('aria-expanded', 'false'); caixaAberta = null; } };
  function abrirCaixa(botao, caixa) {
    fecharCaixa();
    document.body.append(caixa);
    const r = botao.getBoundingClientRect();
    caixa.style.minWidth = `${r.width}px`;
    caixa.style.left = `${Math.max(8, Math.min(r.left, innerWidth - caixa.offsetWidth - 8))}px`;
    caixa.style.top = `${r.bottom + caixa.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - caixa.offsetHeight - 4) : r.bottom + 4}px`;
    botao.setAttribute('aria-expanded', 'true');
    caixaAberta = { botao, caixa };
  }
  document.addEventListener('click', (ev) => { if (caixaAberta && !ev.target.closest('.seletor-caixa,.calendario-caixa') && ev.target !== caixaAberta.botao && !caixaAberta.botao.contains(ev.target)) fecharCaixa(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && caixaAberta) { ev.stopImmediatePropagation(); fecharCaixa(); } });

  let seqSeletor = 0;
  function melhorarSeletor(sel) {
    sel.dataset.controle = '1';
    const rotulo = rotuloDe(sel);
    const listId = `seletor-lista-${++seqSeletor}`;
    const wrap = document.createElement('span');
    wrap.className = 'seletor';
    sel.before(wrap);
    wrap.append(sel);
    sel.classList.add('controle-oculto');
    sel.tabIndex = -1;
    sel.removeAttribute('required');
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'seletor-botao';
    botao.setAttribute('aria-haspopup', 'listbox');
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-controls', listId);
    if (rotulo) botao.setAttribute('aria-label', rotulo);
    botao.innerHTML = '<span class="seletor-valor"></span><span class="seletor-seta" aria-hidden="true"></span>';
    botao.querySelector('.seletor-seta').innerHTML = ico('chevron');
    wrap.append(botao);
    const sincronizar = () => {
      const o = sel.options[sel.selectedIndex] || sel.options[0];
      botao.querySelector('.seletor-valor').textContent = o ? o.textContent : '';
      botao.disabled = sel.disabled;
    };
    sel._sincronizar = sincronizar;
    sel._focar = () => botao.focus();
    sincronizar();
    sel.addEventListener('change', sincronizar);
    new MutationObserver(sincronizar).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    let ativo = 0;
    const marcarAtivo = () => {
      if (!caixaAberta) return;
      caixaAberta.caixa.querySelectorAll('.seletor-opcao').forEach((x, j) => x.classList.toggle('ativa', j === ativo));
      caixaAberta.caixa.querySelector('.ativa')?.scrollIntoView({ block: 'nearest' });
    };
    const escolher = (i) => { if (sel.options[i]) { sel.selectedIndex = i; sincronizar(); disparar(sel); } fecharCaixa(); botao.focus(); };
    const abrir = () => {
      ativo = Math.max(0, sel.selectedIndex);
      const caixa = document.createElement('div');
      caixa.id = listId;
      caixa.className = 'seletor-caixa';
      caixa.setAttribute('role', 'listbox');
      if (rotulo) caixa.setAttribute('aria-label', rotulo);
      caixa.innerHTML = [...sel.options].map((o, i) => `<button type="button" role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}" class="seletor-opcao${i === ativo ? ' ativa' : ''}"><span>${esc(o.textContent)}</span>${i === sel.selectedIndex ? '<span aria-hidden="true">✓</span>' : ''}</button>`).join('');
      caixa.addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (b) escolher(Number(b.dataset.i)); });
      caixa.addEventListener('mousemove', (ev) => { const b = ev.target.closest('[data-i]'); if (b) { ativo = Number(b.dataset.i); marcarAtivo(); } });
      abrirCaixa(botao, caixa);
      caixa.querySelector('.ativa')?.scrollIntoView({ block: 'nearest' });
    };
    botao.addEventListener('click', (ev) => { ev.preventDefault(); sincronizar(); if (caixaAberta && caixaAberta.botao === botao) fecharCaixa(); else abrir(); });
    let bufferTecla = '';
    let limpaBuffer = null;
    botao.addEventListener('keydown', (ev) => {
      const aberta = caixaAberta && caixaAberta.botao === botao;
      if (!aberta && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); abrir(); return; }
      if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        bufferTecla += ev.key.toLowerCase();
        clearTimeout(limpaBuffer);
        limpaBuffer = setTimeout(() => { bufferTecla = ''; }, 500);
        const idx = [...sel.options].findIndex(o => o.textContent.trim().toLowerCase().startsWith(bufferTecla));
        if (idx >= 0) {
          ev.preventDefault();
          if (aberta) { ativo = idx; marcarAtivo(); }
          else { sel.selectedIndex = idx; sincronizar(); disparar(sel); }
        }
        return;
      }
      if (!aberta) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        ativo = Math.min(sel.options.length - 1, Math.max(0, ativo + (ev.key === 'ArrowDown' ? 1 : -1)));
        marcarAtivo();
      }
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); escolher(ativo); }
      if (ev.key === 'Home') { ev.preventDefault(); ativo = 0; marcarAtivo(); }
      if (ev.key === 'End') { ev.preventDefault(); ativo = sel.options.length - 1; marcarAtivo(); }
    });
  }

  function melhorarData(inp) {
    inp.dataset.controle = '1';
    const rotulo = rotuloDe(inp);
    const wrap = document.createElement('span');
    wrap.className = 'seletor';
    inp.before(wrap);
    wrap.append(inp);
    inp.classList.add('controle-oculto');
    inp.tabIndex = -1;
    inp.removeAttribute('required');
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'seletor-botao';
    botao.setAttribute('aria-haspopup', 'dialog');
    botao.setAttribute('aria-expanded', 'false');
    if (rotulo) botao.setAttribute('aria-label', rotulo);
    botao.innerHTML = '<span class="seletor-valor"></span><span class="seletor-seta" aria-hidden="true"></span>';
    botao.querySelector('.seletor-seta').innerHTML = ico('chevron');
    wrap.append(botao);
    const fmt = () => {
      if (!inp.value) return '—';
      const [a, m, d] = inp.value.split('-').map(Number);
      return new Intl.DateTimeFormat(document.documentElement.lang || 'pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d)));
    };
    const sincronizar = () => { botao.querySelector('.seletor-valor').textContent = fmt(); };
    inp._sincronizar = sincronizar;
    sincronizar();
    inp.addEventListener('change', sincronizar);
    botao.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (caixaAberta && caixaAberta.botao === botao) { fecharCaixa(); return; }
      const base = inp.value ? inp.value.split('-').map(Number) : (() => { const h = new Date(); return [h.getFullYear(), h.getMonth() + 1, h.getDate()]; })();
      let ano = base[0]; let mes = base[1] - 1;
      const caixa = document.createElement('div');
      caixa.className = 'calendario-caixa';
      caixa.setAttribute('role', 'dialog');
      if (rotulo) caixa.setAttribute('aria-label', rotulo);
      const pintar = () => {
        const primeiro = new Date(Date.UTC(ano, mes, 1));
        const dias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
        const inicio = (primeiro.getUTCDay() + 6) % 7;
        const nomeMes = new Intl.DateTimeFormat(document.documentElement.lang || 'pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(primeiro);
        let celulas = '';
        for (let i = 0; i < inicio; i++) celulas += '<span></span>';
        for (let d = 1; d <= dias; d++) {
          const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const fora = (inp.min && iso < inp.min) || (inp.max && iso > inp.max);
          celulas += `<button type="button" data-dia="${iso}" ${fora ? 'disabled' : ''} class="${iso === inp.value ? 'escolhido' : ''}" aria-pressed="${iso === inp.value}">${d}</button>`;
        }
        caixa.innerHTML = `<div class="cal-cab"><button type="button" data-nav="-1" aria-label="Mês anterior">‹</button><strong>${esc(nomeMes)}</strong><button type="button" data-nav="1" aria-label="Próximo mês">›</button></div><div class="cal-grade">${celulas}</div>`;
      };
      pintar();
      caixa.addEventListener('click', (ev) => {
        const nav = ev.target.closest('[data-nav]');
        if (nav) { mes += Number(nav.dataset.nav); if (mes < 0) { mes = 11; ano--; } if (mes > 11) { mes = 0; ano++; } pintar(); return; }
        const dia = ev.target.closest('[data-dia]');
        if (dia) { inp.value = dia.dataset.dia; sincronizar(); disparar(inp); fecharCaixa(); botao.focus(); }
      });
      abrirCaixa(botao, caixa);
    });
  }

  function melhorarNumero(inp) {
    inp.dataset.controle = '1';
    const passo = Number(inp.step) || 1;
    const min = inp.min === '' ? -Infinity : Number(inp.min);
    const max = inp.max === '' ? Infinity : Number(inp.max);
    if (!inp.getAttribute('aria-label') && rotuloDe(inp)) inp.setAttribute('aria-label', rotuloDe(inp));
    inp.type = 'text';
    inp.inputMode = 'numeric';
    const wrap = document.createElement('span');
    wrap.className = 'numero';
    inp.before(wrap);
    const menos = document.createElement('button');
    menos.type = 'button'; menos.textContent = '−'; menos.setAttribute('aria-label', 'Diminuir');
    const mais = document.createElement('button');
    mais.type = 'button'; mais.textContent = '+'; mais.setAttribute('aria-label', 'Aumentar');
    wrap.append(menos, inp, mais);
    const ajustar = (delta) => {
      const atual = Number(String(inp.value).replace(',', '.')) || 0;
      inp.value = String(Math.min(max, Math.max(min, atual + delta)));
      disparar(inp);
    };
    menos.addEventListener('click', () => ajustar(-passo));
    mais.addEventListener('click', () => ajustar(passo));
  }

  function melhorarFoto(caixaFoto) {
    caixaFoto.dataset.controle = '1';
    const arquivo = caixaFoto.querySelector('input[type="file"]');
    const oculto = caixaFoto.querySelector('input[type="hidden"]');
    const previa = caixaFoto.querySelector('[data-foto-previa]');
    const botao = caixaFoto.querySelector('[data-foto-botao]');
    const remover = caixaFoto.querySelector('[data-foto-remover]');
    const ajuda = caixaFoto.querySelector('[data-foto-ajuda]');
    if (!arquivo || !oculto || !botao) return;
    const pintar = () => {
      if (previa) previa.innerHTML = oculto.value ? `<img src="${oculto.value}" alt="">` : ico('assistente');
      if (remover) remover.hidden = !oculto.value;
      botao.textContent = oculto.value ? botao.dataset.trocar || botao.textContent : botao.dataset.adicionar || botao.textContent;
    };
    pintar();
    oculto.addEventListener('change', pintar);
    botao.addEventListener('click', () => arquivo.click());
    if (remover) remover.addEventListener('click', () => { oculto.value = ''; pintar(); disparar(oculto); });
    arquivo.addEventListener('change', () => {
      const f = arquivo.files && arquivo.files[0];
      arquivo.value = '';
      if (!f) return;
      if (f.size > 240 * 1024) { if (ajuda) ajuda.textContent = ajuda.dataset.erro || '240 KB'; return; }
      const leitor = new FileReader();
      leitor.onload = () => { oculto.value = String(leitor.result); pintar(); disparar(oculto); };
      leitor.readAsDataURL(f);
    });
  }


  function melhorarSugestoes(inp) {
    const lista = document.getElementById(inp.getAttribute('list'));
    inp.removeAttribute('list');
    inp.dataset.controle = '1';
    inp.setAttribute('autocomplete', 'off');
    if (!lista) return;
    lista.hidden = true;
    const abrir = () => {
      const termo = inp.value.trim().toLowerCase();
      const opcoes = [...lista.options].map((o) => o.value).filter((v) => !termo || v.toLowerCase().includes(termo));
      if (!opcoes.length) { fecharCaixa(); return; }
      const caixa = document.createElement('div');
      caixa.className = 'seletor-caixa';
      caixa.setAttribute('role', 'listbox');
      caixa.innerHTML = opcoes.map((v) => `<button type="button" role="option" aria-selected="false" class="seletor-opcao" data-valor="${esc(v)}"><span>${esc(v)}</span></button>`).join('');
      caixa.addEventListener('mousedown', (ev) => {
        const b = ev.target.closest('[data-valor]');
        if (b) { ev.preventDefault(); inp.value = b.dataset.valor; disparar(inp); fecharCaixa(); inp.focus(); }
      });
      abrirCaixa(inp, caixa);
    };
    inp.addEventListener('focus', abrir);
    inp.addEventListener('input', abrir);
    inp.addEventListener('blur', () => setTimeout(() => { if (caixaAberta && caixaAberta.botao === inp) fecharCaixa(); }, 120));
  }

  function melhorarDetalhes(det) {
    det.dataset.controle = '1';
    const resumo = det.querySelector('summary');
    if (!resumo) return;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'pergunta-botao';
    const titulo = resumo.cloneNode(true);
    titulo.querySelectorAll('*').forEach((el) => { if (/^[+\u2212-]$/.test(el.textContent.trim())) el.remove(); });
    botao.innerHTML = `<span>${titulo.innerHTML.trim().replace(/\s*[+\u2212-]$/, '')}</span><span class="pergunta-sinal" aria-hidden="true">${det.open ? '−' : '+'}</span>`;
    const corpo = [...det.children].filter((c) => c !== resumo);
    const caixa = document.createElement('div');
    caixa.className = det.className;
    caixa.append(botao, ...corpo);
    const pintar = () => {
      const aberta = botao.getAttribute('aria-expanded') === 'true';
      corpo.forEach((c) => { c.hidden = !aberta; });
      botao.querySelector('.pergunta-sinal').textContent = aberta ? '−' : '+';
    };
    botao.setAttribute('aria-expanded', det.open ? 'true' : 'false');
    botao.addEventListener('click', () => { botao.setAttribute('aria-expanded', botao.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); pintar(); });
    det.replaceWith(caixa);
    pintar();
  }

  function melhorarControles(raiz) {
    (raiz || document).querySelectorAll('select:not([data-controle])').forEach(melhorarSeletor);
    (raiz || document).querySelectorAll('input[type="date"]:not([data-controle]),input[type="time"]:not([data-controle])').forEach((inp) => {
      if (inp.type === 'time') { inp.type = 'text'; inp.inputMode = 'numeric'; inp.pattern = '[0-9]{2}:[0-9]{2}'; inp.dataset.controle = '1'; return; }
      melhorarData(inp);
    });
    (raiz || document).querySelectorAll('input[type="number"]:not([data-controle])').forEach(melhorarNumero);
    (raiz || document).querySelectorAll('[data-foto]:not([data-controle])').forEach(melhorarFoto);
    (raiz || document).querySelectorAll('input[list]:not([data-controle])').forEach(melhorarSugestoes);
    (raiz || document).querySelectorAll('details:not([data-controle])').forEach(melhorarDetalhes);
    (raiz || document).querySelectorAll('[title]').forEach((el) => {
      if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.getAttribute('title'));
      el.removeAttribute('title');
    });
  }
  S.melhorarControles = melhorarControles;
  const observador = new MutationObserver(() => melhorarControles(document));
  observador.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => melhorarControles(document));
  setInterval(() => document.querySelectorAll('select[data-controle],input[type="date"][data-controle]').forEach((el) => el._sincronizar && el._sincronizar()), 700);

  Object.assign(S, { ico, rotulo, plural, esc, mdHtml, mdPlano });
})(window);
