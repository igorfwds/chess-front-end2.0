# Xadrez Multiplayer - AV2 (Front-End CESAR School)

Evolucao do jogo de xadrez entregue na AV1. Mudancas obrigatorias:

- Reescrito em **React** (via CDN, sem build), **sem manipulacao direta do DOM**.
  Toda a UI e descrita por componentes/estado. O unico `getElementById` usado
  e o do `ReactDOM.render`, ponto de montagem padrao do React.
- **Multiplayer real entre maquinas diferentes** via WebSocket.
- **Toda a logica do xadrez (regras, validacao, xeque, xeque-mate, empate,
  pontuacao e troca de turno) roda no backend.** O frontend so envia cliques
  e renderiza o estado serializado que o servidor manda.
- **Persistencia em SQLite** (modulo nativo `node:sqlite`): cada partida
  finalizada e gravada e os jogadores acumulam estatisticas
  (vitorias / empates / derrotas). O lobby mostra ranking e ultimas partidas.

## Estrutura

```
jogo_av2/
├── README.md
├── backend/
│   ├── package.json
│   ├── server.js   -> Express + WebSocket, gerencia salas, expoe /api/*
│   ├── jogo.js     -> Classes Peca, Tabuleiro, Jogador, Jogo (logica pura)
│   ├── db.js       -> Camada SQLite (schema, ranking, registro de partidas)
│   └── xadrez.db   -> Arquivo SQLite (criado na 1a execucao, fora do git)
└── frontend/
    ├── index.html  -> Lobby (so estrutura, sem JS embutido)
    ├── index.css
    ├── index.jsx   -> Componente Lobby + Ranking + UltimasPartidas (React)
    ├── jogo.html   -> Tela do jogo (so estrutura)
    ├── jogo.css
    └── jogo.jsx    -> Componentes da partida (React)
```

## Pre-requisitos

- **Node.js 22+** (o backend usa `node:sqlite`, nativo no Node 22+)
- Navegador moderno em cada maquina
- Os dois computadores na **mesma rede** (Wi-Fi/LAN ou hotspot)

---

## Rodando

### 1. Instalar dependencias (so na primeira vez)

```bash
cd backend
npm install
```

### 2. Subir o servidor

```bash
cd backend
npm start
```

Saida esperada:

```
Servidor de xadrez ouvindo em http://localhost:3001
```

O proprio backend serve o frontend, entao **nao abra o `index.html` direto** -
sempre acesse via `http://...:3001`.

### 3. Descobrir o IP da maquina-servidor (so para multiplayer)

No Mac que esta rodando o servidor:

```bash
ipconfig getifaddr en0
```

Anote o IP retornado (ex.: `192.168.0.25`).

No Windows, em outro terminal:

```cmd
ipconfig
```

Olhe o IPv4 do adaptador ativo. Os dois IPs precisam ter o **mesmo prefixo**
(ex.: ambos comecando com `192.168.0.`).

### 4. Conectar os jogadores

- **Player 1 (mesma maquina do servidor)**: abre `http://localhost:3001`
- **Player 2 (outra maquina, mesma rede)**: abre `http://<ip-do-servidor>:3001`

Em cada navegador:

1. Digite seu nome.
2. Combinem o **mesmo codigo de sala** (ex.: `partida-1`).
3. Clique em **Entrar na Sala**.

O **primeiro a entrar joga com as Brancas**, o segundo com as Pretas. A
partida comeca automaticamente quando os dois estao conectados.

---

## Troubleshooting

### `ERR_CONNECTION_TIMED_OUT` no Player 2

Quase sempre e um destes tres problemas:

#### 1. Redes diferentes ou rede com isolamento de clientes

Wi-Fi corporativa, de escola e a maioria das redes "guest" tem **client
isolation** ativado: dois dispositivos conectados na mesma rede nao se
enxergam, mesmo que tenham IP no mesmo prefixo. Isso e bem comum no
ambiente CESAR.

**Como diagnosticar** (no Windows, PowerShell):

```powershell
ping <ip-do-servidor>
Test-NetConnection <ip-do-servidor> -Port 3001
```

Se o `ping` ja falhar com timeout, e isolamento da rede.

**Solucao mais rapida: hotspot do celular.**

1. Liga o "Compartilhar internet" no celular.
2. Conecta o **Mac e o Windows** no mesmo hotspot.
3. No Mac, redescobre o IP (`ipconfig getifaddr en0`) - vai mudar para algo
   tipo `172.20.10.x`.
4. Abre o jogo nos dois navegadores usando o IP novo.

Hotspots de celular nao isolam clientes, entao funciona direto.

#### 2. Firewall do macOS bloqueando

Verifique:

```bash
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate
```

