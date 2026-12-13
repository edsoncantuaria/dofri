/* Bazex — Relatórios: tudo calculado no servidor a partir dos eventos do período */
(function () {
  const S = window.SINETA;
  const { api, esc } = S;
  const $ = id => document.getElementById(id);
  let periodo = 'hoje';

  function duracao(seg) {
    if (!seg) return '—';
    const min = Math.floor(seg / 60);
    const resto = seg % 60;
    if (!min) return `${resto}<span class="un">s</span>`;
    return `${min}<span class="un">min</span>${String(resto).padStart(2, '0')}<span class="un">s</span>`;
  }

  function grafico(diario) {
    const alvo = $('grafico-diario');
    alvo.style.gridTemplateColumns = `repeat(${diario.length}, minmax(0, 1fr))`;
    const maximo = Math.max(1, ...diario.map(d => d.total));
    const denso = diario.length > 10;
    alvo.innerHTML = diario.map((d, i) => {
      const altura = n => `${Math.round((n / maximo) * 100)}%`;
      const rotulo = !denso || i % 5 === 0 || i === diario.length - 1;
      return `<div class="barra-col" title="${esc(d.dia)}: ${d.bot} pela assistente, ${d.sineta} chamados">
        <span class="barra-total num">${denso ? '' : d.total}</span>
        <div class="barra-stack">
          ${d.sineta ? `<div class="barra-seg-sineta" style="height:${altura(d.sineta)}"></div>` : ''}
          ${d.bot ? `<div class="barra-seg-bot" style="height:${altura(d.bot)}"></div>` : ''}
        </div>
        <span class="barra-dia">${rotulo ? `${esc(d.semana)}<span class="dia-mes"> ${esc(d.dia)}</span>` : '&nbsp;'}</span>
      </div>`;
    }).join('');
  }

  function linhasVazias(colunas, texto) {
    return `<tr><td colspan="${colunas}" style="color: var(--tinta-2);">${texto}</td></tr>`;
  }

  function render(r) {
    $('rel-total').textContent = r.totalConversas;
    $('rel-sub').textContent = `${r.totalBot} pela ${S.nomeAssistente()} + ${r.totalSineta} ${r.totalSineta === 1 ? 'chamado' : 'chamados'}`;
    $('rel-bot').textContent = r.totalBot;
    $('rel-taxa').textContent = r.totalConversas ? `${r.taxaBot}% do total` : 'Sem conversas no período';
    $('rel-espera').innerHTML = duracao(r.tempoMedioAssumirSeg);
    $('rel-lacunas').textContent = `${r.lacunasAbertas} / ${r.lacunasFechadas}`;
    grafico(r.diario);
    $('tabela-top5').innerHTML = r.topPerguntas.length
      ? r.topPerguntas.map(t => `<tr><td>${esc(t.titulo)}</td><td class="num">${t.usos}</td></tr>`).join('')
      : linhasVazias(2, 'Nenhuma resposta aprovada foi usada neste período.');
    $('tabela-equipe').innerHTML = r.equipe.length
      ? r.equipe.map(p => `<tr><td>${esc(p.nome)}</td><td class="num">${p.resolvidas}</td></tr>`).join('')
      : linhasVazias(2, 'Nenhuma conversa foi resolvida por uma pessoa neste período.');
    $('nota-equipe').innerHTML = `Equipe: <strong class="num">${r.resolvidasHumano}</strong> ${r.resolvidasHumano === 1 ? 'resolvida' : 'resolvidas'} no período.`;
  }

  async function carregar() {
    try {
      render(await api.get(`/relatorios?periodo=${periodo}`));
    } catch {
      S.toast('Não foi possível carregar os relatórios. Tente de novo.', 'erro');
    }
  }

  async function exportar() {
    const resposta = await fetch(`/api/relatorios.csv?periodo=${periodo}`, { credentials: 'same-origin' });
    if (!resposta.ok) { S.toast('Não foi possível gerar o CSV agora.', 'erro'); return; }
    const url = URL.createObjectURL(await resposta.blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: `bazex-${periodo}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  }

  async function iniciar() {
    await S.montarShell('relatorios');
    $('sel-periodo').addEventListener('change', e => { periodo = e.target.value; carregar(); });
    $('btn-exportar-csv').addEventListener('click', exportar);
    carregar();
  }

  iniciar();
})();
