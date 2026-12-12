/* Bazex — 404 */
(function () {
  const S = window.SINETA;
  document.getElementById('ico-404').innerHTML = S.ico('sineta');
  document.getElementById('btn-404-sineta').addEventListener('click', () => {
    S.tocarSinetaAnimacao(document.getElementById('ico-404'));
    S.toast('Chamamos, mas essa página realmente não existe.');
  });
})();
