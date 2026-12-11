import { connect as tcp, type Socket as NodeSocket } from 'node:net';
import { Readable, Writable } from 'node:stream';

/** Equivalente de teste de `cloudflare:sockets` sobre TCP puro (o TLS real é do runtime). */
export function connect(address: { hostname: string; port: number }) {
  const socket: NodeSocket = tcp(address.port, address.hostname);
  return {
    readable: Readable.toWeb(socket),
    writable: Writable.toWeb(socket),
    startTls(): never {
      throw new Error('TLS indisponível no dublê');
    },
    async close(): Promise<void> {
      socket.destroy();
    },
  };
}
