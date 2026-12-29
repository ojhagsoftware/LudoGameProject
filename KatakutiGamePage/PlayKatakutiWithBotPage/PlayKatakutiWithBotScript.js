// ---------- SOUND ENGINE (Merged) ----------
const SoundEngine = (function() {
    const sounds = {
        roll: new Audio('../../Sound/dice-roll.mp3'),
        move: new Audio('../../Sound/move.mp3'),
        kill: new Audio('../../Sound/kill.mp3'),
        penalty: new Audio('../../Sound/penalty.mp3'),
        win: new Audio('../../Sound/win.mp3'),
        start: new Audio('../../Sound/start.mp3'),
        home: new Audio('../../Sound/home.mp3')
    };

    sounds.roll.volume = 0.5;
    sounds.move.volume = 0.4;
    sounds.kill.volume = 0.7;
    sounds.penalty.volume = 0.8;
    sounds.win.volume = 0.8;
    sounds.start.volume = 0.6;
    sounds.home.volume = 0.7;

    let isMuted = false;

    function play(name) {
        if (isMuted) return;
        if (!sounds[name]) return;
        sounds[name].currentTime = 0;
        sounds[name].play().catch(e => {});
    }

    function toggleMute() {
        isMuted = !isMuted;
        return isMuted;
    }

    return { play, toggleMute };
})();


// ---------- GAME DATA ----------
const PLAYERS = {
    1: { name: 'Red',    color: '#ff4d4d', isBot: false },
    2: { name: 'Blue',   color: '#3399ff', isBot: true  },
    3: { name: 'Yellow', color: '#ffd633', isBot: true  },
    4: { name: 'Green',  color: '#33cc66', isBot: true  }
};

// Safe zones (Stars + Start points)
const STARS = [24, 37, 92, 103, 123, 134, 189, 202];

const PATHS = {
    1: [92, 93, 94, 95, 96, 82, 67, 52, 37, 22, 7, 8, 9, 24, 39, 54, 69, 84, 100, 101, 102, 103, 104, 105, 120, 135, 134, 133, 132, 131, 130, 144, 159, 174, 189, 204, 219, 218, 217, 202, 187, 172, 157, 142, 126, 125, 124, 123, 122, 121, 106, 107, 108, 109, 110, 111, 112],
    2: [24, 39, 54, 69, 84, 100, 101, 102, 103, 104, 105, 120, 135, 134, 133, 132, 131, 130, 144, 159, 174, 189, 204, 219, 218, 217, 202, 187, 172, 157, 142, 126, 125, 124, 123, 122, 121, 106, 91, 92, 93, 94, 95, 96, 82, 67, 52, 37, 22, 7, 8, 23, 38, 53, 68, 83, 98],
    3: [134, 133, 132, 131, 130, 144, 159, 174, 189, 204, 219, 218, 217, 202, 187, 172, 157, 142, 126, 125, 124, 123, 122, 121, 106, 91, 92, 93, 94, 95, 96, 82, 67, 52, 37, 22, 7, 8, 9, 24, 39, 54, 69, 84, 100, 101, 102, 103, 104, 105, 120, 119, 118, 117, 116, 115, 114],
    4: [202, 187, 172, 157, 142, 126, 125, 124, 123, 122, 121, 106, 91, 92, 93, 94, 95, 96, 82, 67, 52, 37, 22, 7, 8, 9, 24, 39, 54, 69, 84, 100, 101, 102, 103, 104, 105, 120, 135, 134, 133, 132, 131, 130, 144, 159, 174, 189, 204, 219, 218, 203, 188, 173, 158, 143, 128]
};

let state = {
    activeOrder: [1],
    turnIndex: 0,
    tokens: { 1: [-1, -1, -1, -1] },
    rolling: false,
    lastRoll: 0,
    consecutiveSixes: 0,
    currentX: 0,
    currentY: 0,
    gameOver: false,
    started: false,
    finishedPlayers: [],   // ids of players who completed all 4 tokens
    ranking: []            // ordered ids of finished players
};

