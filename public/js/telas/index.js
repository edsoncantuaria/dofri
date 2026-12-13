/* Bazex — landing: reveal reversível, chips de resposta rápida, catálogo interativo, popover ⓘ e planos reais da API */
(function () {
  var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function reais(centavos) {
    return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  // Reveal reversível no scroll (transform + opacity)
  var alvos = document.querySelectorAll('.reveal');
  if (reduzido || !('IntersectionObserver' in window)) {
    alvos.forEach(function (el) { el.classList.add('visivel'); });
  } else {
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        entrada.target.classList.toggle('visivel', entrada.isIntersecting);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -4% 0px' });
    alvos.forEach(function (el) { io.observe(el); });
  }

  // Respostas rápidas da demo: digitação (3 pontos) -> balão lima entra com rabicho
  var resposta = document.getElementById('resposta-demo');
  var estado = document.getElementById('estado-demo');
  var balao = document.getElementById('balao-demo');
  var digitando = document.getElementById('hero-digitando');
  var chips = document.querySelectorAll('.chip-demo');
  var timerTroca = null;

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) {
        c.classList.remove('aceso');
        c.setAttribute('aria-pressed', 'false');
      });
      chip.classList.add('aceso');
      chip.setAttribute('aria-pressed', 'true');

      var texto = chip.getAttribute('data-resposta') || '';
      var rotuloEstado = chip.getAttribute('data-estado') || '✓✓ Resposta aprovada';

      if (timerTroca) window.clearTimeout(timerTroca);
      if (reduzido || !balao || !resposta) {
        if (resposta) resposta.textContent = texto;
        if (estado) estado.textContent = rotuloEstado;
        return;
      }

      if (digitando) digitando.classList.add('digitando-ativo');
      balao.classList.add('trocando');
      timerTroca = window.setTimeout(function () {
        resposta.textContent = texto;
        if (estado) estado.textContent = rotuloEstado;
        balao.classList.remove('trocando');
        if (digitando) digitando.classList.remove('digitando-ativo');
      }, 340);
    });
  });

  // Catálogo interativo de exemplo: alternar itens atualiza o balão de pedido em lima
  var botoesItem = document.querySelectorAll('.item-acao');
  var pedidoDemo = document.getElementById('pedido-demo');
  if (botoesItem.length && pedidoDemo) {
    function atualizarPedido() {
      var escolhidos = [];
      botoesItem.forEach(function (btn) {
        if (btn.classList.contains('ativo')) {
          escolhidos.push(btn.getAttribute('data-item'));
        }
      });
      pedidoDemo.textContent = escolhidos.length
        ? escolhidos.join(' + ') + '. Confirmação e entrega combinadas aqui mesmo.'
        : 'Escolha um item no catálogo acima para montar o pedido direto na conversa.';
    }
    botoesItem.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ativo = !btn.classList.contains('ativo');
        btn.classList.toggle('ativo', ativo);
        btn.setAttribute('aria-pressed', String(ativo));
        var ehBanho = (btn.getAttribute('data-item') || '').indexOf('banho') !== -1;
        btn.textContent = ativo ? (ehBanho ? 'Agendado ✓' : 'Adicionado ✓') : (ehBanho ? 'Agendar' : 'Adicionar');
        atualizarPedido();
      });
    });
  }

  // Popover ⓘ: abre/fecha, Esc fecha e devolve o foco, clique fora fecha
  var info = document.querySelector('.info');
  var pop = document.getElementById('pop-resposta');
  if (info && pop) {
    function fechar(devolverFoco) {
      pop.hidden = true;
      info.setAttribute('aria-expanded', 'false');
      if (devolverFoco) info.focus();
    }
    info.addEventListener('click', function () {
      var abrir = pop.hidden;
      pop.hidden = !abrir;
      info.setAttribute('aria-expanded', String(abrir));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !pop.hidden) fechar(true);
    });
    document.addEventListener('click', function (e) {
      if (!pop.hidden && !pop.contains(e.target) && e.target !== info) fechar(false);
    });
  }

  // Planos reais carregados da API (/api/planos) — nunca inventar preço
  function planoHtml(p) {
    var itens = Array.isArray(p.itens) ? p.itens : [];
    return (
      '<article class="plano-card ' + (p.destaque ? 'destaque' : '') + '">' +
        '<div class="plano-topo">' +
          '<h3>Plano ' + esc(p.nome) + '</h3>' +
          (p.destaque ? '<span class="plano-badge">Recomendado</span>' : '') +
        '</div>' +
        '<div>' +
          '<div class="plano-preco">' + reais(p.precoCentavos) + '<span>/mês</span></div>' +
          '<div class="plano-sub">à vista ou em até 12× no cartão</div>' +
        '</div>' +
        '<p class="plano-desc">' + esc(p.descricao) + '</p>' +
        '<ul class="plano-lista">' +
          itens.map(function (i) {
            return '<li><span class="plano-check" aria-hidden="true">✓</span><span>' + esc(i) + '</span></li>';
          }).join('') +
        '</ul>' +
        '<a class="plano-cta" href="comecar.html">Escolher plano ' + esc(p.nome) + '</a>' +
      '</article>'
    );
  }

  async function montarPlanos() {
    var container = document.getElementById('landing-planos');
    if (!container) return;
    try {
      var resp = await fetch('/api/planos', { credentials: 'same-origin' });
      if (!resp.ok) throw new Error('status_' + resp.status);
      var dados = await resp.json();
      var planos = dados && Array.isArray(dados.planos) ? dados.planos : [];
      if (!planos.length) throw new Error('vazio');
      container.innerHTML = planos.map(planoHtml).join('');
    } catch {
      container.innerHTML = '<p class="planos-estado">Planos disponíveis ao conectar com a API do Bazex. Também é possível rodar com licença MIT na própria infraestrutura.</p>';
    }
  }

  montarPlanos();
})();
