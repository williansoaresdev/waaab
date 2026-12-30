// Converte os payloads dos hooks nos eventos que a página entende:
//
//   { ts, sessionId, agentId, agentType, kind, tool, summary, toolUseId, project }
//
// toolUseId liga o início ao fim de uma ferramenta (um agente pode usar várias ao mesmo tempo).
// project é o nome da pasta, usado no seletor de sessões.
//
// Os hooks rodam em paralelo, então os eventos podem chegar fora de ordem. O estado guardado
// aqui serve para corrigir isso. Veja exemplos de payloads em docs/hook-payloads.md.

import { summarizeTool, toolLabel, toSummary } from './summary.js';

export const MAESTRO_ID = 'maestro';

const DELEGATION_TOOLS = new Set(['Agent', 'Task']);

// Notificações em que o Claude Code está parado esperando a pessoa.
const ATTENTION_SUMMARIES = {
  permission_prompt: 'Preciso da sua permissão',
  idle_prompt: 'Esperando você',
  elicitation_dialog: 'Preciso de uma resposta sua',
  elicitation_url_dialog: 'Preciso que você abra uma página',
  agent_needs_input: 'Preciso de uma resposta sua',
};

export function createNormalizer({ now = Date.now } = {}) {
  const sessions = new Map();

  function stateOf(sessionId) {
    if (!sessions.has(sessionId)) {
      sessions.set(sessionId, {
        openTools: new Set(),
        endedBeforeStart: new Set(),
        stoppedAgents: new Set(),
        delegations: new Map(), // toolUseId -> { type, description }
        tasks: new Map(), // agentId -> description
      });
    }
    return sessions.get(sessionId);
  }

  // Devolve uma lista: a maioria dos payloads gera um evento; alguns, nenhum ou dois.
  return function normalize(payload) {
    if (!payload || typeof payload.session_id !== 'string') return [];

    const state = stateOf(payload.session_id);
    const agentId = payload.agent_id ?? MAESTRO_ID;
    const base = {
      ts: now(),
      sessionId: payload.session_id,
      agentId,
      agentType: payload.agent_id ? payload.agent_type || 'sub-agente' : 'principal',
      tool: null,
      toolUseId: null,
      project: String(payload.cwd ?? '').split(/[\\/]/).filter(Boolean).at(-1) ?? '',
    };
    const event = (kind, summary, extra) => ({ ...base, kind, summary: toSummary(summary), ...extra });

    switch (payload.hook_event_name) {
      case 'SessionStart':
        return [event('session_start', 'Sessão iniciada')];

      case 'SessionEnd':
        sessions.delete(payload.session_id);
        return [event('session_end', 'Sessão encerrada')];

      case 'UserPromptSubmit':
        // O texto do pedido nunca é exibido. Relatórios de sub-agentes também passam por aqui.
        return [isAutomaticPrompt(payload.prompt)
          ? event('report', 'Recebi um relatório')
          : event('prompt', 'Novo pedido recebido')];

      case 'PreToolUse':
        return startTool(payload, state, agentId, event);

      case 'PostToolUse':
      case 'PostToolUseFailure':
        return endTool(payload, state, agentId, event);

      case 'SubagentStart':
        state.stoppedAgents.delete(agentId); // um sub-agente pode ser retomado
        return [event('agent_start', takeTaskOf(agentId, payload.agent_type, state) ?? 'Nova tarefa')];

      case 'SubagentStop':
        // agent_type vazio indica um agente interno do Claude Code, que nunca apareceu na tela.
        if (!payload.agent_id || !payload.agent_type) return [];
        state.stoppedAgents.add(agentId);
        return [event('agent_stop', 'Tarefa concluída')];

      case 'Notification': {
        const attention = ATTENTION_SUMMARIES[payload.notification_type];
        return [event(attention ? 'notification' : 'info', attention ?? payload.message ?? 'Notificação')];
      }

      case 'Stop':
        // O agente principal também para enquanto espera os sub-agentes em segundo plano.
        return [hasRunningSubagent(payload.background_tasks)
          ? event('partial_stop', 'Esperando os sub-agentes')
          : event('stop', 'Resposta concluída')];

      default:
        return [];
    }
  };
}

function startTool(payload, state, agentId, event) {
  const { tool_name: tool, tool_use_id: toolUseId = null, tool_input: input } = payload;
  if (state.stoppedAgents.has(agentId)) return [];
  if (state.endedBeforeStart.delete(toolUseId)) return [];

  state.openTools.add(toolUseId);
  if (DELEGATION_TOOLS.has(tool)) {
    state.delegations.set(toolUseId, { type: input?.subagent_type, description: input?.description });
  }
  return [event('tool_start', summarizeTool(tool, input, payload.cwd), { tool, toolUseId })];
}

function endTool(payload, state, agentId, event) {
  const { tool_name: tool, tool_use_id: toolUseId = null } = payload;
  const failed = payload.hook_event_name === 'PostToolUseFailure';
  if (!state.openTools.delete(toolUseId)) state.endedBeforeStart.add(toolUseId);

  const events = [];
  if (!state.stoppedAgents.has(agentId)) {
    const summary = `${failed ? 'Falhou' : 'Terminou'}: ${toolLabel(tool)}`;
    events.push(event(failed ? 'tool_error' : 'tool_end', summary, { tool, toolUseId }));
  }

  // Só aqui o Claude Code informa com certeza qual agente recebeu qual tarefa.
  const createdAgent = DELEGATION_TOOLS.has(tool) && payload.tool_response?.agentId;
  if (createdAgent) {
    const description = payload.tool_input?.description;
    state.delegations.delete(toolUseId);
    if (description && !state.stoppedAgents.has(createdAgent)) {
      state.tasks.set(createdAgent, description);
      const agentType = payload.tool_input.subagent_type ?? 'sub-agente';
      events.push(event('agent_task', description, { agentId: createdAgent, agentType }));
    }
  }
  return events;
}

// Tarefa do agente que acabou de nascer. Se ainda não foi informada, só a deduzimos quando há
// uma única delegação pendente daquele tipo; com várias, seria um palpite.
function takeTaskOf(agentId, agentType, state) {
  if (state.tasks.has(agentId)) return state.tasks.get(agentId);

  const candidates = [...state.delegations].filter(([, { type }]) => (type ?? 'general-purpose') === agentType);
  if (candidates.length !== 1) return undefined;
  const [toolUseId, { description }] = candidates[0];
  state.delegations.delete(toolUseId);
  return description;
}

function hasRunningSubagent(tasks) {
  return Array.isArray(tasks) && tasks.some((task) => task?.type === 'subagent' && task.status === 'running');
}

function isAutomaticPrompt(prompt) {
  return /^\s*<(agent-message|task-notification)/.test(prompt ?? '');
}
