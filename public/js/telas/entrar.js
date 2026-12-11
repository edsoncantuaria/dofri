/* Sineta — Entrar: login, recuperação de senha e redefinição por link de uso único */
(function () {
  const S = window.SINETA;
  const { api } = S;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const ERROS = {
    credenciais_invalidas: 'E-mail ou senha incorretos.',
    muitas_tentativas: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.',
    email_indisponivel: 'Não foi possível enviar o e-mail agora. Tente mais tarde ou avise quem cuida do sistema.',
    token_invalido: 'Este link expirou ou já foi usado. Peça um novo em “Recuperar senha”.',
    dados_invalidos: 'Confira os campos: o e-mail precisa ser válido e a senha ter pelo menos 8 caracteres.',
  };

  const mensagem = e => ERROS[e.codigo] || 'Algo deu errado. Tente de novo em instantes.';

  function destinoSeguro() {
    const proximo = params.get('proximo') || '';
    return proximo.startsWith('/') && !proximo.startsWith('//') ? proximo : '/conversas.html';
  }

  function mostrarErro(id, texto) {
    const el = $(id);
    el.textContent = texto;
    el.hidden = !texto;
  }

  function trocarAba(nome) {
    ['login', 'recuperar'].forEach(n => {
      const ativa = n === nome;
      const aba = $(`aba-${n}`);
      aba.classList.toggle('ativo', ativa);
      aba.setAttribute('aria-selected', ativa ? 'true' : 'false');
      aba.tabIndex = ativa ? 0 : -1;
      $(`form-${n}`).hidden = !ativa;
    });
  }

  async function enviar(form, acao) {
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true;
    try { await acao(); } finally { botao.disabled = false; }
  }

  function ligarLogin() {
    $('form-login').addEventListener('submit', e => {
      e.preventDefault();
      enviar(e.target, async () => {
        mostrarErro('erro-login', '');
        try {
          await api.post('/auth/entrar', { email: $('login-email').value, senha: $('login-senha').value });
          location.assign(destinoSeguro());
        } catch (erro) { mostrarErro('erro-login', mensagem(erro)); }
      });
    });
  }

  function ligarRecuperar() {
    $('form-recuperar').addEventListener('submit', e => {
      e.preventDefault();
      enviar(e.target, async () => {
        mostrarErro('erro-rec', '');
        $('rec-ok').hidden = true;
        try {
          await api.post('/auth/esqueci', { email: $('rec-email').value });
          $('rec-ok').hidden = false;
        } catch (erro) { mostrarErro('erro-rec', mensagem(erro)); }
      });
    });
  }

  function ligarRedefinir(token) {
    $('auth-abas').hidden = true;
    ['login', 'recuperar'].forEach(n => { $(`form-${n}`).hidden = true; });
    $('form-redefinir').hidden = false;
    $('form-redefinir').addEventListener('submit', e => {
      e.preventDefault();
      enviar(e.target, async () => {
        mostrarErro('erro-red', '');
        try {
          await api.post('/auth/redefinir', { token, senha: $('novasenha').value });
          history.replaceState(null, '', '/entrar.html');
          $('form-redefinir').hidden = true;
          $('auth-abas').hidden = false;
          trocarAba('login');
          S.toast('Senha atualizada. Entre com a nova senha.');
        } catch (erro) { mostrarErro('erro-red', mensagem(erro)); }
      });
    });
  }

  $('auth-logo').innerHTML = S.ico('sineta');
  document.querySelectorAll('[data-aba]').forEach(b => b.addEventListener('click', () => trocarAba(b.dataset.aba)));
  ligarLogin();
  ligarRecuperar();
  const token = params.get('redefinir');
  if (token) ligarRedefinir(token);
})();
