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


  Object.assign(S, { ico, rotulo, plural, esc, mdHtml, mdPlano });
})(window);