document.addEventListener("DOMContentLoaded", () => {
    createTokens();
});

// ---------- Game Control ----------
function startGame() {
    const ids = [1];
    if (document.getElementById('chk-blue').checked)   ids.push(2);
    if (document.getElementById('chk-yellow').checked) ids.push(3);
    if (document.getElementById('chk-green').checked)  ids.push(4);

    if (ids.length < 2) {
        showMessage("Selection Error", "Select at least one bot to play against.", true);
        return;
    }

    state.activeOrder = ids;
    state.turnIndex = 0;
    state.tokens = {};
    ids.forEach(id => state.tokens[id] = [-1, -1, -1, -1]);
    state.lastRoll = 0;
    state.consecutiveSixes = 0;
    state.rolling = false;
    state.gameOver = false;
    state.started = true;
    state.finishedPlayers = [];
    state.ranking = [];

    document.querySelectorAll('.ps-box input').forEach(cb => cb.disabled = true);
    document.getElementById('start-btn').classList.add('hidden');
    document.getElementById('reset-btn').classList.remove('hidden');

    document.getElementById('progress-panel').classList.remove('hidden');
    [1, 2, 3, 4].forEach(id => {
        const el = document.getElementById(`prog-${id}`);
        if (ids.includes(id)) {
            el.classList.remove('hidden');
            el.classList.add(`p${id}-bg`);
        } else {
            el.classList.add('hidden');
        }
    });

    document.getElementById('board-lock').style.display = 'none';

    createTokens();
    updateDiceColor();
    updateProgress();
    SoundEngine.play('start');
    maybeRunBotTurn();
}

function resetGame() {
    state.started = false;
    state.gameOver = false;
    state.rolling = false;
    state.lastRoll = 0;
    state.consecutiveSixes = 0;
    state.activeOrder = [1];
    state.tokens = { 1: [-1, -1, -1, -1] };
    state.finishedPlayers = [];
    state.ranking = [];

    document.querySelectorAll('.ps-box input').forEach(cb => {
        cb.disabled = false;
        if (cb.id === 'chk-red') cb.disabled = true;
    });
    document.getElementById('reset-btn').classList.add('hidden');
    document.getElementById('start-btn').classList.remove('hidden');
    document.getElementById('board-lock').style.display = 'block';
    document.getElementById('progress-panel').classList.add('hidden');

    document.getElementById('dice-wrapper').style.left = '50%';
    document.getElementById('dice-wrapper').style.top = '50%';

    createTokens();
    updateDiceColor();
}

function toggleMute() {
    const isMuted = SoundEngine.toggleMute();
    const btn = document.getElementById('mute-btn');

    if (isMuted) {
        btn.innerText = '🔇';
        btn.classList.add('muted');
    } else {
        btn.innerText = '🔊';
        btn.classList.remove('muted');
    }
}

function createTokens() {
    const board = document.getElementById('board');
    document.querySelectorAll('.goti').forEach(t => t.remove());

    state.activeOrder.forEach(playerId => {
        for (let i = 0; i < 4; i++) {
            const d = document.createElement('div');
            d.className = `goti p${playerId}-goti`;
            d.id = `p${playerId}-t${i}`;
            d.onclick = () => handleTokenClick(playerId, i);
            board.appendChild(d);
            placeToken(playerId, i, -1);
        }
    });
}

function getCurrentPlayer() {
    return state.activeOrder[state.turnIndex];
}

