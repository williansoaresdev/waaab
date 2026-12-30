![Logo do Waaab: um robô maestro regendo quatro robôs menores](assets/logo_full.png)

# Waaab

Waaab (Willson - Agents as a bot): um escritório em pixel-art que mostra, em tempo real, o trabalho do Claude
Code e de seus sub-agentes. Cada agente é um bot que anda até a estação correspondente ao que está
fazendo. Os dados vêm só dos hooks do Claude Code, e tudo roda na sua própria máquina.

## Como funciona

```
Claude Code → hooks/hook-forward.mjs → server.js → public/index.html
             (repassa o evento)      (resume e     (desenha os bots)
                                      transmite)
```

Um *hook* é um programa que o Claude Code executa quando algo acontece, como "vou usar uma
ferramenta" ou "um sub-agente começou".

1. O Claude Code executa `hooks/hook-forward.mjs` e entrega a ele os dados do evento.
2. O hook envia esses dados para o servidor, em `http://127.0.0.1:4777/event`.
3. O servidor transforma os dados em uma frase curta e a transmite para a página.
4. A página move o bot e mostra a frase em um balão.

O agente principal é o maestro **Willson**, de smoking e batuta, no palco central. Os sub-agentes entram pela
porta quando começam uma tarefa e vão embora quando terminam. Cada nome tem um visual fixo, e só a cor varia:

| Bot | Como reconhecer |
| --- | --- |
| Maria | Cabeça redonda, duas antenas e cachecol |
| Fred | Gravata e uma antena |
| Rose | Cabeça de TV e cachecol |
| Dude | Boné |
| Kitty | Duas anteninhas, como orelhas, e gravata-borboleta |
| Dooug | Mochila e antena parabólica |
| Lucia | Lâmpada na cabeça e crachá |
| Bark | Cabeça larga e fones, como orelhas caídas |
| Geekone | Óculos e antena de mola |
| Fink | Barbatana na cabeça e fones |

Os nomes só se repetem com mais de 10 sub-agentes ao mesmo tempo. Nesse caso, o repetido ganha um número, como
"Fred 2". Para trocar os nomes, edite `SKINS` e `MAESTRO_LOOK` em `public/index.html`.

As estações são:

| Estação | O que o agente está fazendo | Ferramentas do Claude Code |
| --- | --- | --- |
| 📖 Estante | Lendo ou buscando arquivos | `Read`, `Glob`, `Grep` |
| ✏️ Edição | Alterando arquivos | `Edit`, `Write`, `NotebookEdit` |
| 💻 Terminal | Rodando comandos | `Bash`, `PowerShell` |
| 🌐 Janela | Consultando a internet | `WebFetch`, `WebSearch` |
| 📋 Tarefas | Organizando tarefas ou delegando | `TodoWrite`, `TaskCreate`, `TaskUpdate`, `TaskList`, `TaskGet`, `Agent`, `Task` |

Enquanto um bot trabalha, a tela do rosto mostra o ícone da estação, e pulsos de luz correm da estação
até o Willson. Um `!` piscando sobre o bot indica que o Claude Code está esperando você. Na página, também é
possível escolher a sessão, pausar a animação e limpar a tela.

### Sons

- **Moedas caindo em um telefone público:** o Willson recebeu um novo pedido.
- **Toque de sino de recepção:** a resposta foi concluída e nenhum sub-agente continua trabalhando.

O som já vem ativo. Para silenciar, clique em **Desativar som** no topo da página. A escolha fica guardada no
navegador.

Mesmo com o som ativo, o navegador pode bloquear o áudio até o primeiro clique ou tecla na página. Nesse caso, o
botão mostra **Liberar som**. Para o Chrome não bloquear mais, faça isto uma vez:

1. Com a página aberta, clique no ícone à esquerda do endereço e abra **Configurações do site**.
2. Em **Som**, escolha **Permitir**.
3. Recarregue a página. O botão deve mostrar **Desativar som** sem nenhum clique.

Os sons valem para todas as sessões ou, se você escolher uma no topo da página, só para ela. Com a página
pausada, nada toca, e os sons desse período não tocam depois.

## Configurar em uma nova máquina

### 1. Instale os requisitos

