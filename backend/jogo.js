// Motor do xadrez (totalmente desacoplado de qualquer interface).
// Portado do jogo.js da AV1, sem renderizacao nem dependencia de DOM.

class Peca {
  constructor(tipo, cor) {
    this.tipo = tipo;
    this.cor = cor;
    this.jaMoveu = false;
  }

  get simbolo() {
    const simbolos = {
      branca: { rei: '♔', rainha: '♕', torre: '♖', bispo: '♗', cavalo: '♘', peao: '♙' },
      preta:  { rei: '♚', rainha: '♛', torre: '♜', bispo: '♝', cavalo: '♞', peao: '♟' }
    };
    return simbolos[this.cor][this.tipo];
  }

  clonar() {
    const nova = new Peca(this.tipo, this.cor);
    nova.jaMoveu = this.jaMoveu;
    return nova;
  }

  movimentosValidos(linha, coluna, tabuleiro) {
    switch (this.tipo) {
      case 'peao':   return this._movimentosPeao(linha, coluna, tabuleiro);
      case 'torre':  return this._linhas(linha, coluna, tabuleiro, [[0,1],[0,-1],[1,0],[-1,0]]);
      case 'bispo':  return this._linhas(linha, coluna, tabuleiro, [[1,1],[1,-1],[-1,1],[-1,-1]]);
      case 'rainha': return this._linhas(linha, coluna, tabuleiro, [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]);
      case 'rei':    return this._rei(linha, coluna, tabuleiro);
      case 'cavalo': return this._cavalo(linha, coluna, tabuleiro);
      default:       return [];
    }
  }

  _movimentosPeao(linha, coluna, tabuleiro) {
    const movs = [];
    const direcao = this.cor === 'branca' ? -1 : 1;
    const novaLinha = linha + direcao;

    if (novaLinha >= 0 && novaLinha < 8) {
      if (!tabuleiro.getPeca(novaLinha, coluna)) {
        movs.push({ linha: novaLinha, coluna });
        const linhaInicial = this.cor === 'branca' ? 6 : 1;
        const duasLinhas = linha + direcao * 2;
        if (linha === linhaInicial && !tabuleiro.getPeca(duasLinhas, coluna)) {
          movs.push({ linha: duasLinhas, coluna });
        }
      }
      for (const dc of [-1, 1]) {
        const nc = coluna + dc;
        if (nc >= 0 && nc < 8) {
          const alvo = tabuleiro.getPeca(novaLinha, nc);
          if (alvo && alvo.cor !== this.cor) movs.push({ linha: novaLinha, coluna: nc });
        }
      }
    }
    return movs;
  }

  _linhas(linha, coluna, tabuleiro, direcoes) {
    const movs = [];
    for (const [dl, dc] of direcoes) {
      let l = linha + dl, c = coluna + dc;
      while (l >= 0 && l < 8 && c >= 0 && c < 8) {
        const peca = tabuleiro.getPeca(l, c);
        if (!peca) {
          movs.push({ linha: l, coluna: c });
        } else {
          if (peca.cor !== this.cor) movs.push({ linha: l, coluna: c });
          break;
        }
        l += dl; c += dc;
      }
    }
    return movs;
  }

  _rei(linha, coluna, tabuleiro) {
    const movs = [];
    const deltas = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
    for (const [dl, dc] of deltas) {
      const l = linha + dl, c = coluna + dc;
      if (l < 0 || l > 7 || c < 0 || c > 7) continue;
      const peca = tabuleiro.getPeca(l, c);
      if (!peca || peca.cor !== this.cor) movs.push({ linha: l, coluna: c });
    }
    return movs;
  }

  _cavalo(linha, coluna, tabuleiro) {
    const movs = [];
    const saltos = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dl, dc] of saltos) {
      const l = linha + dl, c = coluna + dc;
      if (l < 0 || l > 7 || c < 0 || c > 7) continue;
      const peca = tabuleiro.getPeca(l, c);
      if (!peca || peca.cor !== this.cor) movs.push({ linha: l, coluna: c });
    }
    return movs;
  }
}

class Tabuleiro {
  constructor() {
    this.casas = [];
    this.inicializar();
  }