// ---------- Grid Mapping (15x15) ----------
function getGridCoords(squareNum, player, tokenIdx, pathIdx) {
    if (squareNum === -1) {
        const baseSquares = {
            1: [17, 20, 62, 65],
            2: [26, 29, 71, 74],
            3: [161, 164, 206, 209],
            4: [152, 155, 197, 200]
        };
        squareNum = baseSquares[player][tokenIdx];
    }

    const row = Math.floor((squareNum - 1) / 15);
    const col = (squareNum - 1) % 15;

    let leftPct = ((col + 0.5) / 15) * 100;
    let topPct = ((row + 0.5) / 15) * 100;

    if (pathIdx !== undefined && pathIdx >= 0) {
        const offsetX = (tokenIdx % 2) * 0.8 - 0.4;
        const offsetY = Math.floor(tokenIdx / 2) * 0.8 - 0.4;
        leftPct += offsetX;
        topPct += offsetY;
    }

    return [leftPct, topPct];
}

function placeToken(player, index, pathIdx) {
    const el = document.getElementById(`p${player}-t${index}`);
    if (!el) return;

    let squareNum = -1;
    if (pathIdx >= 0) {
        squareNum = PATHS[player][pathIdx];
    }

    const [left, top] = getGridCoords(squareNum, player, index, pathIdx);
    el.style.left = `${left}%`;
    el.style.top  = `${top}%`;

    updateProgress();
}

function updateProgress() {
    state.activeOrder.forEach(id => {
        const arr = state.tokens[id];
        let totalProgress = 0;

        arr.forEach(pathIdx => {
            if (pathIdx >= 0) {
                totalProgress += (pathIdx + 1);
            }
        });

        const percent = ((totalProgress / 228) * 100).toFixed(1);
        const el = document.getElementById(`prog-${id}`);
        if (el) {
            el.innerText = `${percent}%`;
        }
    });
}

// ---------- Dice ----------
function rollDice() {
    if (!state.started || state.gameOver || state.rolling || state.lastRoll > 0) return;
    const cp = getCurrentPlayer();
    if (!cp || PLAYERS[cp].isBot) return;
    if (state.finishedPlayers.includes(cp)) return;

    state.rolling = true;
    clearGlow();
    animateDice();
}

function animateDice() {
    SoundEngine.play('roll');
    state.lastRoll = Math.floor(Math.random() * 6) + 1;
    const rollMap = { 1:[0,0], 6:[90,0], 2:[0,-90], 5:[0,90], 3:[-90,0], 4:[0,180] };
    const [tX, tY] = rollMap[state.lastRoll];

    state.currentX = (Math.ceil(state.currentX / 360) * 360) + 1440 + tX;
    state.currentY = (Math.ceil(state.currentY / 360) * 360) + 1440 + tY;

    const dice = document.getElementById('dice');
    const wrapper = document.getElementById('dice-wrapper');
    dice.style.transform = `rotateX(${state.currentX}deg) rotateY(${state.currentY}deg) scale3d(1.1, 1.1, 1.1)`;
    wrapper.style.left = (Math.random() * 40 + 30) + '%';
    wrapper.style.top  = (Math.random() * 40 + 30) + '%';

    setTimeout(() => {
        dice.style.transform = `rotateX(${state.currentX}deg) rotateY(${state.currentY}deg) scale3d(1, 1, 1)`;
        state.rolling = false;

        if (state.lastRoll === 6) {
            state.consecutiveSixes++;
            if (state.consecutiveSixes === 3) {
                executeThreeSixesPenalty();
                return;
            }
        } else {
            state.consecutiveSixes = 0;
        }

        highlightPossibleMoves();
    }, 1300);
}

async function executeThreeSixesPenalty() {
    const playerId = getCurrentPlayer();
    const arr = state.tokens[playerId];
    let furthestIdx = -1;
    let maxPath = -2;

    arr.forEach((pathIdx, i) => {
        if (pathIdx > maxPath) {
            maxPath = pathIdx;
            furthestIdx = i;
        }
    });

    if (maxPath > -1) {
        arr[furthestIdx] = -1;
        placeToken(playerId, furthestIdx, -1);
        SoundEngine.play('penalty');
        showMessage("Penalty!", `${PLAYERS[playerId].name} rolled three 6s in a row. The furthest piece is sent back to base!`, true);
        await new Promise(r => setTimeout(r, 1500));
    }

    state.consecutiveSixes = 0;
    state.lastRoll = 0;
    advanceTurn();
}

