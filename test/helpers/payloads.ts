import { readFileSync } from 'node:fs';

/** Fixtures com o formato dos payloads documentados pelo WAHA e pela Meta. */
export const fixture = (name: 'waha-message' | 'meta-message' | 'meta-status'): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8')) as Record<string, unknown>;

const seconds = (at: number): number => Math.floor(at / 1000);

/** A mesma fixture, como se o cliente tivesse enviado em `at` (a janela de 24h conta daí). */
export function sentAt(name: 'waha-message' | 'meta-message', at = Date.now()): unknown {
  const raw = JSON.stringify(fixture(name));
  return JSON.parse(name === 'waha-message' ? raw.replace('"timestamp":1765300000,"from"', `"timestamp":${seconds(at)},"from"`) : raw.replace('"1749416383"', `"${seconds(at)}"`));
}
