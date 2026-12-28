// Servidor do Waaab: recebe os eventos dos hooks e os transmite para a página.
//
//   POST /event   payload de um hook (enviado por hooks/hook-forward.mjs)
//   GET  /events  fluxo SSE: primeiro um "snapshot" com o histórico, depois cada evento novo
//   GET  /        a página e suas imagens

import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { createNormalizer } from './src/normalizer.js';

const HOST = '127.0.0.1'; // só esta máquina consegue acessar
const DEFAULT_PORT = 4777;
const MAX_EVENTS = 500;
const MAX_BODY_BYTES = 20 * 1024 * 1024; // payloads podem trazer arquivos inteiros
const HEARTBEAT_MS = 15_000;
const PUBLIC_DIR = join(import.meta.dirname, 'public');

// Só estes arquivos são servidos.
const PUBLIC_FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/logo.png': ['logo.png', 'image/png'],
  '/wordmark.png': ['wordmark.png', 'image/png'],
  '/favicon.ico': ['favicon.ico', 'image/x-icon'],
};

export function createOfficeServer() {
  const normalize = createNormalizer();
  const history = [];
  const clients = new Set();

  function publish(event) {
    history.push(event);
    if (history.length > MAX_EVENTS) history.shift();
    for (const client of clients) client.write(`data: ${JSON.stringify(event)}\n\n`);
  }

  async function receiveEvent(req, res) {
    // Exigir JSON impede que uma página qualquer da internet envie eventos falsos para cá.
    if (!req.headers['content-type']?.startsWith('application/json')) return reply(res, 415);

    const body = await readBody(req);
    if (body === null) return reply(res, 413);

    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      return reply(res, 400);
    }
    normalize(payload).forEach(publish);
    reply(res, 204);
  }

  function openStream(res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    res.write(`retry: 2000\nevent: snapshot\ndata: ${JSON.stringify(history)}\n\n`);
    clients.add(res);
    res.on('close', () => clients.delete(res));
  }

  async function sendFile(res, [name, contentType]) {
    const content = await readFile(join(PUBLIC_DIR, name));
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
    res.end(content);
  }

  const server = createServer(async (req, res) => {
    try {
      if (!isLocalHost(req.headers.host)) return reply(res, 403);

      const { pathname } = new URL(req.url, 'http://localhost');
      const route = `${req.method} ${pathname}`;
      if (route === 'POST /event') return await receiveEvent(req, res);
      if (route === 'GET /events') return openStream(res);
      if (req.method === 'GET' && Object.hasOwn(PUBLIC_FILES, pathname)) {
        return await sendFile(res, PUBLIC_FILES[pathname]);
      }
      reply(res, 404);
    } catch (error) {
      console.error('Erro ao atender uma requisição:', error.message);
      if (!res.headersSent) reply(res, 500);
    }
  });

  // Um comentário periódico evita que a conexão SSE seja encerrada por inatividade.
  const heartbeat = setInterval(() => {
    for (const client of clients) client.write(': ping\n\n');
  }, HEARTBEAT_MS);
  server.on('close', () => clearInterval(heartbeat));

  return server;
}

function reply(res, status) {
  res.writeHead(status).end();
}

// Barra sites que apontem o próprio domínio para 127.0.0.1 a fim de ler os eventos.
function isLocalHost(host = '') {
  return ['localhost', '127.0.0.1'].includes(host.split(':')[0]);
}

// Devolve null se o corpo passar do limite.
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  return size > MAX_BODY_BYTES ? null : Buffer.concat(chunks).toString('utf8');
}

function openBrowser(url) {
  const [command, ...args] = {
    win32: ['explorer.exe', url],
    darwin: ['open', url],
  }[process.platform] ?? ['xdg-open', url];
  // Sem navegador, o servidor continua útil: o endereço já aparece no terminal.
  spawn(command, args, { stdio: 'ignore' }).on('error', () => {});
}

// Uso: node server.js [--open]   (--open também abre a página no navegador)
const isMainFile = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (isMainFile) {
  const port = Number(process.env.AGENT_OFFICE_PORT) || DEFAULT_PORT;
  const url = `http://localhost:${port}`;
  const shouldOpen = process.argv.includes('--open');

  const server = createOfficeServer();
  server.on('error', (error) => {
    const reason = error.code === 'EADDRINUSE'
      ? `a porta ${port} já está em uso. Talvez o Waaab já esteja ligado: ${url}`
      : error.message;
    console.error(`Não foi possível iniciar: ${reason}`);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    console.log(`Waaab aberto em ${url}`);
    if (shouldOpen) openBrowser(url);
  });
}
