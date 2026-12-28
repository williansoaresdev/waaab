// Emite uma sessão fictícia (maestro + 3 sub-agentes) para ver o escritório sem o Claude Code.
// Os payloads imitam os reais e passam pelo mesmo caminho: servidor, normalizador e página.
//
// Uso: node simulate.js   (com o servidor já ligado)

import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = Number(process.env.AGENT_OFFICE_PORT) || 4777;
const CWD = 'C:\\Projetos\\loja-exemplo';
const sessionId = randomUUID();

const agent = (type) => ({ agent_id: randomUUID().replaceAll('-', '').slice(0, 17), agent_type: type });
const MAESTRO = {};
const explorer = agent('Explore');
const developer = agent('general-purpose');
const researcher = agent('pesquisador');

async function send(hookEventName, who, fields = {}) {
  await fetch(`http://127.0.0.1:${PORT}/event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, cwd: CWD, hook_event_name: hookEventName, ...who, ...fields }),
  });
}

async function useTool(who, tool, input, seconds, { fails = false } = {}) {
  const call = { tool_name: tool, tool_input: input, tool_use_id: `toolu_${randomUUID()}` };
  await send('PreToolUse', who, call);
  await sleep(seconds * 1000);
  await send(fails ? 'PostToolUseFailure' : 'PostToolUse', who, call);
  await sleep(700);
}

async function delegate(who, description) {
  const call = {
    tool_name: 'Agent',
    tool_input: { description, subagent_type: who.agent_type },
    tool_use_id: `toolu_${randomUUID()}`,
  };
  await send('PreToolUse', MAESTRO, call);
  await sleep(600);
  await send('SubagentStart', who);
  await send('PostToolUse', MAESTRO, { ...call, tool_response: { agentId: who.agent_id } });
  await sleep(900);
}

async function explore() {
  await useTool(explorer, 'Glob', { pattern: 'app/**/*.php' }, 3);
  await useTool(explorer, 'Read', { file_path: `${CWD}\\app\\Models\\User.php` }, 4);
  await useTool(explorer, 'Grep', { pattern: 'belongsTo' }, 3);
  await send('SubagentStop', explorer);
}

async function develop() {
  await useTool(developer, 'Read', { file_path: `${CWD}\\app\\Cart.php` }, 3);
  await useTool(developer, 'Edit', { file_path: `${CWD}\\app\\Cart.php` }, 5);
  await useTool(developer, 'Bash', { command: 'npm test' }, 4, { fails: true });
  await useTool(developer, 'Edit', { file_path: `${CWD}\\app\\Cart.php` }, 3);
  await useTool(developer, 'Bash', { command: 'API_KEY=valor-ficticio npm test' }, 4);
  await send('SubagentStop', developer);
}

async function research() {
  await useTool(researcher, 'WebSearch', { query: 'boas práticas de checkout' }, 4);
  await useTool(researcher, 'WebFetch', { url: 'https://example.com/guia?chave=ficticia' }, 5);
  await useTool(researcher, 'TodoWrite', {}, 3);
  await send('SubagentStop', researcher);
}

async function runSession() {
  await send('SessionStart', MAESTRO, { source: 'startup' });
  await sleep(1000);
  await send('UserPromptSubmit', MAESTRO, { prompt: 'Corrija o carrinho da loja' });
  await sleep(1500);
  await useTool(MAESTRO, 'TodoWrite', {}, 2);

  await delegate(explorer, 'Mapear os modelos');
  await delegate(developer, 'Corrigir o carrinho');
  await delegate(researcher, 'Pesquisar checkout');
  await Promise.all([explore(), develop(), research()]);

  await sleep(2000);
  await send('Notification', MAESTRO, { notification_type: 'permission_prompt', message: 'Claude needs your permission' });
  await sleep(6000);
  await useTool(MAESTRO, 'Bash', { command: 'git status' }, 2);
  await send('Stop', MAESTRO);
}

try {
  console.log('Simulando uma sessão de cerca de 45 segundos...');
  await runSession();
  console.log('Simulação concluída.');
} catch (error) {
  const offline = error.cause?.code === 'ECONNREFUSED';
  console.error(offline ? 'Servidor desligado. Rode antes: node server.js' : error);
  process.exitCode = 1;
}
