// --- Constants & Config ---
const jumps = { 
    4:35, 15:33, 21:98, 31:69, 43:86, 70:92, // Ladders
    38:23, 39:1, 48:8, 84:68, 95:34, 99:6    // Snakes
};
const SAFE_SQUARES = [1, 100];
const SOUND_BASE = "../../Sound/";

const sounds = {
    start:    new Audio(SOUND_BASE + "start.mp3"),
    dice:     new Audio(SOUND_BASE + "dice-roll.mp3"),
    home:     new Audio(SOUND_BASE + "home.mp3"),
    kill:     new Audio(SOUND_BASE + "kill.mp3"),
    move:     new Audio(SOUND_BASE + "move.mp3"),
    win:      new Audio(SOUND_BASE + "win.mp3"),
    gameover: new Audio(SOUND_BASE + "game-over.mp3"),
    swallow:  new Audio(SOUND_BASE + "swallow.mp3")
};

const COLORS = ['red', 'blue', 'yellow', 'green'];
const COLOR_MAP = { red: 1, blue: 2, yellow: 3, green: 4 };
const HEX_COLORS = { red: '#ff4d4d', blue: '#3399ff', yellow: '#f1c40f', green: '#2ecc71' };

let soundEnabled = true;
let gamePaused = true; 
let activeColors = ['red', 'blue'];
let finishedOrder = []; 
let consecutiveSixes = 0;

let state = { 
    turn: 1, 
    p1: [0,0], 
    p2: [0,0], 
    p3: [0,0],
    p4: [0,0],
    rolling: false, 
    lastRoll: 0, 
    currentX: 0, 
    currentY: 0,
    isBotRolling: false
};

// --- Init & UI Logic ---
window.onload = () => {
    updateDiceColor();
    syncPieceVisibility();
    setCheckboxesDisabled(false); 
    buildProgressRows();

    COLORS.forEach((color, idx) => {
        const pId = idx + 1;
        const grp = document.getElementById(`pieces-${color}`);
        if (!grp) return;
        const pieces = grp.querySelectorAll('.home-piece');
        pieces.forEach((piece, i) => {
            piece.dataset.pId = pId;
            piece.dataset.index = i;
            piece.addEventListener('click', () => {
                if (piece.dataset.activeIndex !== undefined && piece.dataset.activeIndex !== '') {
                    handleDarkRoomClick(pId, parseInt(piece.dataset.activeIndex, 10));
                } else {
                    handleDarkRoomClick(pId, i);
                }
            });
        });
    });

    COLORS.forEach(color => {
        const chk = document.getElementById(`chk-${color}`);
        if (chk) {
            chk.addEventListener('change', () => {
                updateActivePlayers();
                syncPieceVisibility();
                refreshProgress();
            });
        }
    });
};

function playSound(name) {
    if (!soundEnabled) return;
    const s = sounds[name];
    if (!s) return;
    try {
        s.currentTime = 0;
        s.play().catch(() => {});
    } catch (e) {}
}

function togglePlayPause() {
    if (gamePaused) {
        updateActivePlayers();
        if (activeColors.length < 2) {
            if(window.showMessage) showMessage("Cannot Start", "Please select at least 2 players.", true);
            return;
        }
        
        gamePaused = false;
        document.getElementById('play-pause-btn').innerText = "⏸";
        setCheckboxesDisabled(true);
        
        state.turn = COLOR_MAP[activeColors[0]];
        state.p1 = [0,0]; state.p2 = [0,0]; state.p3 = [0,0]; state.p4 = [0,0];
        finishedOrder = [];
        consecutiveSixes = 0;
        
        document.querySelectorAll('.goti').forEach(t => t.remove());
        clearGlow();
        updateDiceColor();
        syncUIHomePieces(); 
        refreshProgress();
        playSound('start'); 

        if(state.turn !== 1) {
            state.isBotRolling = true;
            setTimeout(rollDice, 350);
        }
    } else {
        gamePaused = true;
        document.getElementById('play-pause-btn').innerText = "▶";
        setCheckboxesDisabled(false); 
    }
}

