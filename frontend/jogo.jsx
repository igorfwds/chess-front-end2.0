const { useState, useEffect, useRef } = React;

const SIMBOLOS = {
  branca: { rei: '♔', rainha: '♕', torre: '♖', bispo: '♗', cavalo: '♘', peao: '♙' },
  preta:  { rei: '♚', rainha: '♛', torre: '♜', bispo: '♝', cavalo: '♞', peao: '♟' }
};

const NOME_COR = { branca: 'Brancas', preta: 'Pretas' };

function pegarParam(nome) {
  return new URLSearchParams(window.location.search).get(nome) || '';
}

// Hook que mantem a conexao WebSocket com o backend e expoe estado + acoes.
function useConexaoJogo(nome, sala) {
  const [minhaCor, setMinhaCor] = useState(null);
  const [estadoJogo, setEstadoJogo] = useState(null);
  const [aguardando, setAguardando] = useState({ ativo: true, mensagem: 'Conectando ao servidor...' });
  const [erroFatal, setErroFatal] = useState('');
  const wsRef = useRef(null);

  useEffect(() => {
    if (!nome || !sala) {
      setErroFatal('Faltou nome ou sala. Volte ao menu.');
      return;
    }
    const ws = new WebSocket(`ws://${window.location.host}`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ tipo: 'entrar', sala, nome }));
    };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }

      if (msg.tipo === 'atribuicao') {
        setMinhaCor(msg.cor);
      } else if (msg.tipo === 'estado') {
        setEstadoJogo(msg.jogo);
        setAguardando({ ativo: false, mensagem: '' });
      } else if (msg.tipo === 'aguardando') {
        setAguardando({ ativo: true, mensagem: msg.mensagem });
        setEstadoJogo(null);
      } else if (msg.tipo === 'erro') {
        setErroFatal(msg.mensagem);
      }
    };

    ws.onclose = () => {
      setAguardando({ ativo: true, mensagem: 'Conexao perdida com o servidor.' });
    };

    return () => ws.close();
  }, [nome, sala]);

  function enviar(obj) {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  return {
    minhaCor,
    estadoJogo,
    aguardando,
    erroFatal,
    clicarCasa: (linha, coluna) => enviar({ tipo: 'clique', linha, coluna }),
    novaPartida: () => enviar({ tipo: 'novaPartida' })
  };
}

function App() {
  const nome = pegarParam('nome');
  const sala = pegarParam('sala');
  const { minhaCor, estadoJogo, aguardando, erroFatal, clicarCasa, novaPartida } = useConexaoJogo(nome, sala);

  function voltarMenu() { window.location.href = 'index.html'; }

  if (erroFatal) return <ErroFatal mensagem={erroFatal} onVoltar={voltarMenu} />;
  if (aguardando.ativo || !estadoJogo) {
    return <TelaAguardando mensagem={aguardando.mensagem} sala={sala} cor={minhaCor} onVoltar={voltarMenu} />;
  }

  return (
    <Jogo
      estado={estadoJogo}
      minhaCor={minhaCor}
      sala={sala}
      onClicarCasa={clicarCasa}
      onNovaPartida={novaPartida}
      onVoltar={voltarMenu}
    />
  );
}

function ErroFatal({ mensagem, onVoltar }) {
  return (
    <div id="container">
      <div id="header-jogo"><h1>Xadrez</h1></div>
      <div className="caixa-aviso">
        <h2>Ops!</h2>
        <p>{mensagem}</p>
        <button onClick={onVoltar}>Voltar ao Menu</button>
      </div>
    </div>
  );
}

function TelaAguardando({ mensagem, sala, cor, onVoltar }) {
  return (
    <div id="container">
      <div id="header-jogo"><h1>Xadrez</h1></div>
      <div className="caixa-aviso">
        <h2>{mensagem || 'Aguardando...'}</h2>
        {sala && <p>Sala: <strong>{sala}</strong></p>}
        {cor && <p>Voce joga com as <strong>{NOME_COR[cor]}</strong></p>}
        <p className="dica">Compartilhe o codigo da sala com seu adversario para que ele entre.</p>
        <button onClick={onVoltar}>Voltar ao Menu</button>
      </div>
    </div>
  );
}

function Jogo({ estado, minhaCor, sala, onClicarCasa, onNovaPartida, onVoltar }) {
  const ehMinhaVez = estado.corAtual === minhaCor;
  const fimDeJogo = estado.estado === 'xequemate' || estado.estado === 'empate';

  return (
    <div id="container">
      <div id="header-jogo">
        <h1>XADREZ</h1>
        <p className="info-sala">Sala: <strong>{sala}</strong> &middot; voce e {NOME_COR[minhaCor]}</p>
      </div>

      <div id="layout-principal">
        <aside id="painel-esquerdo">
          {estado.jogadores.map((j, idx) => (
            <PainelJogador key={j.cor} jogador={j} ativo={estado.turnoAtual === idx} ehVoce={j.cor === minhaCor} />
          ))}
          <div id="turno-display">
            <p>Turno</p>
            <span id="turno-nome">{ehMinhaVez ? 'Sua vez' : 'Adversario'}</span>
          </div>
          <div id="botoes-acao">
            <button onClick={onNovaPartida}>Nova Partida</button>
            <button onClick={onVoltar}>Voltar ao Menu</button>
          </div>
        </aside>

        <main id="area-tabuleiro">
          <p id="status-msg">{estado.status}</p>
          <Tabuleiro estado={estado} minhaCor={minhaCor} ehMinhaVez={ehMinhaVez} onClicarCasa={onClicarCasa} />
          <p id="dica-vez">{ehMinhaVez ? 'E a sua vez de jogar.' : 'Aguardando jogada do adversario...'}</p>
        </main>

        <aside id="painel-direito">
          <Capturas jogadores={estado.jogadores} />
          <Historico historico={estado.historico} />
        </aside>
      </div>

      {fimDeJogo && (
        <Modal estado={estado} onNovaPartida={onNovaPartida} onVoltar={onVoltar} />
      )}
    </div>
  );
}

