/* Vozra — validação própria de campos: marca aria-invalid (borda), mostra a mensagem junto do campo e leva o foco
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

  /* Máscara brasileira: (DD) 9XXXX-XXXX ou +55 (DD) 9XXXX-XXXX. Número de outro país ou longo demais fica como digitado. */
  function mascararTelefone(valor) {
    const bruto = String(valor).trim();
    let digitos = bruto.replace(/\D/g, '');
    const comPais = bruto.startsWith('+') || (digitos.length > 11 && digitos.startsWith('55'));
    if (comPais) {
      if (!digitos.startsWith('55')) return valor;
      digitos = digitos.slice(2);
    }
    if (!digitos || digitos.length > 11) return valor;
    const ddd = digitos.slice(0, 2);
    const resto = digitos.slice(2);
    const corte = resto.length > 8 ? 5 : 4;
    const numero = resto.length > corte ? `${resto.slice(0, corte)}-${resto.slice(corte)}` : resto;
    const local = resto ? `(${ddd}) ${numero}` : `(${ddd}`;
    return comPais ? `+55 ${local}` : local;
  }

  /* Só reformata digitando no fim: editar no meio do número não move o cursor */
  if (global.document) {
    global.document.addEventListener('input', e => {
      const el = e.target;
      if (!el.matches || !el.matches('input[inputmode="tel"]')) return;
      if (e.inputType && e.inputType.startsWith('delete')) return;
      if (el.selectionStart !== el.value.length) return;
      el.value = mascararTelefone(el.value);
    });
  }

  Object.assign(S, { validar, mascararTelefone });
})(window);