// Full reset: stops everything and returns to the pre-game configuration screen.
function resetGame() {
    gamePaused = true;
    state.isBotRolling = false;
    state.rolling = false;
    state.lastRoll = 0;
    consecutiveSixes = 0;
    finishedOrder = [];

    document.getElementById('play-pause-btn').innerText = "▶";

    // Remove all tokens on the board
    document.querySelectorAll('.goti').forEach(t => t.remove());
    clearGlow();

    // Reset internal positions
    state.p1 = [0,0]; state.p2 = [0,0]; state.p3 = [0,0]; state.p4 = [0,0];
    state.turn = 1;

    // Restore checkbox interactivity (red stays locked checked)
    setCheckboxesDisabled(false);

    // Reset dice rotation display
    const dice = document.getElementById('dice');
    if (dice) {
        dice.style.transform = 'rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    }
    state.currentX = 0;
    state.currentY = 0;

    updateActivePlayers();
    syncPieceVisibility();
    syncUIHomePieces();
    updateDiceColor();
    refreshProgress();
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    document.getElementById('sound-btn').innerText = soundEnabled ? "🔊" : "🔇";
}

function setCheckboxesDisabled(disabled) {
    COLORS.forEach(color => {
        const chk = document.getElementById(`chk-${color}`);
        if (chk) {
            if (color === 'red') chk.disabled = true; 
            else chk.disabled = disabled;
        }
    });
}

function updateActivePlayers() {
    activeColors = COLORS.filter(c => document.getElementById(`chk-${c}`).checked);
}

function syncPieceVisibility() {
    COLORS.forEach(color => {
        const grp = document.getElementById(`pieces-${color}`);
        if (!grp) return;
        const isChecked = document.getElementById(`chk-${color}`).checked;
        if (isChecked) grp.classList.remove('hidden');
        else grp.classList.add('hidden');
    });
}

function syncUIHomePieces() {
    COLORS.forEach((color, idx) => {
        const pId = idx + 1;
        const grp = document.getElementById(`pieces-${color}`);
        if (!grp) return;
        const pieces = grp.querySelectorAll('.home-piece');

        const tokensInBase = [];
        state[`p${pId}`].forEach((pos, tokenIdx) => { if (pos === 0) tokensInBase.push(tokenIdx); });

        let baseCount = tokensInBase.length;

        pieces.forEach((piece, i) => {
            if (i < baseCount) {
                piece.style.visibility = 'visible';
                piece.style.opacity = '1';
                piece.style.transform = 'scale(1)';
                piece.dataset.tokenIndex = tokensInBase[i];
            } else {
                piece.style.visibility = 'hidden';
                piece.style.opacity = '0';
                piece.style.transform = 'scale(0.8)';
                delete piece.dataset.tokenIndex;
                delete piece.dataset.activeIndex;
                piece.classList.remove('can-move-dark');
            }
        });
    });
}

// ---------- PROGRESS UI ----------
function buildProgressRows() {
    const list = document.getElementById('progress-list');
    if (!list) return;
    list.innerHTML = '';
    COLORS.forEach(color => {
        const row = document.createElement('div');
        row.className = `progress-row ${color}-row`;
        row.id = `progress-${color}`;
        row.textContent = '0.0%';
        list.appendChild(row);
    });
}

function refreshProgress() {
    COLORS.forEach((color, idx) => {
        const pId = idx + 1;
        const row = document.getElementById(`progress-${color}`);
        if (!row) return;

        const isActive = document.getElementById(`chk-${color}`).checked;
        if (!isActive) {
            row.classList.add('dim');
        } else {
            row.classList.remove('dim');
        }

        const positions = state[`p${pId}`];
        // Sum of positions / (number of tokens * 100) -> percent complete
        const total = positions.reduce((a, b) => a + b, 0);
        const max = positions.length * 100;
        const pct = (total / max) * 100;
        row.textContent = pct.toFixed(1) + '%';
    });
}

// --- Rendering ---
function placeToken(playerId, index, square) {
    let el = document.getElementById(`p${playerId}-t${index}`);
    const board = document.getElementById('board');

    if(square === 0) {
        if (el) el.remove();
        return;
    }
    
    if (!el) {
        const colorName = COLORS[playerId - 1];
        el = document.createElement('div');
        el.className = `goti p${playerId}-goti`;
        el.id = `p${playerId}-t${index}`;
        el.style.backgroundColor = HEX_COLORS[colorName];
        el.style.boxShadow = `0 0 10px ${HEX_COLORS[colorName]}`;
        el.onclick = () => handleTokenClick(playerId, index);
        
        el.style.left = '115%';
        el.style.top = (25 + index * 10) + '%';
        
        board.appendChild(el);
        el.offsetHeight; 
    }

    let row = Math.floor((square - 1) / 10);
    let col = (square - 1) % 10;
    if (row % 2 !== 0) col = 9 - col;

    let offsetX = (playerId === 1 ? -1 : 1.5) + (index * 0.5);
    let offsetY = (index * 0.5);

    el.style.left = (col * 10 + 5 + offsetX) + '%';
    el.style.top = (95 - row * 10 + offsetY) + '%';
}

// --- Game Flow ---
function rollDice() {
    if(state.rolling || state.lastRoll > 0 || gamePaused) return;
    if(state.turn !== 1 && !state.isBotRolling) return;

    state.isBotRolling = false; 
    state.rolling = true;
    clearGlow();
    playSound('dice');

    state.lastRoll = Math.floor(Math.random() * 6) + 1;
    
    if (state.lastRoll === 6) {
        consecutiveSixes++;
    } else {
        consecutiveSixes = 0;
    }

    const rollMap = { 1:[0,0], 6:[0,180], 2:[0,-90], 5:[0,90], 3:[-90,0], 4:[90,0] };
    const [tX, tY] = rollMap[state.lastRoll];

    state.currentX = (Math.ceil(state.currentX / 360) * 360) + 1440 + tX;
    state.currentY = (Math.ceil(state.currentY / 360) * 360) + 1440 + tY;

    const dice = document.getElementById('dice');
    const wrapper = document.getElementById('dice-wrapper');
    dice.style.transform = `rotateX(${state.currentX}deg) rotateY(${state.currentY}deg) scale3d(1.1, 1.1, 1.1)`;
    
    wrapper.style.left = (Math.random() * 40 + 30) + '%';
    wrapper.style.top = (Math.random() * 40 + 30) + '%';

    setTimeout(() => {
        dice.style.transform = `rotateX(${state.currentX}deg) rotateY(${state.currentY}deg) scale3d(1, 1, 1)`;
        state.rolling = false;

        // Now the third 6 is visible on the dice — handle penalty here
        if (consecutiveSixes === 3) {
            consecutiveSixes = 0;
            // Give the player a brief moment to see the third 6, then pause + message
            setTimeout(() => punishThreeSixes(state.turn), 500);
            return;
        }

        evaluateMoves();
    }, 1300);
}

function punishThreeSixes(playerId) {
    // Pause the game while the message is showing
    gamePaused = true;
    state.isBotRolling = false;
    state.rolling = false;

    const pArr = state[`p${playerId}`];
    let maxPos = -1;
    let maxIdx = -1;
    
    pArr.forEach((pos, idx) => {
        if (pos > maxPos && pos > 0 && pos < 100) {
            maxPos = pos;
            maxIdx = idx;
        }
    });

    if (maxIdx !== -1) {
        state[`p${playerId}`][maxIdx] = 0;
        placeToken(playerId, maxIdx, 0);
        syncUIHomePieces();
        refreshProgress();
    }
    
    state.lastRoll = 0;

    const resume = () => {
        gamePaused = false;
        document.getElementById('play-pause-btn').innerText = "⏸";
        nextTurn();
    };

    if (window.showMessage) {
        showMessage("Penalty!", "Three 6s in a row! Most advanced piece sent back.", false, resume);
    } else {
        alert("Three 6s in a row! Most advanced piece sent back.");
        resume();
    }
}

function evaluateMoves() {
    const pId = state.turn;
    const pArr = state[`p${pId}`];
    let movableIndices = [];

    if (pArr.every(v => v === 100)) {
        state.lastRoll = 0;
        nextTurn();
        return;
    }

    pArr.forEach((pos, i) => {
        if (pos < 100) {
            const canBirth = (pos === 0 && state.lastRoll === 6);
            const canMove = (pos > 0 && pos + state.lastRoll <= 100);
            if (canBirth || canMove) movableIndices.push(i);
        }
    });

    let isNoRealChoice = false;
    if (movableIndices.length > 1) {
        const firstOutcome = (pArr[movableIndices[0]] === 0) ? 1 : pArr[movableIndices[0]] + state.lastRoll;
        isNoRealChoice = movableIndices.every(i => {
            const outcome = (pArr[i] === 0) ? 1 : pArr[i] + state.lastRoll;
            return outcome === firstOutcome;
        });
    }

    if (movableIndices.length === 0) {
        setTimeout(() => {
            state.lastRoll = 0;
            nextTurn();
        }, 400);
    } 
    else if (movableIndices.length === 1 || isNoRealChoice) {
        setTimeout(() => {
            handleTokenClick(pId, movableIndices[0], true);
        }, 400);
    } 
    else if (pId === 1) {
        let darkRoomIndices = [];
        let boardPieceIndices = [];

        movableIndices.forEach(i => {
            if (pArr[i] === 0) darkRoomIndices.push(i);
            else boardPieceIndices.push(i);
        });

        boardPieceIndices.forEach(i => {
            const el = document.getElementById(`p1-t${i}`);
            if(el) el.classList.add('can-move');
        });

        if (darkRoomIndices.length > 0) {
            const grp = document.getElementById(`pieces-red`);
            const pieces = grp.querySelectorAll('.home-piece');
            const movableSet = new Set(darkRoomIndices);

            pieces.forEach(piece => {
                const tokenIdx = piece.dataset.tokenIndex !== undefined
                    ? parseInt(piece.dataset.tokenIndex, 10)
                    : null;

                if (tokenIdx !== null && movableSet.has(tokenIdx) && piece.style.visibility === 'visible') {
                    piece.dataset.activeIndex = tokenIdx;
                    piece.classList.add('can-move-dark');
                }
            });
        }
    } 
    else {
        setTimeout(() => botChooseMove(pId, movableIndices), 300);
    }
}

function botChooseMove(pId, indices) {
    // Delegate decision to the strategic engine.
    let chosen = BotEngine.chooseMove(
        pId, state.lastRoll, state, activeColors, COLOR_MAP, SAFE_SQUARES, jumps
    );

    // Fallback: if engine returns null/invalid, use first movable index.
    if (chosen === null || !indices.includes(chosen)) {
        chosen = indices[0];
    }

    handleTokenClick(pId, chosen, true);
}

function isKill(currentPlayer, square) {
    if (SAFE_SQUARES.includes(square)) return false;
    let killed = false;
    for (let c of activeColors) {
        let otherId = COLOR_MAP[c];
        if (otherId !== currentPlayer) {
            if (state[`p${otherId}`].some(pos => pos === square)) killed = true;
        }
    }
    return killed;
}

function handleDarkRoomClick(pId, tokenIdx) {
    if (state.turn !== pId || gamePaused || state.rolling) return;
    if (!Number.isInteger(tokenIdx)) return;

    const colorName = COLORS[pId - 1];
    const grp = document.getElementById(`pieces-${colorName}`);
    if (!grp) return;
    const pieces = grp.querySelectorAll('.home-piece');

    let isClickable = false;
    pieces.forEach(p => {
        const tagged = p.dataset.activeIndex !== undefined
            ? parseInt(p.dataset.activeIndex, 10)
            : null;
        if (tagged === tokenIdx && p.classList.contains('can-move-dark')) {
            isClickable = true;
        }
    });

    if (!isClickable) return;

    handleTokenClick(pId, tokenIdx, true);
}

async function handleTokenClick(pId, i, isAuto = false) {
    let el = document.getElementById(`p${pId}-t${i}`);
    
    if(state.turn !== pId || state.rolling || gamePaused) return;
    if(!isAuto && el && !el.classList.contains('can-move')) return;
    
    clearGlow();
    
    state.rolling = true;
    let pos = state[`p${pId}`][i];
    let getBonusTurn = false;
    
    let target = (pos === 0) ? 1 : pos + state.lastRoll;
    let startVal = (pos === 0) ? 0 : pos;

    if (pos === 0) {
        state[`p${pId}`][i] = 1;
        placeToken(pId, i, 1);
        playSound('move');
        syncUIHomePieces(); 
        refreshProgress();
        await new Promise(r => setTimeout(r, 300)); 
    } else {
        for(let s = startVal + 1; s <= target; s++) {
            state[`p${pId}`][i] = s;
            placeToken(pId, i, s);
            playSound('move');
            refreshProgress();
            await new Promise(r => setTimeout(r, 250));
        }
    }

    let currentPos = state[`p${pId}`][i];
    if (jumps[currentPos] && jumps[currentPos] > currentPos) getBonusTurn = true; 

    if(jumps[currentPos]) {
        await new Promise(r => setTimeout(r, 500));
        state[`p${pId}`][i] = jumps[currentPos];
        placeToken(pId, i, state[`p${pId}`][i]);
        
        if (jumps[currentPos] > currentPos) playSound('home');
        else playSound('swallow');
        currentPos = state[`p${pId}`][i];
        refreshProgress();
    }

    let hasKilled = false;
    for (let c of activeColors) {
        let otherId = COLOR_MAP[c];
        if (otherId !== pId) {
            state[`p${otherId}`].forEach((oppPos, oppIdx) => {
                if (oppPos === currentPos && !SAFE_SQUARES.includes(currentPos)) {
                    state[`p${otherId}`][oppIdx] = 0;
                    placeToken(otherId, oppIdx, 0);
                    hasKilled = true;
                }
            });
        }
    }
    if (hasKilled) {
        getBonusTurn = true;
        playSound('kill');
        syncUIHomePieces(); 
        refreshProgress();
    }

    if (state[`p${pId}`][i] === 100) {
        getBonusTurn = true;
        playSound('home');
        
        if(state[`p${pId}`].every(v => v === 100)) {
            if (!finishedOrder.includes(pId)) {
                finishedOrder.push(pId);
                playSound('win');
                refreshProgress();
                checkGameOver();
                return;
            }
        }
    }

    let rolledSix = (state.lastRoll === 6);
    state.lastRoll = 0; 
    state.rolling = false; 

    if(rolledSix || getBonusTurn) {
        if(state.turn !== 1) {
            state.isBotRolling = true; 
            setTimeout(rollDice, 700);
        }
    } else {
        nextTurn();
    }
}

function nextTurn() {
    if (finishedOrder.length >= activeColors.length - 1) return; 

    let currentIndex = activeColors.findIndex(c => COLOR_MAP[c] === state.turn);
    let nextIndex = (currentIndex + 1) % activeColors.length;
    
    while (finishedOrder.includes(COLOR_MAP[activeColors[nextIndex]])) {
        nextIndex = (nextIndex + 1) % activeColors.length;
    }

    state.turn = COLOR_MAP[activeColors[nextIndex]];
    state.lastRoll = 0; 
    consecutiveSixes = 0;
    updateDiceColor(); 

    if(state.turn !== 1) {
        state.isBotRolling = true; 
        setTimeout(rollDice, 350);
    }
}

function checkGameOver() {
    if (finishedOrder.length >= activeColors.length - 1) {
        gamePaused = true;
        document.getElementById('play-pause-btn').innerText = "▶";
        
        let msg = "Final Rankings:\n";
        finishedOrder.forEach((pId, index) => {
            msg += `${index + 1}. ${COLORS[pId-1].toUpperCase()} Player\n`;
        });
        
        let lastColor = activeColors.find(c => !finishedOrder.includes(COLOR_MAP[c]));
        if (lastColor) msg += `${activeColors.length}. ${lastColor.toUpperCase()} Player`;

        playSound('gameover');

        if(window.showMessage) {
            showMessage("Game Over", msg, false, () => {
                location.reload(); 
            });
        } else {
            alert("Game Over\n" + msg);
            location.reload();
        }
    }
}

function clearGlow() { 
    document.querySelectorAll('.goti').forEach(g => g.classList.remove('can-move')); 
    document.querySelectorAll('.home-piece').forEach(g => {
        g.classList.remove('can-move-dark');
        delete g.dataset.activeIndex;
    }); 
}

function updateDiceColor() { 
    const colorName = COLORS[state.turn - 1];
    document.documentElement.style.setProperty('--active-dice-bg', HEX_COLORS[colorName]);
}