Se estiver ligado, libere o Node:

```bash
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add "$(which node)"
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --unblockapp "$(which node)"
```

Ou desligue temporariamente em *Ajustes do Sistema -> Rede -> Firewall*.

Detalhe: o macOS exibe um popup pedindo permissao na primeira vez que o
Node escuta porta. Se voce clicou em "Negar" sem querer, o sistema bloqueia
silenciosamente daí em diante - precisa liberar manualmente.

#### 3. Servidor nao escutando em todas as interfaces

No Mac, com o `npm start` rodando, abra outro terminal:

```bash
lsof -nP -iTCP:3001 -sTCP:LISTEN
```

Tem que aparecer `node ... TCP *:3001 (LISTEN)`. Se aparecer
`127.0.0.1:3001`, esta so no localhost (nao e o caso do nosso codigo, mas
vale conferir).

### `EADDRINUSE` ao subir o servidor

Outra coisa ja esta usando a porta 3001. Mate o processo:

```bash
lsof -nP -iTCP:3001 -sTCP:LISTEN
kill <PID>
```

Ou rode em outra porta:

```bash
PORT=3002 npm start
```

(O frontend usa `ws://${location.host}`, entao funciona em qualquer porta.)

---

## Protocolo (WebSocket)

Cliente -> Servidor:

| `tipo`         | Campos              | Quando                              |
|----------------|---------------------|-------------------------------------|
| `entrar`       | `sala`, `nome`      | Logo apos abrir a tela do jogo      |
| `clique`       | `linha`, `coluna`   | Cada clique em uma casa do tabuleiro |
| `novaPartida`  | -                   | Botao "Nova Partida"                |

Servidor -> Cliente:

| `tipo`         | Campos                    | Significado                                   |
|----------------|---------------------------|-----------------------------------------------|
| `atribuicao`   | `cor`, `sala`             | Avisa qual cor o cliente vai jogar            |
| `aguardando`   | `mensagem`                | Sala incompleta / adversario saiu             |
| `estado`       | `cor`, `jogo`             | Estado completo da partida para aquela cor    |
| `erro`         | `mensagem`                | Erro fatal (sala cheia, dados invalidos etc.) |

O `jogo` enviado em `estado` e individualizado: o `selecao`/`movimentos`
contem apenas o que e da cor que recebeu a mensagem - o adversario nao ve
qual peca seu oponente esta segurando.

---

## REST (alimenta o lobby)

| Metodo | Rota             | O que faz                                                    |
|--------|------------------|--------------------------------------------------------------|
| GET    | `/api/ranking`   | Top 10 jogadores por vitorias (depois empates/derrotas/nome) |
| GET    | `/api/partidas`  | Ultimas 10 partidas finalizadas com vencedor e total de jogadas |

Os dois endpoints leem direto do SQLite (`backend/xadrez.db`).

## Banco (SQLite)

Tabelas criadas automaticamente em `backend/xadrez.db` na primeira execucao:

```sql
CREATE TABLE jogador (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  nome      TEXT    NOT NULL UNIQUE,
  vitorias  INTEGER NOT NULL DEFAULT 0,
  empates   INTEGER NOT NULL DEFAULT 0,
  derrotas  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE partida (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  sala              TEXT    NOT NULL,
  jogador_branca_id INTEGER NOT NULL REFERENCES jogador(id),
  jogador_preta_id  INTEGER NOT NULL REFERENCES jogador(id),
  vencedor_id       INTEGER          REFERENCES jogador(id),
  resultado         TEXT    NOT NULL CHECK (resultado IN ('xequemate','empate')),
  total_jogadas     INTEGER NOT NULL,
  iniciada_em       TEXT    NOT NULL,
  terminada_em      TEXT    NOT NULL
);
```

A linha de `partida` so e criada quando uma partida termina por
**xequemate** ou **empate**. Partidas abandonadas (alguem fechou o navegador)
nao sao persistidas.

---

## O que mudou em relacao a AV1

| Aspecto            | AV1                              | AV2                                          |
|--------------------|----------------------------------|----------------------------------------------|
| Renderizacao       | `document.createElement` etc.    | React (JSX + estado, sem DOM imperativo)     |
| Logica do xadrez   | No navegador                     | No backend Node                              |
| Validacao          | Cliente confiavel                | Servidor decide o que e legal                |
| Troca de turno     | Cliente alterna localmente       | Servidor controla                            |
| Pontuacao          | Estado do navegador              | Mantida pelo servidor                        |
| Multiplayer        | Mesma maquina (alternancia)      | Maquinas diferentes via WebSocket            |
| Persistencia       | Nao tinha                        | SQLite (`node:sqlite`); ranking + historico  |
