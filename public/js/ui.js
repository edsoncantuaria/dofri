/* Bazex — ícones SVG 1.75px, plural e markdown seguro das respostas aprovadas */
(function (global) {
  const S = (global.SINETA = global.SINETA || {});
  const ICONS = {
    marca: `<svg class="ico ico-marca" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h5a3.5 3.5 0 0 1 0 7H8zM8 12h6a3.5 3.5 0 0 1 0 7H8z"/></svg>`,
    sineta: `<svg class="ico sineta-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6Z"/><path class="sineta-botao" d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>`,
    chat: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H8l-4 3v-2Z"/></svg>`,
    book: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H7a2 2 0 0 0-2 2V4Z"/><path d="M9 9h6M9 13h4"/></svg>`,
    lacuna: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a7 7 0 0 1 4.5 12.35c-.8.68-1.5 1.4-1.5 2.65h-6c0-1.25-.7-1.97-1.5-2.65A7 7 0 0 1 12 4Z"/><path d="M9.5 21h5"/><path d="M12 10.5v2.5M12 15.5h.01"/></svg>`,
    testar: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7-11-7Z"/></svg>`,
    assistente: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 19a7 7 0 0 1 14 0"/></svg>`,
    chart: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M7 16v-5M12 16V7M17 16v-8"/></svg>`,
    plano: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></svg>`,
    estados: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg>`,
    check: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
    arrow: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
    close: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
    menu: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
    plus: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
    download: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16"/></svg>`,
    alert: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v4M12 17h.01"/></svg>`,
    lock: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
    eyeoff: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 8.5 4.3 9.5 6a14 14 0 0 1-2.7 3.3M6.4 7.5A14 14 0 0 0 2.5 12C3.5 13.7 7 18 12 18c1.3 0 2.5-.3 3.6-.8M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`,
    more: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>`,
    expand: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>`,
    chevron: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
    search: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>`,
    sinetaOndas: `<svg class="ico sineta-ico sineta-ico-ondas" viewBox="-3 0 30 24" aria-hidden="true"><g class="sineta-linhas"><path d="M1.6 8.5H-.8M1.6 13H-.8"/><path d="M22.4 8.5h2.4M22.4 13h2.4"/></g><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6Z"/><path class="sineta-botao" d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/></svg>`,
    archive: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/></svg>`,
    clip: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m20 11-8.2 8.2a5 5 0 0 1-7.1-7.1L13 3.8a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/></svg>`,
    smile: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg>`,
    reply: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h9a7 7 0 0 1 7 7"/></svg>`,
    clock: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
    send: `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10 14M21 3l-6 18-5-7-7-5 18-6Z"/></svg>`,
  };

  function ico(nome) {
    return ICONS[nome] || '';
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

  /* Chevron de estado com morph de mola (sem bundler: equivalente à mão, sem CDN).
     Fechado/aberto seguem o aria-expanded do botão; reduced-motion troca direto. */
  function morphChevron(botao, seta, tamanho, espessura) {
    seta.innerHTML =
      '<svg width="' + tamanho + '" height="' + tamanho + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + espessura + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const caminho = seta.querySelector('path');
    let t = botao.getAttribute('aria-expanded') === 'true' ? 1 : 0;
    let velocidade = 0;
    let quadro = 0;
    const pintar = () => {
      caminho.setAttribute('d', 'm6 ' + (9 + 6 * t) + ' 6 ' + (6 - 12 * t) + ' 6 ' + (12 * t - 6));
    };
    pintar();
    new MutationObserver(() => {
      const alvo = botao.getAttribute('aria-expanded') === 'true' ? 1 : 0;
      cancelAnimationFrame(quadro);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        t = alvo;
        velocidade = 0;
        pintar();
        return;
      }
      let anterior = performance.now();
      const passo = (agora) => {
        const dt = Math.min(0.032, (agora - anterior) / 1000);
        anterior = agora;
        velocidade += (320 * (alvo - t) - 26 * velocidade) * dt;
        t += velocidade * dt;
        pintar();
        if (Math.abs(alvo - t) > 0.001 || Math.abs(velocidade) > 0.01) {
          quadro = requestAnimationFrame(passo);
        } else {
          t = alvo;
          velocidade = 0;
          pintar();
        }
      };
      quadro = requestAnimationFrame(passo);
    }).observe(botao, { attributes: true, attributeFilter: ['aria-expanded'] });
  }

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
    morphChevron(botao, botao.querySelector('.seletor-seta'), 16, 2.6);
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
    morphChevron(botao, botao.querySelector('.seletor-seta'), 16, 2.6);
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
      if (previa) previa.innerHTML = oculto.value ? `<img src="${oculto.value}" alt="">` : '<span aria-hidden="true">◐</span>';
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
