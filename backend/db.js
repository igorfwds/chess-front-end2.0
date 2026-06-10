const { DatabaseSync } = require('node:sqlite');
const path = require('path');

// SQLite com modulo nativo do Node 22+. O arquivo do banco e criado
// automaticamente na primeira execucao em backend/xadrez.db.
const db = new DatabaseSync(path.join(__dirname, 'xadrez.db'));

// Esquema:
// - jogador: cadastro acumulado de jogadores (vitorias/empates/derrotas).
// - partida: log de cada partida finalizada (xequemate ou empate),
//   referenciando os jogadores das brancas, das pretas e o vencedor.
db.exec(`
  CREATE TABLE IF NOT EXISTS jogador (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nome      TEXT    NOT NULL UNIQUE,
    vitorias  INTEGER NOT NULL DEFAULT 0,
    empates   INTEGER NOT NULL DEFAULT 0,
    derrotas  INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS partida (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    sala                TEXT    NOT NULL,
    jogador_branca_id   INTEGER NOT NULL REFERENCES jogador(id),
    jogador_preta_id    INTEGER NOT NULL REFERENCES jogador(id),
    vencedor_id         INTEGER          REFERENCES jogador(id),
    resultado           TEXT    NOT NULL CHECK (resultado IN ('xequemate', 'empate')),
    total_jogadas       INTEGER NOT NULL,
    iniciada_em         TEXT    NOT NULL,
    terminada_em        TEXT    NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_partida_terminada
    ON partida (terminada_em DESC);
`);

// Garante que o jogador exista na tabela e devolve a linha.
function pegarOuCriarJogador(nome) {
  const existente = db.prepare('SELECT * FROM jogador WHERE nome = ?').get(nome);
  if (existente) return existente;
  const info = db.prepare('INSERT INTO jogador (nome) VALUES (?)').run(nome);
  return db.prepare('SELECT * FROM jogador WHERE id = ?').get(Number(info.lastInsertRowid));
}

// Persiste uma partida finalizada e atualiza estatisticas dos jogadores.
// `nomeVencedor` e null em caso de empate. Toda a operacao e atomica
// (transaction) para nao deixar estatistica fora de sincronia com a partida.
function registrarPartida(dados) {
  const {
    sala, nomeBranca, nomePreta, nomeVencedor,
    resultado, totalJogadas, iniciadaEm, terminadaEm
  } = dados;

  const transacao = db.prepare('BEGIN');
  const commit    = db.prepare('COMMIT');
  const rollback  = db.prepare('ROLLBACK');

  transacao.run();
  try {
    const branca   = pegarOuCriarJogador(nomeBranca);
    const preta    = pegarOuCriarJogador(nomePreta);
    const vencedor = nomeVencedor ? pegarOuCriarJogador(nomeVencedor) : null;

    if (resultado === 'empate') {
      db.prepare('UPDATE jogador SET empates = empates + 1 WHERE id IN (?, ?)')
        .run(branca.id, preta.id);
    } else if (vencedor) {
      const perdedorId = vencedor.id === branca.id ? preta.id : branca.id;
      db.prepare('UPDATE jogador SET vitorias = vitorias + 1 WHERE id = ?').run(vencedor.id);
      db.prepare('UPDATE jogador SET derrotas = derrotas + 1 WHERE id = ?').run(perdedorId);
    }

    db.prepare(`
      INSERT INTO partida
        (sala, jogador_branca_id, jogador_preta_id, vencedor_id,
         resultado, total_jogadas, iniciada_em, terminada_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sala, branca.id, preta.id, vencedor ? vencedor.id : null,
      resultado, totalJogadas, iniciadaEm, terminadaEm
    );

    commit.run();
  } catch (err) {
    rollback.run();
    throw err;
  }
}

function listarRanking(limite = 10) {
  return db.prepare(`
    SELECT
      nome,
      vitorias,
      empates,
      derrotas,
      (vitorias + empates + derrotas) AS total_partidas
    FROM jogador
    WHERE (vitorias + empates + derrotas) > 0
    ORDER BY vitorias DESC, empates DESC, derrotas ASC, nome ASC
    LIMIT ?
  `).all(limite);
}

function listarPartidas(limite = 10) {
  return db.prepare(`
    SELECT
      p.id,
      p.sala,
      jb.nome   AS nome_branca,
      jp.nome   AS nome_preta,
      jv.nome   AS nome_vencedor,
      p.resultado,
      p.total_jogadas,
      p.iniciada_em,
      p.terminada_em
    FROM partida p
    JOIN jogador jb        ON jb.id = p.jogador_branca_id
    JOIN jogador jp        ON jp.id = p.jogador_preta_id
    LEFT JOIN jogador jv   ON jv.id = p.vencedor_id
    ORDER BY p.id DESC
    LIMIT ?
  `).all(limite);
}

module.exports = {
  pegarOuCriarJogador,
  registrarPartida,
  listarRanking,
  listarPartidas
};
