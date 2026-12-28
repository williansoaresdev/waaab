// Garante que o hook nunca trava nem falha, em qualquer estado do servidor.
// Rodar: node --test

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';

const HOOK = join(import.meta.dirname, '..', 'hooks', 'hook-forward.mjs');

// Prazo interno do hook (300 ms) mais uma folga para o Windows iniciar o Node.
const MAX_DURATION_MS = 1500;

function runHook({ port, input, closeStdin = true }) {
  return new Promise((resolve) => {
    const startedAt = performance.now();
    const hook = spawn(process.execPath, [HOOK], {
      env: { ...process.env, AGENT_OFFICE_PORT: String(port) },
    });
    let output = '';
    hook.stdout.on('data', (data) => (output += data));
    hook.stderr.on('data', (data) => (output += data));
    hook.stdin.on('error', () => {}); // o hook pode sair antes de ler tudo
    hook.on('close', (code) => {
      resolve({ code, output, duration: performance.now() - startedAt });
    });
    if (closeStdin) hook.stdin.end(input);
    else hook.stdin.write(input);
  });
}

async function startServer(t, handler) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return server;
}

function assertHarmless(t, { code, output, duration }) {
  t.diagnostic(`duração: ${Math.round(duration)} ms`);
  assert.equal(code, 0);
  assert.equal(output, '');
  assert.ok(duration < MAX_DURATION_MS, `demorou ${duration} ms`);
}

test('entrega o JSON intacto quando o servidor está ligado', async (t) => {
  let received;
  const server = await startServer(t, async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    received = { method: req.method, url: req.url, body: Buffer.concat(chunks).toString() };
    res.writeHead(204).end();
  });
  const input = JSON.stringify({ prompt: 'ação 🤖', content: 'x'.repeat(1_000_000) });

  const result = await runHook({ port: server.address().port, input });

  assertHarmless(t, result);
  assert.deepEqual(received, { method: 'POST', url: '/event', body: input });
});

test('sai em silêncio com o servidor desligado', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));

  assertHarmless(t, await runHook({ port, input: '{}' }));
});

test('desiste quando o servidor aceita a conexão mas não responde', async (t) => {
  const server = await startServer(t, () => {});

  assertHarmless(t, await runHook({ port: server.address().port, input: '{}' }));
});

test('desiste quando o stdin nunca é fechado', async (t) => {
  const server = await startServer(t, (_req, res) => res.end());

  assertHarmless(t, await runHook({ port: server.address().port, input: '{', closeStdin: false }));
});
