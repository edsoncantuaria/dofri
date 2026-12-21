/* Dofri — 404: a etiqueta balança ao clicar */
(function () {
  const S = window.DOFRI;
  const etiqueta = document.getElementById('btn-404-sineta');
  etiqueta.addEventListener('click', () => {
    S.animarClasse(etiqueta, 'balanca');
    S.toast('Essa página realmente não existe.');
  });
})();
