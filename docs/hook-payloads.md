# Payloads reais dos hooks

Capturados em 28/12/2026 no Windows, com `tools/record-payload.mjs`. Identificadores e nome de
usuário foram trocados e textos longos foram cortados. A referência oficial é
<https://code.claude.com/docs/en/hooks>.

`Notification` ainda não foi capturado: para ele só temos a documentação.

## O que os payloads mostram

- **Quem fez a ação:** eventos de um sub-agente trazem `agent_id` e `agent_type`. No agente
  principal esses campos não existem.
- **Quando:** nenhum payload traz data ou hora. O servidor precisa marcar a chegada.
- **Início e fim de uma ferramenta** são ligados pelo `tool_use_id`.
- **Ferramenta que falha** gera `PostToolUseFailure`, e não `PostToolUse`.
- **Tarefa do sub-agente:** `SubagentStart` não a informa. O `PostToolUse` da ferramenta `Agent`
  traz `agentId` e `description`, o que permite ligar os dois.
- **Depois da despedida:** o `PostToolUse` de `SubagentHandback` (a entrega do relatório) chegou
  depois do `SubagentStop`. Um evento atrasado não pode recriar o bot.
- **`UserPromptSubmit` nem sempre é uma pessoa:** ele também disparou quando um sub-agente
  devolveu o relatório.
- **Conteúdo sensível:** prompts, comandos, conteúdo de arquivos e saídas vêm completos no payload.

## Campos comuns

Aparecem em quase todos os eventos (`prompt_id` só depois do primeiro prompt) e foram omitidos
dos exemplos abaixo.

```json
{
  "session_id": "<uuid>",
  "transcript_path": "C:\\Users\\<usuario>\\.claude\\projects\\C--Projetos-Github-waaab\\<uuid>.jsonl",
  "cwd": "C:\\Projetos\\Github\\waaab",
  "scratchpad_dir": "C:\\Users\\<usuario>\\AppData\\Local\\Temp\\claude\\s\\317041221306\\scratchpad",
  "prompt_id": "<uuid>"
}
```

## SessionStart

```json
{
  "hook_event_name": "SessionStart",
  "source": "startup"
}
```

## UserPromptSubmit

```json
{
  "permission_mode": "default",
  "hook_event_name": "UserPromptSubmit",
  "prompt": "Teste de hooks. Faça exatamente isto, nesta ordem: 1) leia README.md com Read; 2) rode com… (cortado)"
}
```

## PreToolUse, agente principal (não há `agent_id`)

```json
{
  "permission_mode": "auto",
  "effort": {
    "level": "medium"
  },
  "model": "claude-opus-5-6",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "PreToolUse",
  "tool_name": "Read",
  "tool_input": {
    "file_path": "C:\\Projetos\\Github\\waaab\\README.md"
  },
  "tool_use_id": "toolu_…sDgAv"
}
```

## PostToolUse, agente principal

```json
{
  "permission_mode": "auto",
  "effort": {
    "level": "medium"
  },
  "model": "claude-opus-5-6",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "PostToolUse",
  "tool_name": "Read",
  "tool_input": {
    "file_path": "C:\\Projetos\\Github\\waaab\\README.md"
  },
  "tool_response": {
    "type": "text",
    "file": {
      "filePath": "C:\\Projetos\\Github\\waaab\\README.md",
      "content": "# waaab\nWill-Agents-As-A-Bot\n",
      "numLines": 3,
      "startLine": 1,
      "totalLines": 3
    }
  },
  "tool_use_id": "toolu_…sDgAv",
  "duration_ms": 26
}
```

## PostToolUseFailure (ferramenta que falhou)

```json
{
  "permission_mode": "auto",
  "effort": {
    "level": "medium"
  },
  "model": "claude-opus-5-6",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "PostToolUseFailure",
  "tool_name": "Bash",
  "tool_input": {
    "command": "cd /c/Projetos/Github/waaab; node missing-file.js"
  },
  "tool_use_id": "toolu_…cKS3n",
  "error": "Exit code 1\nnode:internal/modules/cjs/loader:1520\r\n  throw err;\r\n  ^\r\n\r\nError: Cannot find… (cortado)",
  "is_interrupt": false,
  "duration_ms": 305
}
```

