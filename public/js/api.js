/* Dofri — cliente da API JSON do Worker. Sessão expirada (401) volta para o login. */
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

  async function chamar(metodo, caminho, corpo) {
    const resposta = await fetch(`/api${caminho}`, {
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
    get: caminho => chamar('GET', caminho),
    post: (caminho, corpo) => chamar('POST', caminho, corpo === undefined ? {} : corpo),
    put: (caminho, corpo) => chamar('PUT', caminho, corpo),
    del: caminho => chamar('DELETE', caminho),
  };

  /* Baixa um arquivo da API (CSV, JSON) com a sessão atual; o erro vira toast, nunca página em branco. */
  async function baixar(caminho, nome) {
    const resposta = await fetch(`/api${caminho}`, { credentials: 'same-origin' });
    if (!resposta.ok) { S.toast('Não foi possível gerar o arquivo agora. Tente de novo.', 'erro'); return false; }
    const url = URL.createObjectURL(await resposta.blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: nome });
    link.click();
    URL.revokeObjectURL(url);
    return true;
  }

  Object.assign(S, { api, ErroApi, baixar });
})(window);
