// Transforma a chamada de uma ferramenta em uma frase curta para o balão do bot.

import { redact } from './redact.js';

export const MAX_SUMMARY_LENGTH = 60;

// Comandos cujos argumentos são dados, e não uma ação: mostramos só o nome do comando.
const DATA_COMMANDS = new Set(['echo', 'printf', 'export', 'set', 'setx', 'sshpass', 'read']);

const describe = {
  Read: (input, cwd) => `Lendo ${shortPath(input.file_path, cwd)}`,
  Glob: (input) => `Buscando arquivos ${input.pattern ?? ''}`,
  Grep: (input) => `Buscando "${input.pattern ?? ''}"`,
  Edit: (input, cwd) => `Editando ${shortPath(input.file_path, cwd)}`,
  Write: (input, cwd) => `Escrevendo ${shortPath(input.file_path, cwd)}`,
  NotebookEdit: (input, cwd) => `Editando ${shortPath(input.notebook_path, cwd)}`,
  Bash: (input) => `Rodando: ${shortCommand(input.command)}`,
  PowerShell: (input) => `Rodando: ${shortCommand(input.command)}`,
  WebFetch: (input) => `Abrindo ${hostOf(input.url)}`,
  WebSearch: (input) => `Pesquisando "${input.query ?? ''}"`,
  Agent: (input) => `Delegando: ${input.description ?? 'nova tarefa'}`,
  Task: (input) => `Delegando: ${input.description ?? 'nova tarefa'}`,
  TodoWrite: () => 'Atualizando as tarefas',
  TaskCreate: () => 'Criando uma tarefa',
  TaskUpdate: () => 'Atualizando as tarefas',
  TaskList: () => 'Consultando as tarefas',
  TaskGet: () => 'Consultando as tarefas',
  Skill: (input) => `Usando a habilidade ${input.skill ?? ''}`,
  AskUserQuestion: () => 'Fazendo uma pergunta',
  SubagentHandback: () => 'Entregando o relatório',
};

export function summarizeTool(tool, input, cwd) {
  const text = Object.hasOwn(describe, tool)
    ? describe[tool](input ?? {}, cwd)
    : `Usando ${toolLabel(tool)}`;
  return toSummary(text);
}

// Limpa, protege e só então corta: cortar antes poderia esconder uma chave da redact().
export function toSummary(text) {
  const clean = redact(String(text)).replace(/\s+/g, ' ').trim();
  const chars = [...clean];
  if (chars.length <= MAX_SUMMARY_LENGTH) return clean;
  return chars.slice(0, MAX_SUMMARY_LENGTH - 1).join('') + '…';
}

// Ferramentas de conectores chegam como mcp__servidor__ferramenta.
export function toolLabel(tool) {
  return String(tool).startsWith('mcp__') ? tool.split('__').at(-1) : String(tool);
}

// Dentro do projeto, o caminho relativo. Fora dele, só o final, sem expor pastas do usuário.
function shortPath(path, cwd = '') {
  if (!path) return 'um arquivo';
  const file = String(path).replaceAll('\\', '/');
  const root = `${String(cwd).replaceAll('\\', '/').replace(/\/$/, '')}/`;
  const isInsideProject = root !== '/' && file.toLowerCase().startsWith(root.toLowerCase());
  const visible = isInsideProject ? file.slice(root.length) : file;

  const parts = visible.split('/').filter(Boolean);
  const fits = visible.length <= 45;
  if (isInsideProject && fits) return visible;
  return parts.length > 2 ? `…/${parts.slice(-2).join('/')}` : parts.join('/');
}

function shortCommand(command) {
  // O "cd" inicial só diz onde o comando roda: interessa o que vem depois dele.
  const withoutCd = String(command ?? '').trim()
    .replace(/^cd\s+("[^"]*"|'[^']*'|[^\s;&]+)\s*(&&|;|\n)\s*/, '')
    .split('\n')[0];
  const program = withoutCd.split(/\s/)[0];
  if (DATA_COMMANDS.has(program.toLowerCase()) || program.startsWith('$env:')) {
    return program.split('=')[0];
  }
  return withoutCd;
}

// Só o domínio: o restante do endereço pode conter chaves de acesso.
function hostOf(url) {
  return URL.canParse(url) ? new URL(url).hostname : 'uma página';
}
