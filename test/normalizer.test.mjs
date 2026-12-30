import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createNormalizer } from '../src/normalizer.js';

const SESSION = { session_id: 's1', cwd: 'C:\\Projetos\\loja' };
const SUB = { agent_id: 'a1', agent_type: 'Explore' };

function setup() {
  const normalize = createNormalizer({ now: () => 1000 });
  return (hook_event_name, fields = {}) => normalize({ ...SESSION, hook_event_name, ...fields });
}

const kinds = (events) => events.map((event) => event.kind);

test('atribui ao maestro o que não tem agent_id', () => {
  const send = setup();
  const call = { tool_name: 'Bash', tool_input: { command: 'npm test' }, tool_use_id: 't1' };

  assert.deepEqual(send('PreToolUse', call), [{
    ts: 1000, sessionId: 's1', agentId: 'maestro', agentType: 'principal', kind: 'tool_start',
    tool: 'Bash', summary: 'Rodando: npm test', toolUseId: 't1', project: 'loja',
  }]);
  assert.equal(send('PreToolUse', { ...call, ...SUB, tool_use_id: 't2' })[0].agentId, 'a1');
});

test('uma falha também encerra a ferramenta', () => {
  const send = setup();
  send('PreToolUse', { tool_name: 'Bash', tool_use_id: 't1' });
  const [event] = send('PostToolUseFailure', { tool_name: 'Bash', tool_use_id: 't1', error: 'saída' });
  assert.equal(event.kind, 'tool_error');
  assert.equal(event.summary, 'Falhou: Bash');
});

test('descarta o início que chega depois do fim', () => {
  const send = setup();
  assert.deepEqual(kinds(send('PostToolUse', { tool_name: 'Read', tool_use_id: 't1' })), ['tool_end']);
  assert.deepEqual(send('PreToolUse', { tool_name: 'Read', tool_use_id: 't1' }), []);
});

test('ignora eventos de um sub-agente que já saiu, até ele ser retomado', () => {
  const send = setup();
  const late = { ...SUB, tool_name: 'SubagentHandback', tool_use_id: 't1' };
  send('SubagentStart', SUB);
  send('PreToolUse', late);
  assert.deepEqual(kinds(send('SubagentStop', SUB)), ['agent_stop']);
  assert.deepEqual(send('PostToolUse', late), []);

  send('SubagentStart', SUB);
  assert.equal(send('PreToolUse', { ...SUB, tool_name: 'Read', tool_use_id: 't2' }).length, 1);
});

test('informa a tarefa do sub-agente', () => {
  const send = setup();
  const call = (id, description) => ({
    tool_name: 'Agent', tool_use_id: id, tool_input: { description, subagent_type: 'Explore' },
  });
  send('PreToolUse', call('t1', 'Ler modelos'));
  assert.equal(send('SubagentStart', SUB)[0].summary, 'Ler modelos');

  // Com duas delegações iguais não dá para saber qual é qual: espera a confirmação.
  send('PreToolUse', call('t2', 'Ler rotas'));
  send('PreToolUse', call('t3', 'Ler testes'));
  assert.equal(send('SubagentStart', { ...SUB, agent_id: 'a2' })[0].summary, 'Nova tarefa');
  const events = send('PostToolUse', { ...call('t3', 'Ler testes'), tool_response: { agentId: 'a2' } });
  assert.deepEqual(kinds(events), ['tool_end', 'agent_task']);
  assert.equal(events[1].agentId, 'a2');
  assert.equal(events[1].summary, 'Ler testes');
});

test('não repassa o texto do pedido', () => {
  const [event] = setup()('UserPromptSubmit', { prompt: 'minha senha é 123' });
  assert.equal(event.summary, 'Novo pedido recebido');
});

test('ignora agentes internos e payloads desconhecidos', () => {
  const send = setup();
  assert.deepEqual(send('SubagentStop', { agent_id: 'x', agent_type: '' }), []);
  assert.deepEqual(send('EventoNovo'), []);
  assert.deepEqual(createNormalizer()(null), []);
});

test('separa o pedido de uma pessoa do relatório de um sub-agente', () => {
  const send = setup();
  assert.deepEqual(kinds(send('UserPromptSubmit', { prompt: 'Corrija o carrinho' })), ['prompt']);
  assert.deepEqual(kinds(send('UserPromptSubmit', { prompt: '<agent-message from="a1">' })), ['report']);
});

test('a resposta só está concluída quando nenhum sub-agente trabalha', () => {
  const send = setup();
  const task = (type, status) => ({ background_tasks: [{ id: 'a1', type, status }] });
  assert.deepEqual(kinds(send('Stop', task('subagent', 'running'))), ['partial_stop']);
  assert.deepEqual(kinds(send('Stop', task('subagent', 'completed'))), ['stop']);
  assert.deepEqual(kinds(send('Stop', task('shell', 'running'))), ['stop']); // ex.: um servidor ligado
  assert.deepEqual(kinds(send('Stop')), ['stop']);
});