## PreToolUse da ferramenta Agent (delegação)

```json
{
  "permission_mode": "auto",
  "effort": {
    "level": "medium"
  },
  "model": "claude-opus-5-6",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "PreToolUse",
  "tool_name": "Agent",
  "tool_input": {
    "description": "Ler início da LICENSE",
    "prompt": "Teste de captura de hooks. Leia com a ferramenta Read as 5 primeiras linhas de C:\\Projetos… (cortado)",
    "subagent_type": "Explore",
    "model": "haiku"
  },
  "tool_use_id": "toolu_…PyP1r"
}
```

## PostToolUse da ferramenta Agent (traz o `agentId` criado)

```json
{
  "permission_mode": "auto",
  "effort": {
    "level": "medium"
  },
  "model": "claude-opus-5-6",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "PostToolUse",
  "tool_name": "Agent",
  "tool_input": {
    "description": "Ler início da LICENSE",
    "prompt": "Teste de captura de hooks. Leia com a ferramenta Read as 5 primeiras linhas de C:\\Projetos… (cortado)",
    "subagent_type": "Explore",
    "model": "haiku"
  },
  "tool_response": {
    "isAsync": true,
    "status": "async_launched",
    "agentId": "ab147eda97df9fed4",
    "description": "Ler início da LICENSE",
    "resolvedModel": "claude-haiku-5-5",
    "prompt": "Teste de captura de hooks. Leia com a ferramenta Read as 5 primeiras linhas de C:\\Projetos… (cortado)",
    "outputFile": "C:\\Users\\<usuario>\\AppData\\Local\\Temp\\claude\\1e1f11e502b7716f\\<uuid>\\tasks\\ab147eda97df9fe… (cortado)",
    "canReadOutputFile": true,
    "canContinueAgent": true
  },
  "tool_use_id": "toolu_…PyP1r",
  "duration_ms": 311
}
```

## SubagentStart

```json
{
  "agent_id": "ab147eda97df9fed4",
  "agent_type": "Explore",
  "hook_event_name": "SubagentStart"
}
```

## PreToolUse, dentro do sub-agente

```json
{
  "permission_mode": "auto",
  "agent_id": "ab147eda97df9fed4",
  "agent_type": "Explore",
  "effort": {
    "level": "medium"
  },
  "model": "claude-haiku-5-5",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "PreToolUse",
  "tool_name": "Read",
  "tool_input": {
    "file_path": "C:\\Projetos\\Github\\waaab\\LICENSE",
    "limit": 5
  },
  "tool_use_id": "toolu_…zFXnz"
}
```

## SubagentStop

```json
{
  "permission_mode": "auto",
  "agent_id": "aa7f8cf25726c4ebf",
  "agent_type": "Explore",
  "effort": {
    "level": "medium"
  },
  "model": "claude-haiku-5-5",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "SubagentStop",
  "stop_hook_active": false,
  "agent_transcript_path": "C:\\Users\\<usuario>\\.claude\\projects\\C--Projetos-Github-waaab\\<uuid>\\subagents\\agent-aa7f8c… (cortado)",
  "last_assistant_message": "2",
  "background_tasks": [
    {
      "id": "ab147eda97df9fed4",
      "type": "subagent",
      "status": "running",
      "description": "Ler início da LICENSE",
      "agent_type": "Explore"
    },
    {
      "id": "aa7f8cf25726c4ebf",
      "type": "subagent",
      "status": "running",
      "description": "Buscar \"Agents\" no README",
      "agent_type": "Explore"
    }
  ],
  "session_crons": []
}
```

## Stop

```json
{
  "permission_mode": "auto",
  "effort": {
    "level": "medium"
  },
  "model": "claude-opus-5-6",
  "context_window": {
    "context_window_size": 1000000
  },
  "hook_event_name": "Stop",
  "stop_hook_active": false,
  "last_assistant_message": "A Parte 1 está entregue e aguarda o OK de Will para começar o servidor.",
  "background_tasks": [],
  "session_crons": []
}
```

## SessionEnd

```json
{
  "hook_event_name": "SessionEnd",
  "reason": "other"
}
```