  inicializar() {
    this.casas = Array.from({ length: 8 }, () => Array(8).fill(null));
    const ordem = ['torre','cavalo','bispo','rainha','rei','bispo','cavalo','torre'];
    for (let c = 0; c < 8; c++) {
      this.casas[0][c] = new Peca(ordem[c], 'preta');
      this.casas[1][c] = new Peca('peao', 'preta');
      this.casas[6][c] = new Peca('peao', 'branca');
      this.casas[7][c] = new Peca(ordem[c], 'branca');
    }
  }

  getPeca(l, c) {
    if (l < 0 || l > 7 || c < 0 || c > 7) return null;
    return this.casas[l][c];
  }

  moverPeca(ol, oc, dl, dc) {
    const peca = this.casas[ol][oc];
    const capturada = this.casas[dl][dc];
    this.casas[dl][dc] = peca;
    this.casas[ol][oc] = null;
    if (peca) peca.jaMoveu = true;
    return capturada;
  }

  clonar() {
    const novo = new Tabuleiro();
    novo.casas = this.casas.map(linha => linha.map(p => p ? p.clonar() : null));
    return novo;
  }

  encontrarRei(cor) {
    for (let l = 0; l < 8; l++) {
      for (let c = 0; c < 8; c++) {
        const p = this.casas[l][c];
        if (p && p.tipo === 'rei' && p.cor === cor) return { linha: l, coluna: c };
      }
    }
    return null;
  }

  estaEmXeque(cor) {
    const rei = this.encontrarRei(cor);
    if (!rei) return false;
    const adv = cor === 'branca' ? 'preta' : 'branca';
    for (let l = 0; l < 8; l++) {
      for (let c = 0; c < 8; c++) {
        const p = this.casas[l][c];
        if (p && p.cor === adv) {
          const movs = p.movimentosValidos(l, c, this);
          if (movs.some(m => m.linha === rei.linha && m.coluna === rei.coluna)) return true;
        }
      }
    }
    return false;
  }

  movimentosLegais(linha, coluna) {
    const peca = this.getPeca(linha, coluna);
    if (!peca) return [];
    const candidatos = peca.movimentosValidos(linha, coluna, this);
    return candidatos.filter(mov => {
      const clone = this.clonar();
      clone.moverPeca(linha, coluna, mov.linha, mov.coluna);
      return !clone.estaEmXeque(peca.cor);
    });
  }

  estaEmXequeMate(cor) {
    if (!this.estaEmXeque(cor)) return false;
    return this._semMovimentos(cor);
  }

  estaEmAfogamento(cor) {
    if (this.estaEmXeque(cor)) return false;
    return this._semMovimentos(cor);
  }

  _semMovimentos(cor) {
    for (let l = 0; l < 8; l++) {
      for (let c = 0; c < 8; c++) {
        const p = this.casas[l][c];
        if (p && p.cor === cor && this.movimentosLegais(l, c).length > 0) return false;
      }
    }
    return true;
  }
}

class Jogador {
  constructor(nome, cor) {
    this.nome = nome;
    this.cor = cor;
    this.pontuacao = 0;
    this.pecasCapturadas = [];
  }
  adicionarCaptura(p) { this.pecasCapturadas.push(p); }
  limparCapturas()    { this.pecasCapturadas = []; }
}

// Logica central da partida. Trata cliques de cada cor, controla a vez,
// detecta xeque/xeque-mate/empate, mantem historico e pontuacao.
class Jogo {
  constructor(nomeJ1, nomeJ2) {
    this.jogadores = [new Jogador(nomeJ1, 'branca'), new Jogador(nomeJ2, 'preta')];
    this.tabuleiro = new Tabuleiro();
    this.turnoAtual = 0;
    this.historico = [];
    this.estado = 'jogando';
    this.status = '';
    this.vencedor = null;
    this.selecao = { branca: null, preta: null };
    this.movimentos = { branca: [], preta: [] };
  }

  get jogadorAtual() { return this.jogadores[this.turnoAtual]; }
  get corAtual()     { return this.jogadorAtual.cor; }

