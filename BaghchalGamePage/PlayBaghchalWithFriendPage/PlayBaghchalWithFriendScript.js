// PlayBaghchalWithFriendScript.js
// Local two-player Baghchal (human vs human on the same device).
// - Exact 16-line topology (same as bot engine)
// - Capture is optional for tigers
// - Goat placement phase (20 goats) then goat movement
// - Real sounds: roar.mp3 (tiger kill), move.mp3, start.mp3, win.mp3
// - Start Game button, Reset button, Killed Goats box
// - Win dialog via Message-1.js (window.showMessage)

(function() {
    const TOTAL_GOATS = 20;
    const MAX_GOAT_KILLS = 5;

    // Red circle centers matching baghchal_board.png
    const DOT_POS = [];
    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
            DOT_POS.push({
                x: 4.4 + c * 22.8,
                y: 4.4 + r * 22.8
            });
        }
    }

    // ---- Board topology (exact 16 lines) ----
    const LINES = [
        [1,2,3,4,5],
        [6,7,8,9,10],
        [11,12,13,14,15],
        [16,17,18,19,20],
        [21,22,23,24,25],
        [1,6,11,16,21],
        [2,7,12,17,22],
        [3,8,13,18,23],
        [4,9,14,19,24],
        [5,10,15,20,25],
        [1,7,13,19,25],
        [5,9,13,17,21],
        [3,7,11],
        [3,9,15],
        [11,17,23],
        [15,19,23]
    ];

    const ADJ = {};
    function addEdge(a, b) {
        if (!ADJ[a]) ADJ[a] = [];
        if (!ADJ[b]) ADJ[b] = [];
        if (!ADJ[a].includes(b)) ADJ[a].push(b);
        if (!ADJ[b].includes(a)) ADJ[b].push(a);
    }
    for (const line of LINES) {
        for (let i = 0; i < line.length - 1; i++) addEdge(line[i] - 1, line[i + 1] - 1);
    }

    const JUMPS = {};
    for (let a = 0; a < 25; a++) JUMPS[a] = [];
    for (const line of LINES) {
        const L = line.map(n => n - 1);
        for (let i = 0; i < L.length - 2; i++) {
            const a = L[i], b = L[i + 1], c = L[i + 2];
            JUMPS[a].push({ over: b, to: c });
            JUMPS[c].push({ over: b, to: a });
        }
    }

    // ---- Game state ----
    let board = new Array(25).fill(null);
    let goatsInStore = TOTAL_GOATS;
    let goatsKilled = 0;
    let currentPlayer = 'G';
    let gameOver = false;
    let gameStarted = false;
    let selectedNode = null;
    let validMoves = [];
    let soundOn = true;
    let animating = false;

    // ---- DOM ----
    const boardEl = document.getElementById('board');
    const goatPoolEl = document.getElementById('goat-pool');
    const goatsLeftEl = document.getElementById('goats-left');
    const killedPoolEl = document.getElementById('killed-pool');
    const killedCountEl = document.getElementById('killed-count');
    const turnIndicatorEl = document.getElementById('turn-indicator');
    const statusMsgEl = document.getElementById('status-message');
    const soundToggleBtn = document.getElementById('sound-toggle');
    const resetBtn = document.getElementById('reset-btn');
    const startBtn = document.getElementById('start-btn');

    let pieceOverlay = document.createElement('div');
    pieceOverlay.className = 'piece-overlay';
    boardEl.appendChild(pieceOverlay);

    // ---- Audio ----
    const AudioCache = {};
    function getAudio(name) {
        if (!AudioCache[name]) {
            const a = new Audio();
            a.preload = 'auto';
            a.src = `../../sound/${name}.mp3`;
            AudioCache[name] = a;
        }
        return AudioCache[name];
    }

    function playSound(name) {
        if (!soundOn) return;
        try {
            const base = getAudio(name);
            const snd = base.cloneNode();
            snd.volume = 0.85;
            const p = snd.play();
            if (p && p.catch) p.catch(() => {});
        } catch (e) {}
    }

    // ---- Rendering ----
    function renderBoard() {
        pieceOverlay.innerHTML = '';

        for (let i = 0; i < 25; i++) {
            const piece = board[i];
            if (!piece) continue;
            const pos = DOT_POS[i];
            const el = document.createElement('div');
            el.className = `piece ${piece === 'T' ? 'tiger' : 'goat'}`;
            el.dataset.node = i;
            el.style.left = pos.x + '%';
            el.style.top = pos.y + '%';
            if (selectedNode === i) el.classList.add('selected');
            el.addEventListener('click', (e) => {
                e.stopPropagation();
                onPieceClick(i);
            });
            pieceOverlay.appendChild(el);
        }

        for (const m of validMoves) {
            if (m.from === -1) continue;
            const pos = DOT_POS[m.to];
            const dot = document.createElement('div');
            dot.className = 'move-dot' + (m.over !== undefined ? ' capture' : '');
            dot.style.left = pos.x + '%';
            dot.style.top = pos.y + '%';
            dot.dataset.to = m.to;
            dot.addEventListener('click', (e) => {
                e.stopPropagation();
                executeMove(m);
            });
            pieceOverlay.appendChild(dot);
        }
    }

    function animateMove(from, to, over, callback) {
        animating = true;
        const toPos = DOT_POS[to];

        let pieceEl = null;
        let overEl = null;
        pieceOverlay.querySelectorAll('.piece').forEach(el => {
            const n = parseInt(el.dataset.node);
            if (n === from) pieceEl = el;
            if (over !== undefined && n === over) overEl = el;
        });

        if (!pieceEl) {
            animating = false;
            if (callback) callback();
            return;
        }

        if (overEl) {
            overEl.style.transition = 'opacity 0.3s, transform 0.3s';
            overEl.style.opacity = '0';
            overEl.style.transform = 'translate(-50%, -50%) scale(0.3)';
            setTimeout(() => overEl.remove(), 320);
        }

        pieceEl.classList.add('moving');
        pieceEl.dataset.node = to;
        pieceEl.style.left = toPos.x + '%';
        pieceEl.style.top = toPos.y + '%';

        setTimeout(() => {
            animating = false;
            if (callback) callback();
        }, 380);
    }

    function renderGoatStore() {
        goatPoolEl.innerHTML = '';
        for (let i = 0; i < TOTAL_GOATS; i++) {
            const div = document.createElement('div');
            div.className = 'pool-goat';
            if (i < goatsInStore) {
                div.classList.add('available');
                div.addEventListener('click', (e) => {
                    e.stopPropagation();
                    onStoreGoatClick();
                });
            } else {
                div.classList.add('used');
            }
            goatPoolEl.appendChild(div);
        }
        goatsLeftEl.textContent = goatsInStore;
    }

    function renderKilledBox() {
        killedPoolEl.innerHTML = '';
        for (let i = 0; i < MAX_GOAT_KILLS; i++) {
            const div = document.createElement('div');
            div.className = 'killed-goat' + (i >= goatsKilled ? ' empty' : '');
            killedPoolEl.appendChild(div);
        }
        killedCountEl.textContent = goatsKilled;
    }

    function updateTurnUI() {
        if (!gameStarted) {
            turnIndicatorEl.textContent = 'Ready';
            turnIndicatorEl.style.color = '#f1c40f';
            return;
        }
        if (gameOver) return;
        if (currentPlayer === 'G') {
            turnIndicatorEl.textContent = 'Goat\'s Turn';
            turnIndicatorEl.style.color = '#2ecc71';
        } else {
            turnIndicatorEl.textContent = 'Tiger\'s Turn';
            turnIndicatorEl.style.color = '#e67e22';
        }
    }

    function setStatus(msg) { statusMsgEl.textContent = msg; }

    // ---- Init / Start / Reset ----
    function setupBoardOnly() {
        pieceOverlay.innerHTML = '';
        board = new Array(25).fill(null);
        board[0] = 'T';
        board[4] = 'T';
        board[20] = 'T';
        board[24] = 'T';
        goatsInStore = TOTAL_GOATS;
        goatsKilled = 0;
        currentPlayer = 'G';
        gameOver = false;
        selectedNode = null;
        validMoves = [];
        animating = false;
        renderBoard();
        renderGoatStore();
        renderKilledBox();
        updateTurnUI();
    }

    function startGame() {
        setupBoardOnly();
        gameStarted = true;
        startBtn.textContent = '▶ Restart';
        updateTurnUI();
        setStatus('Place goats from store.');
        playSound('start');
    }

    function initBoard() {
        gameStarted = false;
        setupBoardOnly();
        startBtn.textContent = '▶ Start Game';
        setStatus('Press Start Game to play.');
    }

    // ---- Move helpers ----
    function getTigerMoves(node) {
        const moves = [];
        for (const adj of (ADJ[node] || [])) {
            if (board[adj] === null) moves.push({ from: node, to: adj });
        }
        for (const j of (JUMPS[node] || [])) {
            if (board[j.over] === 'G' && board[j.to] === null) {
                moves.push({ from: node, to: j.to, over: j.over });
            }
        }
        return moves;
    }

    function getGoatMoves(node) {
        const moves = [];
        for (const adj of (ADJ[node] || [])) {
            if (board[adj] === null) moves.push({ from: node, to: adj });
        }
        return moves;
    }

    // ---- Interaction ----
    function onStoreGoatClick() {
        if (!gameStarted || gameOver || animating) return;
        if (currentPlayer !== 'G') return;
        if (goatsInStore <= 0) return;

        selectedNode = -1;
        validMoves = [];
        for (let i = 0; i < 25; i++) {
            if (board[i] === null) validMoves.push({ from: -1, to: i });
        }
        renderBoard();
        setStatus('Click an empty dot to place a goat.');
    }

    function onPieceClick(node) {
        if (!gameStarted || gameOver || animating) return;
        const piece = board[node];
        if (!piece) return;

        if (piece !== currentPlayer) {
            selectedNode = null;
            validMoves = [];
            renderBoard();
            setStatus('');
            return;
        }

        if (currentPlayer === 'G' && goatsInStore > 0) {
            setStatus('Place all goats first.');
            return;
        }

        selectedNode = node;
        validMoves = currentPlayer === 'G' ? getGoatMoves(node) : getTigerMoves(node);
        renderBoard();
        setStatus(validMoves.length ? 'Select a highlighted dot to move.' : 'No legal moves for this piece.');
    }

    boardEl.addEventListener('click', (e) => {
        if (!gameStarted || gameOver || animating) return;

        if (selectedNode === -1 && currentPlayer === 'G' && goatsInStore > 0) {
            const closest = findClosestNode(e);
            if (closest < 0) return;
            if (board[closest] !== null) return;
            board[closest] = 'G';
            goatsInStore--;
            playSound('move');
            selectedNode = null;
            validMoves = [];
            renderBoard();
            renderGoatStore();
            setStatus('Goat placed.');
            if (goatsInStore === 0) setStatus('All goats placed. Move goats now.');
            switchTurn();
            return;
        }

        if (selectedNode !== null && selectedNode !== -1) {
            const closest = findClosestNode(e);
            if (closest < 0 || closest !== selectedNode) {
                const validDest = validMoves.some(m => m.to === closest);
                if (!validDest) {
                    selectedNode = null;
                    validMoves = [];
                    renderBoard();
                }
            }
        }
    });

    function findClosestNode(e) {
        const rect = boardEl.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width * 100;
        const y = (e.clientY - rect.top) / rect.height * 100;
        let closest = -1, minDist = 999;
        for (let i = 0; i < 25; i++) {
            const p = DOT_POS[i];
            const d = Math.hypot(x - p.x, y - p.y);
            if (d < minDist) { minDist = d; closest = i; }
        }
        if (minDist > 10) return -1;
        return closest;
    }

    function executeMove(move) {
        if (!gameStarted || gameOver || animating) return;

        const from = move.from, to = move.to, over = move.over;

        selectedNode = null;
        validMoves = [];

        if (over !== undefined) {
            board[over] = null;
            goatsKilled++;
            playSound('roar');
        } else {
            playSound('move');
        }
        board[to] = board[from];
        board[from] = null;

        pieceOverlay.querySelectorAll('.move-dot').forEach(el => el.remove());

        animateMove(from, to, over, () => {
            renderBoard();
            renderGoatStore();
            renderKilledBox();
            if (checkWin()) return;
            switchTurn();
        });
    }

    function switchTurn() {
        currentPlayer = currentPlayer === 'G' ? 'T' : 'G';
        updateTurnUI();
        if (checkWin()) return;
        setStatus(currentPlayer === 'G' ? 'Goat\'s turn.' : 'Tiger\'s turn.');
    }

    // ---- Win checking ----
    function allTigersBlocked() {
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            if (getTigerMoves(i).length > 0) return false;
        }
        return true;
    }

    function showWinDialog(tigerWon) {
        const title = tigerWon ? 'Tiger Wins!' : 'Goat Wins!';
        const text = tigerWon
            ? 'The tigers have killed 5 goats.'
            : 'All tigers are blocked by the goats.';
        if (typeof window.showMessage === 'function') {
            window.showMessage(title, text, false, () => {});
        } else {
            alert(title + '\n' + text);
        }
    }

    function declareWinner(tigerWon, statusText, indicatorText, color) {
        gameOver = true;
        setStatus(statusText);
        turnIndicatorEl.textContent = indicatorText;
        turnIndicatorEl.style.color = color;
        setTimeout(() => {
            playSound('win');
            showWinDialog(tigerWon);
        }, 450);
    }

    function checkWin() {
        if (gameOver) return true;

        if (goatsKilled >= MAX_GOAT_KILLS) {
            declareWinner(true, 'Tigers win! They killed 5 goats.', 'Tiger Wins!', '#e74c3c');
            return true;
        }

        if (allTigersBlocked()) {
            declareWinner(false, 'Goats win! All tigers are blocked.', 'Goat Wins!', '#2ecc71');
            return true;
        }

        return false;
    }

    // ---- Buttons ----
    startBtn.addEventListener('click', startGame);

    soundToggleBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        soundToggleBtn.textContent = soundOn ? '🔊' : '🔇';
    });

    resetBtn.addEventListener('click', () => {
        gameStarted = false;
        setupBoardOnly();
        startBtn.textContent = '▶ Start Game';
        setStatus('Game reset. Press Start Game.');
    });

    initBoard();
    window._board = board;
})();