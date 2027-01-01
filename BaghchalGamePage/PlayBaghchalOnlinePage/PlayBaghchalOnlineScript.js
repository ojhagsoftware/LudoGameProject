// PlayBaghchalOnlineScript.js
// Baghchal page with human vs bot (bot plays the opposite side).
// - Works for both human=Goat (bot=Tiger) and human=Tiger (bot=Goat)
// - Uses BaghchalBotEngine.js
// - Real sounds, Start Game, Reset, Killed Goats, Message-1 win dialog
// - Includes safety guard if BotEngine failed to load

(function() {
    const TOTAL_GOATS = 20;
    const MAX_GOAT_KILLS = 5;
    const BOT_DELAY_MS = 750;

    const DOT_POS = [];
    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
            DOT_POS.push({
                x: 4.4 + c * 22.8,
                y: 4.4 + r * 22.8
            });
        }
    }

    // Guard: BotEngine must exist
    if (typeof BotEngine === 'undefined') {
        console.error('BaghchalBotEngine.js is not loaded. Bot moves will fall back to simple random moves.');
    }

    const ADJ = (typeof BotEngine !== 'undefined') ? BotEngine.ADJ : {};
    const JUMPS = (typeof BotEngine !== 'undefined') ? BotEngine.JUMPS : {};

    let board = new Array(25).fill(null);
    let goatsInStore = TOTAL_GOATS;
    let goatsKilled = 0;
    let currentPlayer = 'G';
    let gameOver = false;
    let gameStarted = false;
    let selectedNode = null;
    let validMoves = [];
    let soundOn = true;
    let humanSide = 'G';
    let waitingForBot = false;
    let animating = false;

    const boardEl = document.getElementById('board');
    const goatPoolEl = document.getElementById('goat-pool');
    const goatsLeftEl = document.getElementById('goats-left');
    const killedPoolEl = document.getElementById('killed-pool');
    const killedCountEl = document.getElementById('killed-count');
    const turnIndicatorEl = document.getElementById('turn-indicator');
    const statusMsgEl = document.getElementById('status-message');
    const turnToggleBtn = document.getElementById('turn-toggle');
    const soundToggleBtn = document.getElementById('sound-toggle');
    const resetBtn = document.getElementById('reset-btn');
    const startBtn = document.getElementById('start-btn');

    let pieceOverlay = document.createElement('div');
    pieceOverlay.className = 'piece-overlay';
    boardEl.appendChild(pieceOverlay);

    // ---------- Audio ----------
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

    // ---------- Fallback move generator (if BotEngine is missing) ----------
    function fallbackTigerMove(b) {
        // simple capture first, then any legal adjacent move
        for (let i = 0; i < 25; i++) {
            if (b[i] !== 'T') continue;
            for (const j of (JUMPS[i] || [])) {
                if (b[j.over] === 'G' && b[j.to] === null) return { from: i, to: j.to, over: j.over };
            }
        }
        for (let i = 0; i < 25; i++) {
            if (b[i] !== 'T') continue;
            for (const adj of (ADJ[i] || [])) {
                if (b[adj] === null) return { from: i, to: adj };
            }
        }
        return null;
    }

    function fallbackGoatMove(b) {
        for (let i = 0; i < 25; i++) {
            if (b[i] !== 'G') continue;
            for (const adj of (ADJ[i] || [])) {
                if (b[adj] === null) return { from: i, to: adj };
            }
        }
        return null;
    }

    function fallbackGoatPlacement(b) {
        for (let i = 0; i < 25; i++) if (b[i] === null) return i;
        return -1;
    }

    // ---------- Rendering ----------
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

    function animateMove(from, to, over, pieceType, callback) {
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

    // ---------- Init / Start ----------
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
        waitingForBot = false;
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
        maybeStartBot();
    }

    function initBoard() {
        gameStarted = false;
        setupBoardOnly();
        startBtn.textContent = '▶ Start Game';
        setStatus('Press Start Game to play.');
    }

    // ---------- Human interaction ----------
    function onStoreGoatClick() {
        if (!gameStarted || gameOver || waitingForBot || animating) return;
        if (currentPlayer !== humanSide) return;
        if (humanSide !== 'G') return;
        if (goatsInStore <= 0) return;
        if (currentPlayer !== 'G') return;

        selectedNode = -1;
        validMoves = [];
        for (let i = 0; i < 25; i++) {
            if (board[i] === null) validMoves.push({ from: -1, to: i });
        }
        renderBoard();
        setStatus('Click an empty dot to place a goat.');
    }

    function getTigerLegalMoves(node) {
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

    function onPieceClick(node) {
        if (!gameStarted || gameOver || waitingForBot || animating) return;
        if (currentPlayer !== humanSide) return;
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
        validMoves = [];
        if (currentPlayer === 'G') {
            for (const adj of (ADJ[node] || [])) {
                if (board[adj] === null) validMoves.push({ from: node, to: adj });
            }
        } else {
            validMoves = getTigerLegalMoves(node);
        }
        renderBoard();
        setStatus(validMoves.length ? 'Select a highlighted dot to move.' : 'No legal moves for this piece.');
    }

    boardEl.addEventListener('click', (e) => {
        if (!gameStarted || gameOver || waitingForBot || animating) return;
        if (currentPlayer !== humanSide) return;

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
        if (!gameStarted || gameOver || waitingForBot || animating) return;
        if (currentPlayer !== humanSide) return;

        const pieceType = currentPlayer;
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

        animateMove(from, to, over, pieceType, () => {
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
        if (currentPlayer === humanSide) {
            setStatus(currentPlayer === 'G' ? 'Goat\'s turn.' : 'Tiger\'s turn.');
        } else {
            maybeStartBot();
        }
    }

    // ---------- Bot ----------
    function maybeStartBot() {
        if (!gameStarted || gameOver) return;
        if (currentPlayer === humanSide) return;
        waitingForBot = true;
        setStatus('Bot is thinking...');
        setTimeout(() => {
            if (!gameStarted || gameOver) { waitingForBot = false; return; }
            botTurn();
        }, BOT_DELAY_MS);
    }

    function botTurn() {
        if (!gameStarted || gameOver || currentPlayer === humanSide) {
            waitingForBot = false;
            return;
        }

        if (currentPlayer === 'G') {
            if (goatsInStore > 0) {
                let pick = -1;
                try {
                    if (typeof BotEngine !== 'undefined' && BotEngine.getBestGoatPlacement) {
                        pick = BotEngine.getBestGoatPlacement(board, 700);
                    } else {
                        pick = fallbackGoatPlacement(board);
                    }
                } catch (e) { pick = fallbackGoatPlacement(board); }

                if (pick < 0) {
                    const emptyNodes = [];
                    for (let i = 0; i < 25; i++) if (board[i] === null) emptyNodes.push(i);
                    if (emptyNodes.length === 0) {
                        waitingForBot = false;
                        checkWin();
                        return;
                    }
                    pick = emptyNodes[Math.floor(Math.random() * emptyNodes.length)];
                }
                board[pick] = 'G';
                goatsInStore--;
                playSound('move');
                renderBoard();
                renderGoatStore();
                waitingForBot = false;
                if (goatsInStore === 0) setStatus('All goats placed.');
                if (checkWin()) return;
                switchTurn();
            } else {
                let move = null;
                try {
                    if (typeof BotEngine !== 'undefined' && BotEngine.getBestGoatMove) {
                        move = BotEngine.getBestGoatMove(board, 500);
                    } else {
                        move = fallbackGoatMove(board);
                    }
                } catch (e) { move = fallbackGoatMove(board); }

                waitingForBot = false;
                if (!move) { checkWin(); return; }
                const from = move.from, to = move.to;
                board[to] = 'G';
                board[from] = null;
                playSound('move');
                animateMove(from, to, undefined, 'G', () => {
                    renderBoard();
                    if (checkWin()) return;
                    switchTurn();
                });
            }
        } else {
            let move = null;
            try {
                if (typeof BotEngine !== 'undefined' && BotEngine.getBestTigerMove) {
                    move = BotEngine.getBestTigerMove(board, 500);
                } else {
                    move = fallbackTigerMove(board);
                }
            } catch (e) { move = fallbackTigerMove(board); }

            waitingForBot = false;
            if (!move) {
                setStatus('All tigers are blocked!');
                checkWin();
                return;
            }
            const from = move.from, to = move.to, over = move.over;
            if (over !== undefined) {
                board[over] = null;
                goatsKilled++;
                playSound('roar');
            } else {
                playSound('move');
            }
            board[to] = 'T';
            board[from] = null;
            animateMove(from, to, over, 'T', () => {
                renderBoard();
                renderGoatStore();
                renderKilledBox();
                if (checkWin()) return;
                switchTurn();
            });
        }
    }

    // ---------- Win check + Message-1 dialog ----------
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
        waitingForBot = false;
        setStatus(statusText);
        turnIndicatorEl.textContent = indicatorText;
        turnIndicatorEl.style.color = color;
        setTimeout(() => {
            playSound('win');
            showWinDialog(tigerWon);
        }, 450);
    }

    function allTigersBlocked() {
        let tigerHasMove = false;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            const legal = getTigerLegalMoves(i);
            if (legal.length > 0) { tigerHasMove = true; break; }
        }
        return !tigerHasMove;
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

    // ---------- Buttons ----------
    startBtn.addEventListener('click', () => {
        startGame();
    });

    turnToggleBtn.addEventListener('click', () => {
        humanSide = humanSide === 'G' ? 'T' : 'G';
        turnToggleBtn.textContent = humanSide === 'G' ? '🐐 Human: Goat' : '🐅 Human: Tiger';
        gameStarted = false;
        setupBoardOnly();
        startBtn.textContent = '▶ Start Game';
        setStatus(`You play as ${humanSide === 'G' ? 'Goat' : 'Tiger'}. Press Start Game.`);
    });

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