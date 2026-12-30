/* Vozra — cliente da API JSON do Worker. Sessão expirada (401) volta para o login. */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});

  class ErroApi extends Error {
    constructor(status, corpo) {
      super((corpo && corpo.erro) || `erro_${status}`);
      this.status = status;
      this.codigo = (corpo && corpo.erro) || `erro_${status}`;
      this.detalhes = (corpo && corpo.detalhes) || [];
    }
  }

  /* Falha de rede vira ErroApi(0, 'erro_rede'); requisição abortada continua sendo AbortError. */
  async function buscar(url, opcoes) {
    try {
      return await fetch(url, opcoes);
    } catch (erro) {
      if (erro instanceof TypeError) throw new ErroApi(0, { erro: 'erro_rede' });
      throw erro;
    }
  }

  async function chamar(metodo, caminho, corpo, opcoes = {}) {
    const resposta = await buscar(`/api${caminho}`, {
      signal: opcoes.signal,
      method: metodo,
      headers: corpo === undefined ? {} : { 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      credentials: 'same-origin',
    });
    const json = await resposta.json().catch(() => null);
    if (resposta.status === 401 && !caminho.startsWith('/auth/')) {
      const proximo = encodeURIComponent(location.pathname + location.search);
      location.href = `/entrar.html?proximo=${proximo}`;
      return new Promise(() => {});
    }
    if (!resposta.ok) throw new ErroApi(resposta.status, json);
    return json;
  }

  const api = {
    get: (caminho, opcoes) => chamar('GET', caminho, undefined, opcoes),
    post: (caminho, corpo) => chamar('POST', caminho, corpo === undefined ? {} : corpo),
    put: (caminho, corpo) => chamar('PUT', caminho, corpo),
    del: caminho => chamar('DELETE', caminho),
  };

  /* Baixa um arquivo da API (CSV, JSON) com a sessão atual; o erro vira toast, nunca página em branco. */
  async function baixar(caminho, nome) {
    const resposta = await buscar(`/api${caminho}`, { credentials: 'same-origin' }).catch(() => ({ ok: false }));
    if (!resposta.ok) { S.toast('Não foi possível gerar o arquivo agora. Tente de novo.', 'erro'); return false; }
    const url = URL.createObjectURL(await resposta.blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: nome });
    link.click();
    URL.revokeObjectURL(url);
    return true;
  }

  /* Estado de erro de uma lista, com nova tentativa */
  function estadoErro(container, tentar) {
    container.innerHTML = '<div class="card" role="alert"><h3 style="margin-bottom:6px;">Não foi possível carregar</h3><p style="font-size:var(--fs-sm);color: var(--tinta-2);margin-bottom:14px;">Confira a conexão com a internet e tente de novo.</p><button type="button" class="btn btn-secundario btn-sm" data-tentar>Tentar de novo</button></div>';
    container.querySelector('[data-tentar]').addEventListener('click', tentar);
  }

  Object.assign(S, { api, ErroApi, baixar, estadoErro });
})(window);
