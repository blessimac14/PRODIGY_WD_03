(() => {
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Elements
  const boardEl = q('#board');
  const statusEl = q('#status');
  const scoreXEl = q('#score-x');
  const scoreOEl = q('#score-o');
  const scoreDEl = q('#score-d');
  const scoreXLabelEl = q('#score-x-label');
  const scoreOLabelEl = q('#score-o-label');
  const winLine = q('#win-line line');
  const resetBtn = q('#reset');
  const modeBtns = qa('.segmented-btn');
  const difficultySel = q('#difficulty');
  const difficultyWrap = q('#difficulty-wrap');
  const themeToggle = q('#theme-toggle');
  const soundToggle = q('#sound-toggle');
  const pulse = q('#turn-pulse');
  const bgCanvas = q('#bg-particles');
  const playerModal = q('#player-modal');
  const choiceBtns = qa('.choice-btn');
  const winMessage = q('#win-message');
  const playerXAvatar = q('#player-x');
  const playerOAvatar = q('#player-o');

  // Sound
  let soundOn = true;
  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    ping(660, 0.05);
    soundToggle.classList.toggle('active', soundOn);
  });

  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  function ping(freq = 660, dur = 0.08, type = 'sine', vol = 0.03) {
    if (!soundOn) return;
    try {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      setTimeout(() => o.stop(), dur * 1000);
    } catch (e) {
      // Fallback for browsers without Web Audio API
    }
  }

  // Game State
  const state = {
    board: Array(9).fill(null),
    turn: 'X',
    scores: { X: 0, O: 0, D: 0 },
    over: false,
    mode: 'pvp',
    difficulty: 'normal',
    playerSymbol: null,
    gameStarted: false,
  };

  // Particles background
  (() => {
    const ctx = bgCanvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const P = [];
    
    function resize() {
      bgCanvas.width = innerWidth * dpr;
      bgCanvas.height = innerHeight * dpr;
      bgCanvas.style.width = innerWidth + 'px';
      bgCanvas.style.height = innerHeight + 'px';
    }
    
    for (let i = 0; i < 50; i++) {
      P.push({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 2 + 0.5,
        s: Math.random() * 0.3 + 0.1
      });
    }
    
    function loop() {
      ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
      for (const p of P) {
        p.y += p.s / 2000;
        p.x += Math.sin((performance.now() / 8000) + p.y * 6) / 10000;
        if (p.y > 1) p.y = 0;
        const x = p.x * bgCanvas.width;
        const y = p.y * bgCanvas.height;
        const grd = ctx.createRadialGradient(x, y, 0, x, y, p.r * 12 * dpr);
        grd.addColorStop(0, 'rgba(0,212,170,.6)');
        grd.addColorStop(1, 'rgba(0,212,170,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(x, y, p.r * 6 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(loop);
    }
    
    addEventListener('resize', resize);
    resize();
    loop();
  })();

  // Helpers
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6]             // diags
  ];

  function winner(board) {
    for (const [a, b, c] of lines) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { mark: board[a], line: [a, b, c] };
      }
    }
    if (board.every(Boolean)) return { mark: 'D', line: null };
    return null;
  }

  function empty(board) {
    return board.map((v, i) => v ? null : i).filter(v => v !== null);
  }

  // Minimax AI
  function bestMove(board, player, depth = 0) {
    const win = winner(board);
    if (win) {
      if (win.mark === 'X') return { score: 10 - depth };
      if (win.mark === 'O') return { score: depth - 10 };
      return { score: 0 };
    }
    
    const isMax = player === 'X';
    let best = { score: isMax ? -Infinity : Infinity, idx: null };
    
    for (const i of empty(board)) {
      board[i] = player;
      const res = bestMove(board, player === 'X' ? 'O' : 'X', depth + 1);
      board[i] = null;
      
      if (isMax) {
        if (res.score > best.score) best = { score: res.score, idx: i };
      } else {
        if (res.score < best.score) best = { score: res.score, idx: i };
      }
    }
    return best;
  }

  function aiPick() {
    const e = empty(state.board);
    if (e.length === 0) return null;
    
    const d = state.difficulty;
    const aiSymbol = state.playerSymbol === 'X' ? 'O' : 'X';
    
    // Easy: mostly random with occasional good moves
    if (d === 'easy') {
      return Math.random() < 0.2 ? bestMove(state.board.slice(), aiSymbol).idx : e[Math.floor(Math.random() * e.length)];
    }
    
    // Normal: 70% optimal, 30% random
    if (d === 'normal') {
      return Math.random() < 0.7 ? bestMove(state.board.slice(), aiSymbol).idx : e[Math.floor(Math.random() * e.length)];
    }
    
    // Hard: 90% optimal, 10% random on early moves
    if (d === 'hard') {
      if (state.board.filter(Boolean).length <= 2 && Math.random() < 0.1) {
        return e[Math.floor(Math.random() * e.length)];
      }
      return bestMove(state.board.slice(), aiSymbol).idx;
    }
    
    // Impossible: perfect play
    return bestMove(state.board.slice(), aiSymbol).idx;
  }

  // UI Functions
  function render() {
    qa('.cell', boardEl).forEach((cell, i) => {
      const val = state.board[i];
      cell.classList.toggle('filled', !!val);
      cell.innerHTML = val ? `<span class="mark">${svgMark(val)}</span>` : '';
      cell.setAttribute('aria-label', `Cell ${i + 1}${val ? ': ' + val : ''}`);
    });

    const win = winner(state.board);
    if (win && win.mark !== 'D') {
      drawWinLine(win.line);
      statusEl.textContent = `${getPlayerName(win.mark)} wins!`;
      showWinMessage(win.mark);
    } else if (win && win.mark === 'D') {
      clearWinLine();
      statusEl.textContent = `It's a draw!`;
      showWinMessage('D');
    } else if (state.gameStarted) {
      clearWinLine();
      statusEl.textContent = `${getPlayerName(state.turn)}'s turn`;
    }

    scoreXEl.textContent = state.scores.X;
    scoreOEl.textContent = state.scores.O;
    scoreDEl.textContent = state.scores.D;

    // Update active player indicator
    playerXAvatar.classList.toggle('active', state.turn === 'X' && !state.over);
    playerOAvatar.classList.toggle('active', state.turn === 'O' && !state.over);
  }

  function getPlayerName(symbol) {
    if (state.mode === 'pvp') {
      return symbol === 'X' ? 'Player 1' : 'Player 2';
    } else {
      return symbol === state.playerSymbol ? 'Player' : 'Computer';
    }
  }

  function updateScoreLabels() {
    if (state.mode === 'pvp') {
      scoreXLabelEl.textContent = 'Player 1';
      scoreOLabelEl.textContent = 'Player 2';
    } else {
      if (state.playerSymbol === 'X') {
        scoreXLabelEl.textContent = 'Player';
        scoreOLabelEl.textContent = 'Computer';
      } else {
        scoreXLabelEl.textContent = 'Computer';
        scoreOLabelEl.textContent = 'Player';
      }
    }
  }

    function svgMark(m) {
        const uniqueId = Date.now() + Math.random();
        if (m === 'X') {
            return `<div style="font-size: 40px; font-weight: 800; color: #00d4aa;">X</div>`;
        }
        return `<div style="font-size: 40px; font-weight: 800; color: #0066ff;">O</div>`;
    }

  function drawWinLine(indices) {
    if (!indices) return;
    const map = {
      '0,1,2': [15, 50, 285, 50],
      '3,4,5': [15, 150, 285, 150],
      '6,7,8': [15, 250, 285, 250],
      '0,3,6': [50, 15, 50, 285],
      '1,4,7': [150, 15, 150, 285],
      '2,5,8': [250, 15, 250, 285],
      '0,4,8': [20, 20, 280, 280],
      '2,4,6': [280, 20, 20, 280],
    };
    const key = indices.sort((a, b) => a - b).join(',');
    const [x1, y1, x2, y2] = map[key] || [0, 0, 0, 0];
    winLine.setAttribute('x1', x1);
    winLine.setAttribute('y1', y1);
    winLine.setAttribute('x2', x2);
    winLine.setAttribute('y2', y2);
    winLine.style.opacity = 1;
  }

  function clearWinLine() {
    winLine.style.opacity = 0;
  }

  function showWinMessage(winner) {
    let message;
    if (winner === 'D') {
      message = "It's a Draw!";
    } else {
      message = `${getPlayerName(winner)} Wins!`;
    }
    
    winMessage.textContent = message;
    winMessage.style.display = 'block';
    winMessage.classList.add('show');
    
    setTimeout(() => {
      winMessage.classList.remove('show');
      setTimeout(() => {
        winMessage.style.display = 'none';
      }, 300);
    }, 2500);
  }

  function play(i) {
    if (state.over || state.board[i] || !state.gameStarted) return;
    
    state.board[i] = state.turn;
    ping(state.turn === 'X' ? 720 : 520, 0.05);
    
    const res = winner(state.board);
    if (res) {
      if (res.mark === 'D') {
        state.scores.D++;
        celebrate('draw');
      } else {
        state.scores[res.mark]++;
        celebrate(res.mark);
      }
      state.over = true;
      render();
      return;
    }
    
    state.turn = state.turn === 'X' ? 'O' : 'X';
    render();

    // AI move
    if (state.mode === 'ai' && state.turn !== state.playerSymbol && !state.over) {
      setTimeout(() => {
        const move = aiPick();
        if (move !== null) {
          play(move);
        }
      }, 400);
    }
  }

  // Celebrations
  function celebrate(who) {
    confetti();
    if (who === 'X') ping(880, 0.12, 'triangle', 0.05);
    if (who === 'O') ping(660, 0.12, 'triangle', 0.05);
    if (who === 'D') ping(440, 0.08, 'sawtooth', 0.03);
  }

  function confetti() {
    const c = document.createElement('canvas');
    c.className = 'confetti';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    
    function resize() {
      c.width = innerWidth * dpr;
      c.height = innerHeight * dpr;
      c.style.width = innerWidth + 'px';
      c.style.height = innerHeight + 'px';
    }
    resize();
    
    const pieces = Array.from({ length: 120 }, () => ({
      x: Math.random() * c.width,
      y: -Math.random() * c.height,
      s: Math.random() * 6 + 4,
      v: Math.random() * 3 + 2,
      r: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.3
    }));
    
    const colors = ['#00d4aa', '#0066ff', '#00ff88', '#ffd700', '#ff6b6b'];
    let t = 0;
    let anim;
    
    function loop() {
      t++;
      ctx.clearRect(0, 0, c.width, c.height);
      pieces.forEach(p => {
        p.y += p.v * 2;
        p.x += Math.sin(t / 20 + p.y / 50) * 1.2;
        p.r += p.vr;
        if (p.y > c.height + 20) p.y = -20;
        
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
        ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.7);
        ctx.restore();
      });
      
      anim = requestAnimationFrame(loop);
      if (t > 200) {
        cancelAnimationFrame(anim);
        c.remove();
      }
    }
    loop();
  }

  // Event bindings
  qa('.cell', boardEl).forEach(cell => {
    cell.addEventListener('click', () => {
      const i = +cell.dataset.idx;
      play(i);
    });
  });

  resetBtn.addEventListener('click', newGame);

  function newGame() {
    state.board = Array(9).fill(null);
    state.turn = 'X';
    state.over = false;
    clearWinLine();
    
    if (state.mode === 'ai' && !state.gameStarted) {
      showPlayerModal();
    } else {
      state.gameStarted = true;
      render();
    }
  }

  function showPlayerModal() {
    playerModal.style.display = 'flex';
    state.gameStarted = false;
    statusEl.textContent = 'Choose your symbol to start';
  }

  function hidePlayerModal() {
    playerModal.style.display = 'none';
    state.gameStarted = true;
  }

  // Player choice
  choiceBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      state.playerSymbol = btn.dataset.player;
      hidePlayerModal();
      updateScoreLabels();
      render();
      ping(880, 0.05);
      
      // If player chose O, let AI go first
      if (state.playerSymbol === 'O') {
        setTimeout(() => {
          const move = aiPick();
          if (move !== null) {
            play(move);
          }
        }, 500);
      }
    });
  });

  // Mode & difficulty
  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.mode = btn.dataset.mode;
      
      // Show/hide difficulty selector
      difficultyWrap.classList.toggle('hidden', state.mode === 'pvp');
      
      updateScoreLabels();
      newGame();
      ping(660, 0.05);
    });
  });

  difficultySel.addEventListener('change', (e) => {
    state.difficulty = e.target.value;
    ping(520, 0.05);
  });

  // Theme
  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('light');
    ping(440, 0.05);
  });

  // Keyboard support
  boardEl.addEventListener('keydown', (e) => {
    const focused = document.activeElement;
    if (!focused.classList.contains('cell')) return;
    
    const idx = +focused.dataset.idx;
    let next = idx;
    
    if (e.key === 'ArrowRight') next = Math.min(8, idx + 1);
    if (e.key === 'ArrowLeft') next = Math.max(0, idx - 1);
    if (e.key === 'ArrowUp') next = Math.max(0, idx - 3);
    if (e.key === 'ArrowDown') next = Math.min(8, idx + 3);
    
    if (next !== idx) {
      qa('.cell')[next].focus();
      e.preventDefault();
    }
    
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      play(idx);
    }
  });

  // Initialize
  difficultyWrap.classList.add('hidden');
  updateScoreLabels();
  render();
})();