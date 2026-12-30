import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import type { AppBindings } from '../../src/env';
import { clientIp } from '../../src/routes/http';

const app = new Hono<AppBindings>().get('/', (c) => c.text(clientIp(c)));
const ip = async (headers: Record<string, string> = {}) => (await app.request('/', { headers })).text();

describe('clientIp', () => {
  it('prefere cf-connecting-ip', async () => {
    expect(await ip({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1' })).toBe('203.0.113.7');
  });
  it('usa o IP válido mais à direita de x-forwarded-for, ignorando lixo e espaços', async () => {
    expect(await ip({ 'x-forwarded-for': '198.51.100.1,  198.51.100.2 , desconhecido, 999.1.1.1, ' })).toBe('198.51.100.2');
    expect(await ip({ 'x-forwarded-for': '10.0.0.1, 2001:db8::1' })).toBe('2001:db8::1');
  });
  it('cai em local sem cabeçalho válido', async () => {
    expect(await ip()).toBe('local');
    expect(await ip({ 'x-forwarded-for': 'abc, :::' })).toBe('local');
  });
});