  clicar(cor, linha, coluna) {
    if (this.estado !== 'jogando') return;
    if (cor !== this.corAtual) return; // sem efeito quando nao e a vez do jogador

    const sel = this.selecao[cor];

    if (sel) {
      const valido = this.movimentos[cor].some(m => m.linha === linha && m.coluna === coluna);
      if (valido) {
        this._executarJogada(sel, { linha, coluna });
        return;
      }
      const peca = this.tabuleiro.getPeca(linha, coluna);
      if (peca && peca.cor === cor) {
        // troca a selecao para outra peca propria
        const legais = this.tabuleiro.movimentosLegais(linha, coluna);
        if (legais.length > 0) {
          this.selecao[cor] = { linha, coluna };
          this.movimentos[cor] = legais;
        } else {
          this.selecao[cor] = null;
          this.movimentos[cor] = [];
        }
        return;
      }
      // clique em casa invalida: desseleciona
      this.selecao[cor] = null;
      this.movimentos[cor] = [];
      return;
    }

    // Sem selecao previa: tenta selecionar uma peca propria com movimentos
    const peca = this.tabuleiro.getPeca(linha, coluna);
    if (peca && peca.cor === cor) {
      const legais = this.tabuleiro.movimentosLegais(linha, coluna);
      if (legais.length > 0) {
        this.selecao[cor] = { linha, coluna };
        this.movimentos[cor] = legais;
      }
    }
  }

  _executarJogada(origem, destino) {
    const pecaMovida = this.tabuleiro.getPeca(origem.linha, origem.coluna);
    const capturada = this.tabuleiro.moverPeca(origem.linha, origem.coluna, destino.linha, destino.coluna);

    if (capturada) this.jogadorAtual.adicionarCaptura(capturada);

    const colunas = 'abcdefgh';
    const notacao = pecaMovida.simbolo + ' ' +
      colunas[origem.coluna] + (8 - origem.linha) +
      (capturada ? ' x ' : ' → ') +
      colunas[destino.coluna] + (8 - destino.linha);
    this.historico.push({
      nome: this.jogadorAtual.nome,
      cor: this.jogadorAtual.cor,
      texto: notacao,
      destino: { linha: destino.linha, coluna: destino.coluna }
    });

    this.selecao = { branca: null, preta: null };
    this.movimentos = { branca: [], preta: [] };

    this.turnoAtual = this.turnoAtual === 0 ? 1 : 0;
    this._verificarFimDeJogo();
  }

  _verificarFimDeJogo() {
    const cor = this.corAtual;
    if (this.tabuleiro.estaEmXequeMate(cor)) {
      this.estado = 'xequemate';
      const idxVencedor = this.turnoAtual === 0 ? 1 : 0;
      this.jogadores[idxVencedor].pontuacao++;
      this.vencedor = this.jogadores[idxVencedor].nome;
      this.status = 'Xeque-mate!';
      return;
    }
    if (this.tabuleiro.estaEmAfogamento(cor)) {
      this.estado = 'empate';
      this.status = 'Empate por afogamento';
      return;
    }
    this.status = this.tabuleiro.estaEmXeque(cor) ? 'Xeque!' : '';
  }

  novaPartida() {
    this.tabuleiro = new Tabuleiro();
    this.turnoAtual = 0;
    this.historico = [];
    this.estado = 'jogando';
    this.status = '';
    this.vencedor = null;
    this.selecao = { branca: null, preta: null };
    this.movimentos = { branca: [], preta: [] };
    this.jogadores[0].limparCapturas();
    this.jogadores[1].limparCapturas();
  }

  // Estado serializavel para envio ao frontend de uma cor especifica.
  // selecao/movimentos sao individuais (so o jogador que selecionou ve seus highlights).
  serializarPara(cor) {
    return {
      estado: this.estado,
      status: this.status,
      vencedor: this.vencedor,
      turnoAtual: this.turnoAtual,
      corAtual: this.corAtual,
      jogadores: this.jogadores.map(j => ({
        nome: j.nome,
        cor: j.cor,
        pontuacao: j.pontuacao,
        capturadas: j.pecasCapturadas.map(p => ({ tipo: p.tipo, cor: p.cor }))
      })),
      tabuleiro: this.tabuleiro.casas.map(linha =>
        linha.map(p => p ? { tipo: p.tipo, cor: p.cor } : null)
      ),
      historico: this.historico,
      selecao: this.selecao[cor],
      movimentos: this.movimentos[cor]
    };
  }
}

module.exports = { Jogo, Tabuleiro, Peca, Jogador };
