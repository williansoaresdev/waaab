// Ferramenta de estudo: grava em arquivo o JSON exato que o Claude Code entrega a um hook.
//
// Uso: registre este script como hook (no lugar do hook-forward.mjs) e abra uma sessão.
// Cada evento vira uma linha em logs/payloads.jsonl.
//
// Atenção: o arquivo guarda o conteúdo bruto, inclusive prompts. A pasta logs/ está no
// .gitignore; não a compartilhe sem revisar.

import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOG_DIR = join(import.meta.dirname, '..', 'logs');
const STDIN = 0;

try {
  const payload = JSON.parse(readFileSync(STDIN, 'utf8'));
  const line = JSON.stringify({ recordedAt: new Date().toISOString(), payload });

  mkdirSync(LOG_DIR, { recursive: true });
  appendFileSync(join(LOG_DIR, 'payloads.jsonl'), line + '\n');
} catch {
  // Um hook de observação nunca deve atrapalhar a sessão: na dúvida, não faz nada.
}
