const { useState, useEffect } = React;

function Lobby() {
  const [nome, setNome] = useState('');
  const [sala, setSala] = useState('');
  const [erro, setErro] = useState('');

  function entrar(e) {
    e.preventDefault();
    const n = nome.trim();
    const s = sala.trim();
    if (!n || !s) {
      setErro('Preencha o seu nome e o codigo da sala.');
      return;
    }
    const params = new URLSearchParams({ nome: n, sala: s });
    window.location.href = 'jogo.html?' + params.toString();
  }

  return (
    <div id="container">
      <header>
        <div id="logo"><span id="logo-peca">♚</span></div>
        <h1>XADREZ</h1>
        <p id="subtitle">Multiplayer Online</p>
      </header>

      <main>
        <section id="config-section">
          <h2>Entrar em Sala</h2>
          <form id="form-jogadores" onSubmit={entrar}>
            <div className="campo-jogador">
              <label htmlFor="nome">♟ Seu nome</label>
              <input
                id="nome"
                type="text"
                maxLength="20"
                placeholder="Como voce sera chamado"
                value={nome}
                onChange={e => setNome(e.target.value)}
              />
            </div>
            <div className="campo-jogador">
              <label htmlFor="sala">♜ Codigo da sala</label>
              <input
                id="sala"
                type="text"
                maxLength="20"
                placeholder="Combine com seu adversario (ex.: sala-1)"
                value={sala}
                onChange={e => setSala(e.target.value)}
              />
            </div>
            <p id="erro-msg">{erro}</p>
            <button id="btn-iniciar" type="submit">Entrar na Sala</button>
          </form>
        </section>

        <Ranking />
        <UltimasPartidas />

        <section id="regras-section">
          <h2>Como funciona</h2>
          <ul id="lista-regras">
            <li>O primeiro a entrar em uma sala joga com as Brancas.</li>
            <li>O segundo joga com as Pretas e a partida comeca automaticamente.</li>
            <li>Cada jogador deve abrir essa pagina em uma maquina diferente.</li>
            <li>Toda a logica do xadrez (regras, pontuacao, vez) roda no backend.</li>
            <li>O frontend so renderiza o que o servidor manda via WebSocket.</li>
            <li>As partidas e estatisticas dos jogadores ficam salvas em SQLite.</li>
          </ul>
        </section>
      </main>

      <footer>
        <p>Xadrez Multiplayer &copy; 2026 - Projeto Front-End CESAR School</p>
      </footer>
    </div>
  );
}

// Ranking acumulado dos jogadores (vitorias / empates / derrotas).
// Le da rota REST /api/ranking que consulta direto o SQLite.
function Ranking() {
  const [linhas, setLinhas] = useState([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  function recarregar() {
    setCarregando(true);
    setErro('');
    fetch('/api/ranking')
      .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
      .then(dados => { setLinhas(dados); setCarregando(false); })
      .catch(e => { setErro(String(e)); setCarregando(false); });
  }

  useEffect(() => { recarregar(); }, []);

  return (
    <section id="ranking-section">
      <div className="cabecalho-secao">
        <h2>Ranking</h2>
        <button type="button" className="btn-recarregar" onClick={recarregar}>Atualizar</button>
      </div>
      {erro && <p className="erro-fetch">Erro: {erro}</p>}
      {!erro && carregando && <p className="vazio-msg">Carregando...</p>}
      {!erro && !carregando && linhas.length === 0 && (
        <p className="vazio-msg">Nenhuma partida concluida ainda.</p>
      )}
      {!erro && !carregando && linhas.length > 0 && (
        <table className="tabela-ranking">
          <thead>
            <tr>
              <th>#</th>
              <th>Jogador</th>
              <th>V</th>
              <th>E</th>
              <th>D</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((j, i) => (
              <tr key={j.nome}>
                <td>{i + 1}</td>
                <td>{j.nome}</td>
                <td>{j.vitorias}</td>
                <td>{j.empates}</td>
                <td>{j.derrotas}</td>
                <td>{j.total_partidas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// Lista das ultimas partidas finalizadas (xequemate ou empate).
// Le da rota REST /api/partidas.
function UltimasPartidas() {
  const [partidas, setPartidas] = useState([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  function recarregar() {
    setCarregando(true);
    setErro('');
    fetch('/api/partidas')
      .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
      .then(dados => { setPartidas(dados); setCarregando(false); })
      .catch(e => { setErro(String(e)); setCarregando(false); });
  }

  useEffect(() => { recarregar(); }, []);

  return (
    <section id="partidas-section">
      <div className="cabecalho-secao">
        <h2>Ultimas Partidas</h2>
        <button type="button" className="btn-recarregar" onClick={recarregar}>Atualizar</button>
      </div>
      {erro && <p className="erro-fetch">Erro: {erro}</p>}
      {!erro && carregando && <p className="vazio-msg">Carregando...</p>}
      {!erro && !carregando && partidas.length === 0 && (
        <p className="vazio-msg">Nenhuma partida concluida ainda.</p>
      )}
      {!erro && !carregando && partidas.length > 0 && (
        <ol className="lista-partidas">
          {partidas.map(p => (
            <li key={p.id}>
              <span className="partida-jogadores">
                {p.nome_branca} <em>(brancas)</em> vs {p.nome_preta} <em>(pretas)</em>
              </span>
              <span className={'partida-resultado res-' + p.resultado}>
                {p.resultado === 'empate'
                  ? 'Empate'
                  : `Vencedor: ${p.nome_vencedor}`}
              </span>
              <span className="partida-meta">
                {p.total_jogadas} jogadas &middot; sala "{p.sala}"
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

ReactDOM.render(<Lobby />, document.getElementById('root'));