- [Node.js](https://nodejs.org) 20.11 ou mais novo.
- [Git](https://git-scm.com), para baixar o projeto.
- [Claude Code](https://code.claude.com/docs), com o login já feito.

Para conferir a versão do Node.js, abra o PowerShell e rode:

```powershell
node --version
```

### 2. Baixe o projeto

Na pasta em que você guarda seus projetos, rode:

```powershell
git clone https://github.com/williansoaresdev/waaab.git
```

Entre na pasta criada. Os próximos comandos devem ser executados dentro dela:

```powershell
cd waaab
```

Não é preciso rodar `npm install`, porque o projeto não tem dependências.

### 3. Ajuste o caminho nos hooks

O arquivo `hooks/settings.example.json` traz os hooks prontos, mas aponta para
`C:/Projetos/Github/waaab`. Se você clonou o projeto em outra pasta, abra o arquivo em um editor de
texto e use **Localizar e substituir** para trocar esse caminho pelo seu. Ele aparece 10 vezes, uma
por evento.

Use `/` no caminho, mesmo no Windows. Por exemplo: `D:/Meus Projetos/waaab`.

### 4. Escolha onde instalar os hooks

| Alcance | Arquivo de destino |
| --- | --- |
| Todos os projetos (global) | `%USERPROFILE%\.claude\settings.json` |
| Um projeto, só para você | `<projeto>\.claude\settings.local.json` |
| Um projeto, para toda a equipe | `<projeto>\.claude\settings.json` |

Para acompanhar todos os seus trabalhos, use o global. Escolha **um só** lugar: se os
arquivos tiverem entradas diferentes, como caminhos diferentes, cada evento é enviado duas vezes.

### 5. Instale os hooks

Os comandos abaixo são para a instalação global. Primeiro, veja se o arquivo de destino já existe:

```powershell
Test-Path "$env:USERPROFILE\.claude\settings.json"
```

**Se a resposta for `False`**, garanta que a pasta de destino existe:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.claude"
```

Depois, copie o exemplo inteiro:

```powershell
Copy-Item hooks\settings.example.json "$env:USERPROFILE\.claude\settings.json"
```

**Se a resposta for `True`**, não copie por cima, pois você perderia suas configurações. Faça antes
uma cópia de segurança:

```powershell
Copy-Item "$env:USERPROFILE\.claude\settings.json" "$env:USERPROFILE\.claude\settings.backup.json"
```

Depois, abra o arquivo:

```powershell
notepad "$env:USERPROFILE\.claude\settings.json"
```

Acrescente a chave `"hooks"` do exemplo e mantenha as que já existem. Se o arquivo era assim:

```json
{
  "model": "opus"
}
```

ele deve ficar assim (repare na vírgula depois de `"opus"`):

```json
{
  "model": "opus",
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["C:/Projetos/Github/waaab/hooks/hook-forward.mjs"],
            "async": true,
            "timeout": 5
          }
        ]
      }
    ]
  }
}
```

O trecho acima mostra só o `SessionStart`; copie os 10 eventos do exemplo. Se o seu arquivo já tiver
a chave `"hooks"`, não crie outra: junte evento por evento e, quando o evento já existir, acrescente
o novo item à lista dele.

### 6. Confira se funcionou

1. Ligue o Waaab com dois cliques em `iniciar.bat`.
2. Abra uma **nova** sessão do Claude Code. No terminal, o comando `/hooks` lista os hooks ativos.
3. Peça algo simples, como "leia o README deste projeto". O Willson deve mostrar um balão na página.

Se um dia você mover ou renomear a pasta `waaab`, corrija o caminho no arquivo em que instalou os
hooks.

## Executar

Dê dois cliques em `iniciar.bat`. Ele verifica se o Node.js está instalado, liga o servidor e abre
<http://localhost:4777> no navegador. A janela preta é o servidor: deixe-a aberta enquanto quiser
acompanhar e feche-a para desligar.

Se o Waaab já estiver ligado, a nova janela avisa que a porta 4777 está em uso e não abre o
navegador. Feche essa janela e acesse o endereço acima.

Para fazer o mesmo pelo terminal, em qualquer sistema, rode na pasta do projeto:

```powershell
node server.js --open
```

Você não precisa deixar o servidor ligado o tempo todo. Com ele desligado, o Claude Code segue
normalmente, e os eventos desse período se perdem.

### Ver uma simulação

Com o servidor ligado, abra outro terminal na pasta do projeto e rode:

```powershell
node simulate.js
```

O comando encena uma sessão fictícia de cerca de 45 segundos, com três sub-agentes. Ele não depende
do Claude Code nem dos hooks. Se o botão no topo da página mostrar **Desativar som**, você ouve
as moedas no início e o sino no fim.

Se a simulação não aparecer, escolha a sessão `loja-exemplo` no seletor do topo da página.

## Problemas comuns

| Problema | O que fazer |
| --- | --- |
| "O Node.js nao foi encontrado" | Instale o Node.js e abra o `iniciar.bat` de novo. |
| "a porta 4777 já está em uso" | O Waaab provavelmente já está ligado: acesse <http://localhost:4777>. Se outro programa usa a porta, veja [Trocar a porta](#trocar-a-porta). |
| A página diz "Nenhum evento ainda" | Rode `node simulate.js`. Se a simulação aparecer, o problema está nos hooks: confira o caminho e abra uma nova sessão do Claude Code. |
| Só aparece o Willson | É o normal enquanto o Claude Code não delega trabalho. Se ele delegou, confira se os eventos `SubagentStart` e `SubagentStop` foram instalados e qual sessão está selecionada no topo da página. |
| Nenhum som toca | Clique no botão de som no topo da página até ouvir um sino de confirmação: um clique se ele mostrar **Ativar som** ou **Liberar som**, dois se mostrar **Desativar som**. Se o sino não tocar, confira o volume do computador e se a aba está sem áudio. Se tocar, veja se a página está pausada ou se outra sessão está selecionada. |
| Eventos duplicados | Os hooks estão instalados em dois lugares, com entradas diferentes. Remova-os de um deles. |

### Trocar a porta

Defina a variável `AGENT_OFFICE_PORT`. Por exemplo, para usar a porta 4999:

```powershell
setx AGENT_OFFICE_PORT 4999
```

Depois, feche e abra de novo o Claude Code, a janela do `iniciar.bat` e os terminais, pois só
programas abertos a partir daí recebem o novo valor. A página passa a ser <http://localhost:4999>.

## Limitações

- **Sem percentual de conclusão:** os hooks não informam esse dado.
- **Autoria dos eventos:** o que chega sem `agent_id` é atribuído ao Willson. Isso inclui pedidos
  de permissão, mesmo quando podem ter vindo de um sub-agente.
- **Willson na mesa:** ele não anda. A estação que ele está usando se acende.
- **Ferramentas sem estação**, como as de conectores, são usadas no lugar do próprio bot.
- **Permissão negada:** o Claude Code não avisa o fim da ferramenta. O bot pode continuar
  "trabalhando" até o agente terminar.
- **Resposta interrompida:** se você interromper o Claude Code ou houver um erro na API, o sino não toca.
- **Tarefa do bot:** quando vários sub-agentes do mesmo tipo começam juntos, ela pode aparecer
  primeiro como "Nova tarefa".
- **Dados sensíveis:** o texto dos seus pedidos, o conteúdo dos arquivos e as saídas dos comandos
  nunca vão para a página. Já nomes de arquivos, termos de busca, comandos e descrições de tarefas
  aparecem. Neles, chaves e senhas são reconhecidas por padrões (`src/redact.js`), que podem deixar
  escapar uma senha escrita como palavra comum.
- **Memória:** o servidor guarda só os últimos 500 eventos e perde tudo ao ser desligado.

## Adicionar uma skin

Em `public/index.html`, procure `const SKINS` e acrescente uma linha à lista:

```js
{ name: 'Nome', head: 'round', antenna: 'bulb', accessory: 'cap' },
```

O comentário acima da lista traz as opções. Para criar uma peça nova, acrescente o desenho em
`paintHead`, `paintAntenna` ou `paintAccessory`. As cores ficam em `PALETTES`.

Cada novo bot recebe uma skin que ninguém em cena esteja usando, de preferência uma que ainda não
apareceu na sessão. A cor é sorteada a partir do identificador do agente.

## Desenvolvimento

| Arquivo | Papel |
| --- | --- |
| `iniciar.bat` | Liga o servidor e abre a página no Windows |
| `hooks/hook-forward.mjs` | Repassa cada evento e desiste em até 300 ms, sem mostrar erro |
| `hooks/settings.example.json` | Configuração dos hooks, pronta para copiar |
| `server.js` | Recebe os eventos, guarda o histórico e o transmite por SSE |
| `src/normalizer.js` | Converte os payloads em eventos simples |
| `src/summary.js`, `src/redact.js` | Escrevem os textos dos balões e escondem segredos |
| `public/index.html` | A página: cenário, bots, balões, painel e sons |
| `public/*.png`, `public/favicon.ico` | Versões reduzidas de `assets/logo_full.png`, o logo original |
| `simulate.js` | Sessão fictícia para testes |
| `tools/record-payload.mjs` | Grava os dados brutos dos hooks, para estudo |
| `docs/hook-payloads.md` | Exemplos de payloads reais e o que aprendemos com eles |

Para rodar os testes, na pasta do projeto:

```powershell
node --test
```

Nos hooks, `"async": true` faz o Claude Code seguir trabalhando sem esperar. Só o `SessionEnd` não o
usa, porque um hook em segundo plano pode ser encerrado junto com a sessão.

Para gravar payloads novos, registre `tools/record-payload.mjs` como hook no lugar do
`hook-forward.mjs`. Ele grava em `logs/payloads.jsonl` o conteúdo bruto, inclusive prompts. A pasta
`logs/` fica fora do Git por isso; não a compartilhe sem revisar.

## Desinstalar os hooks

1. Abra o arquivo em que você instalou os hooks.
2. Remova as entradas que apontam para `hook-forward.mjs` e mantenha as demais. Se todos os hooks
   forem deste projeto, remova a chave `"hooks"` inteira.
3. Abra uma nova sessão do Claude Code.

Faça isso antes de apagar a pasta `waaab`; do contrário, o Claude Code continuará tentando executar
um arquivo que não existe mais.
