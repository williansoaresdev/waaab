// Hook do Claude Code: repassa o evento recebido pelo stdin ao servidor do Agent Office.
//
// Regra principal: este script nunca pode atrapalhar o Claude Code. Por isso ele
//   - não escreve nada na saída (o Claude Code interpreta o stdout de alguns hooks);
//   - desiste após DEADLINE_MS, mesmo que o stdin ou o servidor estejam travados;
//   - termina sempre com código 0 (o código 2, por exemplo, bloquearia a ferramenta).

import { request } from 'node:http';

// 127.0.0.1 em vez de "localhost" evita que o Windows tente antes o endereço IPv6 (::1).
const SERVER = {
  host: '127.0.0.1',
  port: process.env.AGENT_OFFICE_PORT || 4777,
  path: '/event',
};
const DEADLINE_MS = 300;

const quit = () => process.exit(0);

setTimeout(quit, DEADLINE_MS);
process.on('uncaughtException', quit);
process.on('unhandledRejection', quit);

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const body = Buffer.concat(chunks);

const req = request({
  ...SERVER,
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Content-Length': body.length },
});
req.on('response', quit);
req.on('error', quit);
req.end(body);
