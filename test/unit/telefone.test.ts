import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const janela: { DOFRI?: { mascararTelefone: (valor: string) => string } } = {};
new Function('window', readFileSync('public/js/campos.js', 'utf8'))(janela);
const mascara = (valor: string) => janela.DOFRI?.mascararTelefone(valor);

describe('máscara de telefone', () => {
  it('formata número nacional e com +55, inclusive parcial', () => {
    expect(mascara('21987654321')).toBe('(21) 98765-4321');
    expect(mascara('+5521987654321')).toBe('+55 (21) 98765-4321');
    expect(mascara('5521987654321')).toBe('+55 (21) 98765-4321');
    expect(mascara('2133334444')).toBe('(21) 3333-4444');
    expect(mascara('219')).toBe('(21) 9');
  });
  it('não mexe em número de outro país, longo demais ou vazio', () => {
    expect(mascara('+351 912 345 678')).toBe('+351 912 345 678');
    expect(mascara('123456789012345')).toBe('123456789012345');
    expect(mascara('+')).toBe('+');
  });
});
