const { useState } = React;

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

        <section id="regras-section">
          <h2>Como funciona</h2>
          <ul id="lista-regras">
            <li>O primeiro a entrar em uma sala joga com as Brancas.</li>
            <li>O segundo joga com as Pretas e a partida comeca automaticamente.</li>
            <li>Cada jogador deve abrir essa pagina em uma maquina diferente.</li>
            <li>Toda a logica do xadrez (regras, pontuacao, vez) roda no backend.</li>
            <li>O frontend so renderiza o que o servidor manda via WebSocket.</li>
          </ul>
        </section>
      </main>

      <footer>
        <p>Xadrez Multiplayer &copy; 2026 - Projeto Front-End CESAR School</p>
      </footer>
    </div>
  );
}

ReactDOM.render(<Lobby />, document.getElementById('root'));