// ---------- Turn / Move Logic ----------
function getMovableMoves(playerId) {
    const arr = state.tokens[playerId];
    const result = [];
    arr.forEach((pathIdx, i) => {
        if (pathIdx >= 56) return;

        if (pathIdx === -1 && state.lastRoll === 6) {
            result.push({ index: i, destination: 0 });
        } else if (pathIdx >= 0) {
            let dest = pathIdx + state.lastRoll;
            if (dest <= 56) {
                result.push({ index: i, destination: dest });
            }
        }
    });
    return result;
}

async function highlightPossibleMoves() {
    const playerId = getCurrentPlayer();
    if (!playerId) return;
    if (state.finishedPlayers.includes(playerId)) { advanceTurn(); return; }

    const moves = getMovableMoves(playerId);

    if (moves.length === 0) {
        setTimeout(advanceTurn, 800);
        return;
    }

    const uniqueDests = new Set(moves.map(m => m.destination));

    if (uniqueDests.size === 1) {
        const idx = moves[0].index;
        document.getElementById(`p${playerId}-t${idx}`).classList.add('can-move');
        setTimeout(() => handleTokenClick(playerId, idx, true), 600);
        return;
    }

    if (PLAYERS[playerId].isBot) {
        const best = BotEngine.getBestMove(playerId, moves, state, PATHS, STARS);
        setTimeout(() => handleTokenClick(playerId, best.index, true), 600);
        return;
    }

    moves.forEach(m => {
        document.getElementById(`p${playerId}-t${m.index}`).classList.add('can-move');
    });
}

async function handleTokenClick(playerId, tokenIndex, isAuto = false) {
    if (!state.started || state.gameOver) return;
    if (playerId !== getCurrentPlayer() || state.rolling) return;
    if (state.finishedPlayers.includes(playerId)) return;

    const el = document.getElementById(`p${playerId}-t${tokenIndex}`);
    if (!isAuto && !el.classList.contains('can-move')) return;

    clearGlow();
    state.rolling = true;

    const arr = state.tokens[playerId];
    const currentPathIdx = arr[tokenIndex];
    let getBonusTurn = false;

    const targetPathIdx = (currentPathIdx === -1) ? 0 : currentPathIdx + state.lastRoll;

    for (let s = currentPathIdx + 1; s <= targetPathIdx; s++) {
        arr[tokenIndex] = s;
        placeToken(playerId, tokenIndex, s);
        SoundEngine.play('move');
        await new Promise(r => setTimeout(r, 250));
    }

    if (checkCollision(playerId, arr[tokenIndex])) getBonusTurn = true;

    // ---------- Player completion check ----------
    if (arr[tokenIndex] === 56) {
        getBonusTurn = true;
        SoundEngine.play('home');

        const allHome = arr.every(v => v === 56);
        if (allHome) {
            // Register this player as finished (only once)
            if (!state.finishedPlayers.includes(playerId)) {
                state.finishedPlayers.push(playerId);
                state.ranking.push(playerId);

                const place = state.ranking.length;
                const placeLabel = place === 1 ? '1st' : place === 2 ? '2nd' : place === 3 ? '3rd' : place + 'th';

                const remaining = state.activeOrder.filter(p => !state.finishedPlayers.includes(p));

                // Reset turn state BEFORE any branching
                state.lastRoll = 0;
                state.consecutiveSixes = 0;
                state.rolling = false;

                if (remaining.length <= 1) {
                    // ---- GAME OVER ----
                    if (remaining.length === 1) {
                        state.ranking.push(remaining[0]);
                    }
                    state.gameOver = true;
                    SoundEngine.play('win');

                    const rankText = state.ranking.map((p, i) => {
                        const lbl = i === 0 ? '🥇 1st' : i === 1 ? '🥈 2nd' : i === 2 ? '🥉 3rd' : (i + 1) + 'th';
                        return `${lbl}: ${PLAYERS[p].name}`;
                    }).join('<br>');

                    showMessage("Game Over!", `Final Ranking:<br><br>${rankText}`, false, () => {
                        resetGame();
                    });
                    return;
                }

                // ---- CONTINUE: more players remain ----
                SoundEngine.play('win');
                showMessage(
                    "Player Finished!",
                    `${PLAYERS[playerId].name} finished in ${placeLabel} place!<br>The game continues with the remaining players.`,
                    true
                );
                // Continue with next unfinished player
                advanceTurn();
                return;
            }
        }
    }
    // ----------------------------------------

    const rolledSix = (state.lastRoll === 6);
    if (!rolledSix) {
        state.consecutiveSixes = 0;
    }

    state.lastRoll = 0;
    state.rolling = false;

    if (rolledSix || getBonusTurn) {
        updateDiceColor();
        maybeRunBotTurn();
    } else {
        advanceTurn();
    }
}

