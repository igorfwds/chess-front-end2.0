const express = require('express');
const path = require('path');
const http = require('http');
const { WebSocketServer } = require('ws');
const { Jogo } = require('./jogo');
const db = require('./db');

const app = express();
app.use(express.json());

// REST: ranking acumulado e ultimas partidas (consumidos pelo lobby).
app.get('/api/ranking', (req, res) => {
  res.json(db.listarRanking(10));
});

app.get('/api/partidas', (req, res) => {
  res.json(db.listarPartidas(10));
});

// O proprio backend serve o frontend para que ambos jogadores acessem
// pelo mesmo host:porta (mesma origem para HTTP e WebSocket).
app.use(express.static(path.join(__dirname, '..', 'frontend')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// salaId -> { jogo, conexoes: [{ ws, cor, nome }], iniciadaEm, partidaPersistida }
const salas = new Map();

wss.on('connection', (ws) => {
  let salaId = null;
  let cor = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.tipo === 'entrar') {
      tratarEntrar(ws, msg, (sId, c) => { salaId = sId; cor = c; });
      return;
    }

    if (!salaId || !cor) return;
    const sala = salas.get(salaId);
    if (!sala) return;

    if (msg.tipo === 'clique') {
      if (!sala.jogo) return;
      const l = Number(msg.linha), c = Number(msg.coluna);
      if (!Number.isInteger(l) || !Number.isInteger(c)) return;
      sala.jogo.clicar(cor, l, c);
      persistirSeFinalizou(sala);
      transmitirEstado(sala);
      return;
    }

    if (msg.tipo === 'novaPartida') {
      if (!sala.jogo) return;
      sala.jogo.novaPartida();
      sala.iniciadaEm = new Date().toISOString();
      sala.partidaPersistida = false;
      transmitirEstado(sala);
      return;
    }
  });

  ws.on('close', () => {
    if (!salaId) return;
    const sala = salas.get(salaId);
    if (!sala) return;
    sala.conexoes = sala.conexoes.filter(c => c.ws !== ws);
    if (sala.conexoes.length === 0) {
      salas.delete(salaId);
      return;
    }
    sala.jogo = null;
    sala.partidaPersistida = false;
    for (const c of sala.conexoes) {
      enviar(c.ws, {
        tipo: 'aguardando',
        mensagem: 'Adversario saiu. Aguardando outro jogador entrar...',
        sala: salaId,
        cor: c.cor
      });
    }
  });
});

function tratarEntrar(ws, msg, atribuir) {
  const sala = String(msg.sala || '').trim();
  const nome = String(msg.nome || '').trim();
  if (!sala || !nome) {
    enviar(ws, { tipo: 'erro', mensagem: 'Nome e codigo da sala sao obrigatorios.' });
    return;
  }

  let s = salas.get(sala);
  if (!s) {
    s = { jogo: null, conexoes: [], iniciadaEm: null, partidaPersistida: false };
    salas.set(sala, s);
  }
  if (s.conexoes.length >= 2) {
    enviar(ws, { tipo: 'erro', mensagem: 'Sala cheia.' });
    return;
  }

  // Garante que o jogador existe no banco ja na entrada (apos isso ele pode
  // aparecer no ranking mesmo antes de fechar uma partida).
  try { db.pegarOuCriarJogador(nome); } catch (_) { /* nome com colisao improvavel */ }

  const cor = s.conexoes.length === 0 ? 'branca' : 'preta';
  s.conexoes.push({ ws, cor, nome });
  atribuir(sala, cor);
  enviar(ws, { tipo: 'atribuicao', cor, sala });

  if (s.conexoes.length === 2) {
    s.jogo = new Jogo(s.conexoes[0].nome, s.conexoes[1].nome);
    s.iniciadaEm = new Date().toISOString();
    s.partidaPersistida = false;
    transmitirEstado(s);
  } else {
    enviar(ws, {
      tipo: 'aguardando',
      mensagem: 'Aguardando segundo jogador...',
      sala,
      cor
    });
  }
}

function persistirSeFinalizou(sala) {
  const jogo = sala.jogo;
  if (!jogo) return;
  if (sala.partidaPersistida) return;
  if (jogo.estado !== 'xequemate' && jogo.estado !== 'empate') return;

  // Identifica os nomes a partir das conexoes (que conhecem a cor de cada um).
  const branca = sala.conexoes.find(c => c.cor === 'branca');
  const preta  = sala.conexoes.find(c => c.cor === 'preta');
  if (!branca || !preta) return; // nao da pra registrar sem os dois nomes

  try {
    db.registrarPartida({
      sala: salaIdDe(sala),
      nomeBranca: branca.nome,
      nomePreta: preta.nome,
      nomeVencedor: jogo.estado === 'empate' ? null : jogo.vencedor,
      resultado: jogo.estado,
      totalJogadas: jogo.historico.length,
      iniciadaEm: sala.iniciadaEm || new Date().toISOString(),
      terminadaEm: new Date().toISOString()
    });
    sala.partidaPersistida = true;
  } catch (err) {
    console.error('Falha ao registrar partida:', err);
  }
}

function salaIdDe(sala) {
  for (const [id, s] of salas) {
    if (s === sala) return id;
  }
  return '?';
}

function transmitirEstado(sala) {
  if (!sala.jogo) return;
  for (const c of sala.conexoes) {
    enviar(c.ws, {
      tipo: 'estado',
      cor: c.cor,
      jogo: sala.jogo.serializarPara(c.cor)
    });
  }
}

function enviar(ws, obj) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
}

const PORTA = process.env.PORT || 3001;
server.listen(PORTA, () => {
  console.log(`Servidor de xadrez ouvindo em http://localhost:${PORTA}`);
});
