import assert from 'node:assert/strict';
import { request } from 'node:http';
import { test } from 'node:test';

import { createOfficeServer } from '../server.js';

async function start(t) {
  const server = createOfficeServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

const post = (url, body, type = 'application/json') =>
  fetch(`${url}/event`, { method: 'POST', headers: { 'Content-Type': type }, body });

const prompt = (session_id) => JSON.stringify({ session_id, hook_event_name: 'UserPromptSubmit' });

// Lê o fluxo SSE até a condição ser verdadeira e devolve o texto recebido.
async function readUntil(reader, condition) {
  const decoder = new TextDecoder();
  let text = '';
  while (!condition(text)) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  return text;
}

test('envia o histórico (até 500 eventos) e depois os eventos novos', async (t) => {
  const url = await start(t);
  for (let i = 1; i <= 501; i++) await post(url, prompt(`s${i}`));

  const stream = await fetch(`${url}/events`);
  const reader = stream.body.getReader();
  const snapshot = await readUntil(reader, (text) => text.endsWith('\n\n'));
  const history = JSON.parse(snapshot.match(/^data: (.*)$/m)[1]);
  assert.equal(history.length, 500);
  assert.equal(history[0].sessionId, 's2');

  await post(url, prompt('novo'));
  assert.match(await readUntil(reader, (text) => text.includes('\n\n')), /"sessionId":"novo"/);
});

test('recusa entradas inválidas sem cair', async (t) => {
  const url = await start(t);
  assert.equal((await post(url, '{quebrado')).status, 400);
  assert.equal((await post(url, prompt('s'), 'text/plain')).status, 415);
  assert.equal((await fetch(`${url}/outra`)).status, 404);
  assert.equal((await post(url, prompt('s'))).status, 204);
});

test('serve a página e as imagens, e nada além disso', async (t) => {
  const url = await start(t);
  for (const [path, type] of [['/', 'text/html'], ['/logo.png', 'image/png'], ['/wordmark.png', 'image/png'], ['/favicon.ico', 'image/x-icon']]) {
    const response = await fetch(url + path);
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get('content-type').startsWith(type), path);
  }
  for (const path of ['/server.js', '/..%2fserver.js', '/constructor']) {
    assert.equal((await fetch(url + path)).status, 404, path);
  }
});

test('só atende endereços locais', async (t) => {
  const url = await start(t);
  const status = await new Promise((resolve) => {
    request(url, { headers: { host: 'site-malicioso.com' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).end();
  });
  assert.equal(status, 403);
});
