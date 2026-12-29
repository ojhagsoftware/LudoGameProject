// PlayBaghchalWithBotScript.js
// Main game logic and UI.
// FIXES:
//  - Tiger can be selected again after moving (renderBoard fully reattaches click handlers
//    and never drops the piece element reference).
//  - DOT_POS matches the red circles: the red dots in baghchal_board.png span
//    roughly 6.7% .. 93.3% (i.e. spacing ~21.65%). Board JS grid now uses that.
//  - Killed goats box on the left.
//  - Exact 16-line topology from BotEngine.
//  - Tiger jump is a single complete move (capture + land).

(function() {
    const TOTAL_GOATS = 20;
    const MAX_GOAT_KILLS = 5;

    // ---- Measured red-circle centers in baghchal_board.png ----
    // Leftmost red dot center ~ 6.7% of board width; rightmost ~ 93.3%.
    // Top ~ 6.7%, bottom ~ 93.3%. Spacing = (93.3-6.7)/4 = 21.65%.
    const DOT_POS = [];
    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
            DOT_POS.push({
                x: 6.7 + c * 21.65,
                y: 6.7 + r * 21.65
            });
        }
    }

    const ADJ = BotEngine.ADJ;
    const JUMPS = BotEngine.JUMPS;

    let board = new Array(25).fill(null);
    let goatsInStore = TOTAL_GOATS;
    let goatsKilled = 0;
    let currentPlayer = 'G';
    let gameOver = false;
    let selectedNode = null;
    let validMoves = [];
    let soundOn = true;
    let humanSide = 'G';
    let botDepth = 4;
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

    let pieceOverlay = document.createElement('div');
    pieceOverlay.className = 'piece-overlay';
    boardEl.appendChild(pieceOverlay);

    function playSound(type) {
        if (!soundOn) return;
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            if (type === 'move') { osc.frequency.value = 600; gain.gain.value = 0.1; }
            else if (type === 'capture') { osc.frequency.value = 300; gain.gain.value = 0.15; }
            else if (type === 'win') { osc.frequency.value = 880; gain.gain.value = 0.2; }
            else { osc.frequency.value = 440; gain.gain.value = 0.08; }
            osc.start();
            osc.stop(ctx.currentTime + 0.12);
        } catch (e) {}
    }

    // ------------------------------------------------------------------
    // FULL RE-RENDER every time. This guarantees click handlers are
    // always attached and no piece is ever "forgotten".
    // ------------------------------------------------------------------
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

        // Move destination dots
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

    // Animated move: we re-render at the END, so click handlers are fresh.
    function animateMove(from, to, over, pieceType, callback) {
        animating = true;
        const toPos = DOT_POS[to];

        // Find the piece element at 'from' and the over-piece at 'over'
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

        // Fade out captured goat
        if (overEl) {
            overEl.style.transition = 'opacity 0.3s, transform 0.3s';
            overEl.style.opacity = '0';
            overEl.style.transform = 'translate(-50%, -50%) scale(0.3)';
            setTimeout(() => overEl.remove(), 320);
        }

        // Move the piece element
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

    function initBoard() {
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
        setStatus('Place goats from store.');
        maybeStartBot();
    }

    function onStoreGoatClick() {
        if (gameOver || waitingForBot || animating) return;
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

    function onPieceClick(node) {
        if (gameOver || waitingForBot || animating) return;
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
            for (const adj of (ADJ[node] || [])) {
                if (board[adj] === null) validMoves.push({ from: node, to: adj });
            }
            for (const j of (JUMPS[node] || [])) {
                if (board[j.over] === 'G' && board[j.to] === null) {
                    validMoves.push({ from: node, to: j.to, over: j.over });
                }
            }
        }
        renderBoard();
        setStatus('Select a highlighted dot to move.');
    }

    boardEl.addEventListener('click', (e) => {
        if (gameOver || waitingForBot || animating) return;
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
        if (gameOver || waitingForBot || animating) return;
        if (currentPlayer !== humanSide) return;

        const pieceType = currentPlayer;
        const from = move.from, to = move.to, over = move.over;

        selectedNode = null;
        validMoves = [];

        if (over !== undefined) {
            board[over] = null;
            goatsKilled++;
            playSound('capture');
        } else {
            playSound('move');
        }
        board[to] = board[from];
        board[from] = null;

        // Remove move dots immediately
        pieceOverlay.querySelectorAll('.move-dot').forEach(el => el.remove());

        animateMove(from, to, over, pieceType, () => {
            renderBoard();      // FULL re-render → fresh click handlers (tiger re-selectable)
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

    function maybeStartBot() {
        if (gameOver) return;
        if (currentPlayer === humanSide) return;
        waitingForBot = true;
        setStatus('Bot is thinking...');
        setTimeout(botTurn, 400);
    }

    function botTurn() {
        if (gameOver || currentPlayer === humanSide) { waitingForBot = false; return; }

        if (currentPlayer === 'G') {
            if (goatsInStore > 0) {
                let pick = -1;
                try { pick = BotEngine.getBestGoatPlacement(board, 2); } catch (e) { pick = -1; }
                if (pick < 0) {
                    const emptyNodes = [];
                    for (let i = 0; i < 25; i++) if (board[i] === null) emptyNodes.push(i);
                    if (emptyNodes.length === 0) { waitingForBot = false; return; }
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
                const move = BotEngine.getBestGoatMove(board, botDepth);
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
            const move = BotEngine.getBestTigerMove(board, botDepth);
            waitingForBot = false;
            if (!move) { checkWin(); return; }
            const from = move.from, to = move.to, over = move.over;
            if (over !== undefined) {
                board[over] = null;
                goatsKilled++;
                playSound('capture');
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

    function checkWin() {
        if (goatsKilled >= MAX_GOAT_KILLS) {
            gameOver = true;
            setStatus('Tigers win! They killed 5 goats.');
            playSound('win');
            turnIndicatorEl.textContent = 'Tiger Wins!';
            turnIndicatorEl.style.color = '#e74c3c';
            return true;
        }
        if (goatsInStore === 0) {
            let tigerHasMove = false;
            for (let i = 0; i < 25; i++) {
                if (board[i] !== 'T') continue;
                for (const adj of (ADJ[i] || [])) {
                    if (board[adj] === null) { tigerHasMove = true; break; }
                }
                if (!tigerHasMove) {
                    for (const j of (JUMPS[i] || [])) {
                        if (board[j.over] === 'G' && board[j.to] === null) { tigerHasMove = true; break; }
                    }
                }
                if (tigerHasMove) break;
            }
            if (!tigerHasMove) {
                gameOver = true;
                setStatus('Goats win! All tigers are blocked.');
                playSound('win');
                turnIndicatorEl.textContent = 'Goat Wins!';
                turnIndicatorEl.style.color = '#2ecc71';
                return true;
            }
        }
        return false;
    }

    turnToggleBtn.addEventListener('click', () => {
        humanSide = humanSide === 'G' ? 'T' : 'G';
        turnToggleBtn.textContent = humanSide === 'G' ? '🐐 Human: Goat' : '🐅 Human: Tiger';
        initBoard();
        setStatus(`You play as ${humanSide === 'G' ? 'Goat' : 'Tiger'}.`);
    });

    soundToggleBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        soundToggleBtn.textContent = soundOn ? '🔊' : '🔇';
    });

    resetBtn.addEventListener('click', () => {
        initBoard();
        setStatus('Game reset. Place goats from store.');
    });

    initBoard();
    window._board = board;
})();