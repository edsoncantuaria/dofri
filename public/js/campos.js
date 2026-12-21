/* Dofri — validação própria de campos: marca aria-invalid (borda), mostra a mensagem junto do campo e leva o foco
   ao primeiro erro. Substitui o balão do navegador (reportValidity), que nunca aparece. */
(function (global) {
  const S = (global.DOFRI = global.DOFRI || {});

  function mensagem(el) {
    const v = el.validity;
    if (v.valueMissing || (el.required && !el.value.trim())) return 'Preencha este campo.';
    if (v.typeMismatch) return el.type === 'email' ? 'Informe um e-mail válido.' : 'Confira o valor informado.';
    if (v.tooShort) return `Use pelo menos ${el.minLength} caracteres.`;
    if (v.tooLong) return `Use no máximo ${el.maxLength} caracteres.`;
    if (v.patternMismatch) return 'Confira o formato do valor.';
    return 'Confira o valor informado.';
  }

  function limpar(el) {
    el.removeAttribute('aria-invalid');
    el.classList.remove('invalido');
    const erro = document.getElementById(`${el.id}-erro`);
    if (erro) erro.remove();
  }

  function marcar(el) {
    limpar(el);
    el.setAttribute('aria-invalid', 'true');
    el.classList.add('invalido');
    const erro = document.createElement('span');
    erro.className = 'campo-erro';
    erro.id = `${el.id}-erro`;
    erro.setAttribute('role', 'alert');
    erro.textContent = mensagem(el);
    (el.closest('.seletor, .numero') || el).after(erro);
    el.setAttribute('aria-describedby', erro.id);
    el.addEventListener('input', () => { limpar(el); el.removeAttribute('aria-describedby'); }, { once: true });
  }

  const invalido = el => !el.checkValidity() || (el.required && el.type !== 'checkbox' && !String(el.value).trim());

  /* Aceita um <form> ou uma lista de campos; devolve true quando tudo está válido */
  function validar(alvo) {
    const campos = alvo instanceof HTMLFormElement ? [...alvo.elements] : alvo;
    const ruins = campos.filter(el => el.willValidate && el.id && invalido(el));
    ruins.forEach(marcar);
    if (ruins[0]) ruins[0].focus();
    return !ruins.length;
  }

  S.validar = validar;
})(window);
