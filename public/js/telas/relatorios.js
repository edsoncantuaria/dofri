/* Dofri — Relatórios: tudo calculado no servidor a partir dos eventos do período */
(function () {
  const S = window.DOFRI;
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
      const detalhe = `${d.dia}: ${d.bot} pela assistente, ${d.sineta} chamados`;
      return `<div class="barra-col" role="img" aria-label="${esc(detalhe)}" data-dica="${esc(detalhe)}" ${denso ? '' : 'tabindex="0"'}>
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
  }

  async function carregar() {
    try {
      render(await api.get(`/relatorios?periodo=${periodo}`));
    } catch {
      S.toast('Não foi possível carregar os relatórios. Tente de novo.', 'erro');
    }
  }

  const exportar = () => S.baixar(`/relatorios.csv?periodo=${periodo}`, `dofri-${periodo}.csv`);
  const dados = [
    ['Conversas (CSV)', 'conversas.csv'],
    ['Respostas aprovadas (CSV)', 'respostas.csv'],
    ['Lacunas (CSV)', 'lacunas.csv'],
    ['Cobranças (CSV)', 'cobrancas.csv'],
  ].map(([rotulo, arquivo]) => ({ rotulo, onClick: () => S.baixar(`/exportar/${arquivo}`, `dofri-${arquivo}`) }));
  dados.push({ rotulo: 'Backup completo da conta (JSON)', onClick: () => S.baixar('/backup.json', 'dofri-backup.json') });

  async function iniciar() {
    await S.montarShell('relatorios');
    S.definirCta({ id: 'btn-exportar-csv', rotulo: 'Exportar relatório', icone: 'download' });
    $('sel-periodo').addEventListener('change', e => { periodo = e.target.value; carregar(); });
    $('btn-exportar-csv').addEventListener('click', exportar);
    S.menuAcoes($('btn-exportar-dados'), dados);
    carregar();
  }

  iniciar();
})();