function PainelJogador({ jogador, ativo, ehVoce }) {
  const classes = 'info-jogador' + (ativo ? ' jogador-ativo' : '');
  return (
    <div className={classes}>
      <h3>{jogador.nome}{ehVoce ? ' (voce)' : ''}</h3>
      <p className="cor-jogador">{NOME_COR[jogador.cor]}</p>
      <p className="pontuacao">Vitorias: {jogador.pontuacao}</p>
    </div>
  );
}

function Tabuleiro({ estado, minhaCor, ehMinhaVez, onClicarCasa }) {
  // Pretas veem o tabuleiro invertido (suas pecas embaixo).
  const flip = minhaCor === 'preta';
  const linhas = flip ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
  const colunas = flip ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];

  const sel = estado.selecao;
  const movs = estado.movimentos || [];

  // Anima a peca do ultimo movimento. Usa o tamanho do historico no key
  // da peca de destino para forcar remontagem do span -> @keyframes dispara.
  const moveCount = estado.historico.length;
  const ultimoDestino = moveCount > 0 ? estado.historico[moveCount - 1].destino : null;

  return (
    <div id="tabuleiro">
      {linhas.flatMap(l => colunas.map(c => {
        const peca = estado.tabuleiro[l][c];
        const claraPos = (l + c) % 2 === 0;
        const selecionada = sel && sel.linha === l && sel.coluna === c;
        const ehMov = movs.some(m => m.linha === l && m.coluna === c);
        const classes = ['casa', claraPos ? 'casa-clara' : 'casa-escura'];
        if (selecionada) classes.push('casa-selecionada');
        if (ehMov) classes.push(peca ? 'casa-captura' : 'casa-movimento');
        if (!ehMinhaVez) classes.push('casa-bloqueada');

        const ehUltimoMov = ultimoDestino && ultimoDestino.linha === l && ultimoDestino.coluna === c;

        return (
          <div
            key={`${l}-${c}`}
            className={classes.join(' ')}
            onClick={() => onClicarCasa(l, c)}
          >
            {peca && (
              <span
                key={ehUltimoMov ? `mov-${moveCount}` : 'static'}
                className={`peca peca-${peca.cor}${ehUltimoMov ? ' peca-movida' : ''}`}
              >
                {SIMBOLOS[peca.cor][peca.tipo]}
              </span>
            )}
          </div>
        );
      }))}
    </div>
  );
}

function Capturas({ jogadores }) {
  const comCapturas = jogadores.filter(j => j.capturadas.length > 0);
  return (
    <section id="secao-capturas">
      <h3>Pecas Capturadas</h3>
      <table id="tabela-capturas">
        <thead>
          <tr><th>Jogador</th><th>Pecas</th></tr>
        </thead>
        <tbody>
          {comCapturas.length === 0 ? (
            <tr><td colSpan="2" className="vazio-msg">Nenhuma captura ainda.</td></tr>
          ) : comCapturas.map(j => (
            <tr key={j.cor}>
              <td>{j.nome}</td>
              <td className="capturas-pecas">
                {j.capturadas.map((p, i) => (
                  <span key={i}>{SIMBOLOS[p.cor][p.tipo]} </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Historico({ historico }) {
  const wrapperRef = useRef(null);
  useEffect(() => {
    if (wrapperRef.current) {
      wrapperRef.current.scrollTop = wrapperRef.current.scrollHeight;
    }
  }, [historico.length]);

  return (
    <section id="secao-historico">
      <h3>Historico de Jogadas</h3>
      <div id="historico-wrapper" ref={wrapperRef}>
        {historico.length === 0 ? (
          <p className="vazio-msg">Nenhuma jogada ainda.</p>
        ) : (
          <ol id="lista-historico">
            {historico.map((j, i) => (
              <li key={i}>{j.nome}: {j.texto}</li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Modal({ estado, onNovaPartida, onVoltar }) {
  const titulo = estado.estado === 'xequemate' ? 'Xeque-mate!' : 'Empate!';
  const msg = estado.estado === 'xequemate'
    ? `${estado.vencedor} venceu a partida!`
    : 'Afogamento - nenhum movimento possivel.';
  return (
    <div id="modal-overlay">
      <div id="modal">
        <h2 id="modal-titulo">{titulo}</h2>
        <p id="modal-msg">{msg}</p>
        <div id="modal-botoes">
          <button onClick={onNovaPartida}>Nova Partida</button>
          <button onClick={onVoltar}>Voltar ao Menu</button>
        </div>
      </div>
    </div>
  );
}

ReactDOM.render(<App />, document.getElementById('root'));
