import { beforeEach, describe, expect, it } from 'vitest';
import { aplicarTema, aplicarTono, temaGuardado, tonoGuardado } from '../tema';

describe('apariencia', () => {
  beforeEach(() => localStorage.clear());

  it('arranca en claro, también para quien tenía el viejo "sistema"', () => {
    expect(temaGuardado()).toBe('claro');
    localStorage.setItem('agrocontrol.tema', 'sistema');
    expect(temaGuardado()).toBe('claro');
    aplicarTema('oscuro');
    expect(temaGuardado()).toBe('oscuro');
  });

  it('recuerda el tono (incluido 0) y vuelve al de AgroControl', () => {
    aplicarTono(0);
    expect(tonoGuardado()).toBe(0);
    aplicarTono(null);
    expect(tonoGuardado()).toBeNull();
    expect(document.documentElement.hasAttribute('data-tono')).toBe(false);
  });
});