function checkCollision(currentPlayer, currentPathIdx) {
    if (currentPathIdx === 0 || currentPathIdx === 56) return false;

    let hasKilled = false;
    const currentSquareNum = PATHS[currentPlayer][currentPathIdx];

    if (STARS.includes(currentSquareNum)) {
        return false;
    }

    state.activeOrder.forEach(op => {
        if (op === currentPlayer) return;
        state.tokens[op].forEach((opPathIdx, idx) => {
            if (opPathIdx >= 0) {
                const opSquareNum = PATHS[op][opPathIdx];
                if (opSquareNum === currentSquareNum && !STARS.includes(opSquareNum)) {
                    state.tokens[op][idx] = -1;
                    placeToken(op, idx, -1);
                    SoundEngine.play('kill');
                    hasKilled = true;
                }
            }
        });
    });
    return hasKilled;
}

// ---------- Turn management: skip finished players ----------
function advanceTurn() {
    state.lastRoll = 0;
    state.consecutiveSixes = 0;

    const total = state.activeOrder.length;
    if (total === 0) return;

    let nextIndex = (state.turnIndex + 1) % total;
    let guard = 0;
    while (state.finishedPlayers.includes(state.activeOrder[nextIndex]) && guard < total) {
        nextIndex = (nextIndex + 1) % total;
        guard++;
    }

    // If every player is finished, end the game
    if (guard >= total) {
        state.gameOver = true;
        return;
    }

    state.turnIndex = nextIndex;
    updateDiceColor();
    maybeRunBotTurn();
}

function maybeRunBotTurn() {
    if (!state.started || state.gameOver) return;
    const current = getCurrentPlayer();
    if (!current) return;

    // Skip finished players defensively
    if (state.finishedPlayers.includes(current)) {
        advanceTurn();
        return;
    }

    if (PLAYERS[current].isBot) {
        setTimeout(() => {
            if (state.gameOver || state.lastRoll > 0 || state.rolling) return;
            const cp = getCurrentPlayer();
            if (!cp || state.finishedPlayers.includes(cp)) return;
            state.rolling = true;
            clearGlow();
            animateDice();
        }, 900);
    }
}

function clearGlow() {
    document.querySelectorAll('.goti').forEach(g => g.classList.remove('can-move'));
}

function updateDiceColor() {
    if (!state.activeOrder.length) return;
    let current = getCurrentPlayer();
    if (!current || state.finishedPlayers.includes(current)) {
        const unfinished = state.activeOrder.find(p => !state.finishedPlayers.includes(p));
        if (unfinished) current = unfinished;
    }
    if (current) {
        document.documentElement.style.setProperty('--active-dice-bg', PLAYERS[current].color);
    }
}