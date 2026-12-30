/* Vozra — landing: prova de conversa, fila que assenta na rolagem, prateleira com pedido, lacuna, chamado, planos da API */
(function () {
  'use strict';
  var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };

  function esc(str) {
    return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function reais(centavos) {
    return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function semAcento(t) {
    return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function depois(ms, fn) {
    if (reduzido) fn(); else window.setTimeout(fn, ms);
  }

  /* ---------- topo: o CTA da faixa só aparece quando o CTA do hero saiu da tela ---------- */
  var topo = $('topo');
  var ctasNaTela = [];
  if (topo && 'IntersectionObserver' in window) {
    var ioCta = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        var i = ctasNaTela.indexOf(e.target);
        if (e.isIntersecting && i === -1) ctasNaTela.push(e.target);
        if (!e.isIntersecting && i !== -1) ctasNaTela.splice(i, 1);
      });
      var depoisDoHero = window.scrollY > 200;
      topo.classList.toggle('com-cta', ctasNaTela.length === 0 && depoisDoHero);
    }, { threshold: 0 });
    document.querySelectorAll('.btn-etiqueta:not(.topo-cta)').forEach(function (b) { ioCta.observe(b); });
  }

  /* menu de seções (telas estreitas) */
  var botaoMenu = $('btn-menu-topo');
  if (topo && botaoMenu) {
    var alternarMenu = function (aberto) {
      topo.classList.toggle('menu-aberto', aberto);
      botaoMenu.setAttribute('aria-expanded', String(aberto));
    };
    botaoMenu.addEventListener('click', function () { alternarMenu(!topo.classList.contains('menu-aberto')); });
    document.addEventListener('click', function (e) {
      if (e.target.closest('.topo-nav a') || !e.target.closest('.topo')) alternarMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && topo.classList.contains('menu-aberto')) { alternarMenu(false); botaoMenu.focus(); }
    });
  }

  /* destino ativo na rolagem */
  var destinos = Array.prototype.slice.call(document.querySelectorAll('.topo-nav .destino'));
  if (destinos.length && 'IntersectionObserver' in window) {
    var porId = {};
    destinos.forEach(function (d) { porId[d.getAttribute('href').slice(1)] = d; });
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        destinos.forEach(function (d) { d.classList.remove('ativo'); d.removeAttribute('aria-current'); });
        var d = porId[en.target.id];
        if (d) { d.classList.add('ativo'); d.setAttribute('aria-current', 'location'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(porId).forEach(function (id) { var s = $(id); if (s) io.observe(s); });
  }

  /* ---------- faísca de clique no CTA ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.btn-etiqueta');
    if (!b || reduzido) return;
    var r = b.getBoundingClientRect();
    var f = document.createElement('span');
    f.className = 'faisca';
    f.style.left = (e.clientX - r.left) + 'px';
    f.style.top = (e.clientY - r.top) + 'px';
    f.innerHTML = [0, 1, 2, 3, 4, 5].map(function (i) { return '<i style="--ang:' + (i * 60) + 'deg;--atraso:' + (i % 2 ? 30 : 0) + 'ms"></i>'; }).join('');
    b.appendChild(f);
    window.setTimeout(function () { f.remove(); }, 560);
  });

  /* ---------- prova de conversa (respostas aprovadas do exemplo, só no navegador) ---------- */
  var BASE = [
    { chaves: ['entrega', 'entregam', 'entregar', 'frete', 'hoje'], texto: 'Entrega hoje, sim. Pedido fechado até às 17h sai na rota da tarde.', fonte: 'Entrega no bairro' },
    { chaves: ['horario', 'abre', 'fecha', 'sabado', 'domingo', 'aberto'], texto: 'Segunda a sexta, das 8h às 19h. Sábado, das 8h às 14h. Domingo fechado.', fonte: 'Horário de funcionamento' },
    { chaves: ['preco', 'quanto', 'custa', 'racao', 'valor', 'petisco'], texto: 'Ração premium 10 kg: R$ 189,90. Petisco natural: R$ 18,50. Preços de exemplo.', fonte: 'Catálogo da loja' },
    { chaves: ['pix', 'cartao', 'pagar', 'parcela', 'parcelar', 'credito', 'debito'], texto: 'Pix, débito e crédito em até 3x sem juros.', fonte: 'Formas de pagamento' },
  ];
    var fio = $('prova-fio');
  var form = $('prova-form');
  var campo = $('prova-input');

  function mensagem(classe, texto, fonte, tipoFonte) {
    var li = document.createElement('li');
    li.className = 'm ' + classe + ' m-novo';
    li.innerHTML = '<p>' + esc(texto) + '</p>' + (fonte ? '<span class="fonte" data-fonte="' + tipoFonte + '"><span class="fonte-ico"></span>' + esc(fonte) + '</span>' : '');
    return li;
  }
  function acharResposta(pergunta) {
    var t = ' ' + semAcento(pergunta) + ' ';
    for (var i = 0; i < BASE.length; i += 1) {
      for (var j = 0; j < BASE[i].chaves.length; j += 1) {
        if (t.indexOf(BASE[i].chaves[j]) !== -1) return BASE[i];
      }
    }
    return null;
  }
  function limitar() {
    while (fio.children.length > 6) fio.removeChild(fio.firstElementChild);
    fio.scrollTop = fio.scrollHeight;
  }
  var ocupado = false;
  function perguntar(texto) {
    texto = String(texto || '').trim();
    if (!texto || ocupado) return;
    ocupado = true;
    fio.appendChild(mensagem('m-cliente', texto));
    limitar();
    var pontos = document.createElement('li');
    pontos.className = 'digitando-linha m-novo';
    pontos.setAttribute('aria-hidden', 'true');
    pontos.innerHTML = '<i></i><i></i><i></i>';
    if (!reduzido) fio.appendChild(pontos);
    fio.scrollTop = fio.scrollHeight;
    var achou = acharResposta(texto);
    depois(850, function () {
      pontos.remove();
      if (achou) fio.appendChild(mensagem('m-bot', achou.texto, 'Fonte: ' + achou.fonte, 'ok'));
      else fio.appendChild(mensagem('m-lacuna', 'Essa ainda não tem resposta aprovada. A pergunta foi guardada e a equipe foi avisada.', 'Lacuna registrada', 'lacuna'));
      limitar();
      ocupado = false;
    });
  }
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      perguntar(campo.value);
      campo.value = '';
    });
    document.querySelectorAll('[data-pergunta]').forEach(function (b) {
      b.addEventListener('click', function () { perguntar(b.getAttribute('data-pergunta')); });
    });
  }

  /* ---------- fila: mensagens que assentam na rolagem e se aproximam com o tempo ---------- */
  var itens = Array.prototype.slice.call(document.querySelectorAll('.fila-item'));
  var placar = $('fila-n');
  var secaoFila = $('responde');
  function medirFila() {
    var vh = window.innerHeight;
    var sr = secaoFila.getBoundingClientRect();
    var avanco = Math.min(1, Math.max(0, (vh - sr.top) / (sr.height + vh * 0.4)));
    var assentadas = 0;
    itens.forEach(function (el, i) {
      var r = el.getBoundingClientRect();
      var a = Math.min(1, Math.max(0, (vh * 0.94 - r.top) / (vh * 0.26)));
      el.style.setProperty('--assenta', a.toFixed(3));
      el.style.setProperty('--compacta', (-i * 9 * avanco).toFixed(1) + 'px');
      if (a > 0.92) assentadas += 1;
    });
    placar.textContent = String(assentadas);
  }
  if (itens.length) {
    if (reduzido) {
      placar.textContent = String(itens.length);
    } else {
      var agendado = false;
      var quando = function () {
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(function () { agendado = false; medirFila(); });
      };
      window.addEventListener('scroll', quando, { passive: true });
      window.addEventListener('resize', quando);
      medirFila();
    }
  }

  /* ---------- prateleira: etiquetas montam o pedido na conversa ---------- */
  var prateleira = $('prateleira');
  var escolhidos = {};
  function montarPedido() {
    var nomes = Object.keys(escolhidos);
    var cliente = $('pedido-cliente');
    var bot = $('pedido-bot');
    if (!nomes.length) {
      cliente.firstElementChild.textContent = 'Escolha etiquetas na prateleira: o pedido aparece aqui, como o cliente mandaria no chat.';
      bot.hidden = true;
      return;
    }
    var total = 0;
    nomes.forEach(function (n) { total += escolhidos[n]; });
    cliente.firstElementChild.textContent = 'Quero: ' + nomes.join(', ') + '.';
    $('pedido-resumo').textContent = 'Pedido anotado com ' + nomes.length + (nomes.length === 1 ? ' item' : ' itens') + '. Total de exemplo: ' + reais(total) + '. A loja confirma e combina a entrega por aqui.';
    if (bot.hidden) { bot.hidden = false; if (!reduzido) { bot.classList.remove('m-novo'); void bot.offsetWidth; bot.classList.add('m-novo'); } }
  }
  if (prateleira) {
    prateleira.querySelectorAll('.etiqueta-preco').forEach(function (b) {
      b.addEventListener('click', function () {
        var ligado = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(ligado));
        var nome = b.getAttribute('data-item');
        if (ligado) escolhidos[nome] = Number(b.getAttribute('data-centavos')); else delete escolhidos[nome];
        montarPedido();
      });
    });
    prateleira.addEventListener('keydown', function (e) {
      if (e.target !== prateleira) return;
      if (e.key === 'ArrowRight') prateleira.scrollBy({ left: 200, behavior: reduzido ? 'auto' : 'smooth' });
      if (e.key === 'ArrowLeft') prateleira.scrollBy({ left: -200, behavior: reduzido ? 'auto' : 'smooth' });
    });
  }

  /* ---------- lacuna virando resposta aprovada ---------- */
  var aprovar = $('lacuna-aprovar');
  if (aprovar) {
    aprovar.addEventListener('click', function () {
      var cartao = $('lacuna-cartao');
      var texto = $('lacuna-resposta').value.trim();
      if (!texto) { $('lacuna-resposta').focus(); return; }
      cartao.setAttribute('data-estado', 'aprovada');
      var selo = $('lacuna-selo');
      selo.setAttribute('data-tipo', 'ok');
      selo.classList.add('carimbo');
      $('lacuna-selo-texto').textContent = 'Resposta aprovada · Encomendas';
      $('lacuna-resposta').disabled = true;
      aprovar.disabled = true;
      aprovar.textContent = 'Resposta aprovada';
      var fioL = $('lacuna-fio');
      var antiga = $('lacuna-reply');
      var nova = mensagem('m-bot', texto, 'Fonte: Encomendas', 'ok');
      depois(300, function () {
        antiga.remove();
        fioL.appendChild(nova);
      });
    });
  }

  /* ---------- chamado: assumir pausa a assistente ---------- */
  var assumir = $('chamado-assumir');
  if (assumir) {
    assumir.addEventListener('click', function () {
      var selo = $('chamado-selo');
      selo.setAttribute('data-tipo', 'ok');
      selo.innerHTML = '<span class="selo-ico"></span><span>Com a equipe</span>';
      selo.classList.add('carimbo');
      document.querySelector('.chamado-cartao').setAttribute('data-estado', 'assumido');
      $('chamado-nota').textContent = 'Conversa assumida. A assistente fica em silêncio até a equipe devolver ou resolver.';
      assumir.disabled = true;
      assumir.textContent = 'Conversa assumida';
    });
  }

  /* ---------- planos reais (API), nunca inventar preço ---------- */
  function planoHtml(p) {
    var itensP = Array.isArray(p.itens) ? p.itens : [];
    return '<article class="plano' + (p.destaque ? ' destaque' : '') + '">' +
      '<div class="plano-topo"><h3>' + esc(p.nome) + '</h3>' + (p.destaque ? '<span class="plano-badge">Recomendado</span>' : '') + '</div>' +
      '<div class="plano-preco">' + reais(p.precoCentavos) + '<span>/mês</span></div>' +
      '<p class="plano-desc">' + esc(p.descricao) + '</p>' +
      '<ul class="plano-lista">' + itensP.map(function (i) { return '<li><span>' + esc(i) + '</span></li>'; }).join('') + '</ul>' +
      '<a class="btn-sec" href="comecar.html">Escolher plano ' + esc(p.nome) + '</a></article>';
  }
  var caixaPlanos = $('landing-planos');
  if (caixaPlanos) {
    fetch('/api/planos', { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('status_' + r.status); return r.json(); })
      .then(function (d) {
        var planos = d && Array.isArray(d.planos) ? d.planos : [];
        if (!planos.length) throw new Error('vazio');
        caixaPlanos.innerHTML = planos.map(planoHtml).join('');
      })
      .catch(function () {
        caixaPlanos.innerHTML = '<p class="planos-estado">Os planos aparecem aqui quando a API do Vozra está acessível. Também é possível rodar o código aberto (MIT) na própria infraestrutura.</p>';
      });
  }
})();
