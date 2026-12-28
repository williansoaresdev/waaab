import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_SUMMARY_LENGTH, summarizeTool } from '../src/summary.js';

const CWD = 'C:\\Projetos\\loja';
const bash = (command) => summarizeTool('Bash', { command }, CWD);

test('descreve as ferramentas comuns', () => {
  const read = (file_path) => summarizeTool('Read', { file_path }, CWD);
  assert.equal(read('C:\\Projetos\\loja\\app\\Models\\User.php'), 'Lendo app/Models/User.php');
  assert.equal(read('C:\\Users\\Ana\\docs\\notas\\a.txt'), 'Lendo …/notas/a.txt');
  assert.equal(bash('npm test'), 'Rodando: npm test');
  assert.equal(bash('cd /c/Projetos/loja && npm test'), 'Rodando: npm test');
  assert.equal(bash('cd /c/Projetos/loja\nnpm test'), 'Rodando: npm test');
  assert.equal(summarizeTool('Grep', { pattern: 'foo' }, CWD), 'Buscando "foo"');
  assert.equal(summarizeTool('mcp__abc__list_events', {}, CWD), 'Usando list_events');
  assert.equal(summarizeTool('constructor', {}, CWD), 'Usando constructor');
});

test('nunca mostra segredos', () => {
  const commands = [
    'API_KEY=S3GREDO npm start',
    'DB_PASS="S3GREDO com espaço" npm start',
    'mysql --password S3GREDO loja',
    'mysql --password=S3GREDO loja',
    'curl -H "Authorization: Bearer S3GREDO" https://x.dev',
    'curl https://ana:S3GREDO@x.dev',
    'curl "https://x.dev/?access_token=S3GREDO"',
    'curl -d \'{"senha": "S3GREDO"}\' x.dev',
    'echo S3GREDO > .env',
    '$env:TOKEN="S3GREDO"; npm start',
    'gh auth login --with-token ghp_S3GREDO',
    'deploy S3GREDOa1b2c3d4e5f6a7b8c9d0e1f2',
  ];
  for (const command of commands) assert.doesNotMatch(bash(command), /S3GREDO/, command);
  assert.equal(
    summarizeTool('WebFetch', { url: 'https://x.dev/a?k=S3GREDO' }, CWD),
    'Abrindo x.dev',
  );
});

test('respeita o limite de tamanho', () => {
  assert.ok(bash(`npm run ${'muito-longo '.repeat(20)}`).length <= MAX_SUMMARY_LENGTH);
  const longPath = `${CWD}\\${'pasta\\'.repeat(20)}arquivo.js`;
  assert.equal(summarizeTool('Read', { file_path: longPath }, CWD), 'Lendo …/pasta/arquivo.js');
});
