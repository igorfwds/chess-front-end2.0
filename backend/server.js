const express = require('express');
const path = require('path');
const http = require('http');
const { WebSocketServer } = require('ws');
const { Jogo } = require('./jogo');

const app = express();
// O proprio backend serve o frontend para que ambos jogadores acessem
// pelo mesmo host:porta (mesma origem para HTTP e WebSocket).
app.use(express.static(path.join(__dirname, '..', 'frontend')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// salaId -> { jogo, conexoes: [{ ws, cor, nome }] }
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
      transmitirEstado(sala);
      return;
    }

    if (msg.tipo === 'novaPartida') {
      if (!sala.jogo) return;
      sala.jogo.novaPartida();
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
    s = { jogo: null, conexoes: [] };
    salas.set(sala, s);
  }
  if (s.conexoes.length >= 2) {
    enviar(ws, { tipo: 'erro', mensagem: 'Sala cheia.' });
    return;
  }

  const cor = s.conexoes.length === 0 ? 'branca' : 'preta';
  s.conexoes.push({ ws, cor, nome });
  atribuir(sala, cor);
  enviar(ws, { tipo: 'atribuicao', cor, sala });

  if (s.conexoes.length === 2) {
    s.jogo = new Jogo(s.conexoes[0].nome, s.conexoes[1].nome);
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
