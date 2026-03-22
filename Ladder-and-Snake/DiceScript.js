const jumps = { 4:35, 15:33, 21:98, 31:69, 43:86, 70:92, 38:23, 39:1, 48:8, 84:68, 95:34, 99:6 };
let state = { 
    turn: 1, 
    p1: [0,0,0,0], // Changed to 4 tokens as per your createTokens loop
    p2: [0,0,0,0], 
    rolling: false, 
    lastRoll: 0, 
    currentX: 0, 
    currentY: 0,
    mode: 'local'
};

// --- UI Logic ---
setInterval(() => {
    const count = Math.floor(Math.random() * 5);
    const el = document.getElementById('online-count');
    if(el) el.innerText = count;
}, 5000);

function showOnlineScreen() {
    const count = parseInt(document.getElementById('online-count').innerText || "0");
    document.getElementById('options-screen').classList.add('hidden');
    document.getElementById('online-screen').classList.remove('hidden');
    const list = document.getElementById('requests-list');
    
    if(count > 0) {
        list.innerHTML = `<button class="btn" onclick="initGame('online')">Accept Request from Player_${Math.floor(Math.random()*1000)}</button>`;
    } else {
        list.innerHTML = "<p>No players online right now...</p>";
    }
}

function backToMenu() {
    document.getElementById('online-screen').classList.add('hidden');
    document.getElementById('options-screen').classList.remove('hidden');
}

function initGame(mode) {
    state.mode = mode;
    document.getElementById('options-screen').classList.add('hidden');
    document.getElementById('online-screen').classList.add('hidden');
    document.getElementById('game-container').classList.remove('hidden');
    createTokens();
    updateDiceColor();
}

function createTokens() {
    const board = document.getElementById('board');
    // Clear existing tokens if any
    document.querySelectorAll('.goti').forEach(t => t.remove());
    
    for(let p=1; p<=2; p++) {
        for(let i=0; i<4; i++) {
            let d = document.createElement('div');
            d.className = `goti p${p}-goti`;
            d.id = `p${p}-t${i}`;
            d.onclick = () => handleTokenClick(p, i);
            board.appendChild(d);
            placeToken(p, i, 0);
        }
    }
}

// --- Movement & Placement ---
function placeToken(player, index, square) {
    const el = document.getElementById(`p${player}-t${index}`);
    if(!el) return;

    if(square === 0) {
        el.style.left = player === 1 ? '-8%' : '108%';
        el.style.top = (25 + index * 10) + '%';
        return;
    }
    
    let row = Math.floor((square - 1) / 10);
    let col = (square - 1) % 10;
    if (row % 2 !== 0) col = 9 - col;

    // Offset logic for overlap
    let offsetX = (player === 1 ? -1 : 1.5) + (index * 0.5);
    let offsetY = (index * 0.5);

    el.style.left = (col * 10 + 5 + offsetX) + '%';
    el.style.top = (95 - row * 10 + offsetY) + '%';
}

// --- Game Logic ---
function rollDice() {
    if(state.rolling || state.lastRoll > 0) return;
    state.rolling = true;
    clearGlow();

    state.lastRoll = Math.floor(Math.random() * 6) + 1;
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
        highlightPossibleMoves();
    }, 1300);
}

async function highlightPossibleMoves() {
    const pArr = state[`p${state.turn}`];
    let movableIndices = [];
    let uniqueDestinations = new Set();

    pArr.forEach((pos, i) => {
        if (pos < 100) {
            const canBirth = (pos === 0 && state.lastRoll === 6);
            const canMove = (pos > 0 && pos + state.lastRoll <= 100);
            
            if (canBirth || canMove) {
                movableIndices.push(i);
                // Calculate where this specific token would land
                let destination = (pos === 0) ? 1 : pos + state.lastRoll;
                uniqueDestinations.add(destination);
            }
        }
    });

    if (movableIndices.length === 0) {
        setTimeout(switchTurn, 800);
    } 
    // FIXED: If all movable tokens are going to the same place, treat it as "No Choice"
    else if (uniqueDestinations.size === 1) {
        // Automatically pick the first token that can make this move
        const idx = movableIndices[0];
        const el = document.getElementById(`p${state.turn}-t${idx}`);
        el.classList.add('can-move');
        
        setTimeout(() => {
            handleTokenClick(state.turn, idx, true);
        }, 600);
    } 
    else {
        // Scenario: Multiple DIFFERENT destinations available
        movableIndices.forEach(i => {
            document.getElementById(`p${state.turn}-t${i}`).classList.add('can-move');
        });
    }
}

async function handleTokenClick(p, i, isAuto = false) {
    const el = document.getElementById(`p${p}-t${i}`);
    
    // Validation
    if(state.turn !== p || state.rolling) return;
    if(!isAuto && !el.classList.contains('can-move')) return;
    
    clearGlow();
    state.rolling = true;
    let pos = state[`p${p}`][i];
    let getBonusTurn = false;
    
    // 1. Calculate target and move step-by-step
    let target = (pos === 0) ? 1 : pos + state.lastRoll;
    let startVal = (pos === 0) ? 0 : pos;

    for(let s = startVal + 1; s <= target; s++) {
        state[`p${p}`][i] = s;
        placeToken(p, i, s);
        await new Promise(r => setTimeout(r, 250));
    }

    // 2. Ladder check (Upwards only)
    let currentPos = state[`p${p}`][i];
    if (jumps[currentPos] && jumps[currentPos] > currentPos) {
        getBonusTurn = true; 
    }

    // 3. Apply Jump (Snake or Ladder)
    if(jumps[currentPos]) {
        await new Promise(r => setTimeout(r, 500));
        state[`p${p}`][i] = jumps[currentPos];
        placeToken(p, i, state[`p${p}`][i]);
    }

    // 4. Collision check (Kill) - Silent
    if(checkCollision(p, state[`p${p}`][i])) {
        getBonusTurn = true;
    }

    // 5. Individual Token Victory check
    if (state[`p${p}`][i] === 100) {
        getBonusTurn = true;
        if(state[`p${p}`].every(v => v === 100)) {
            alert(`Player ${p} Wins the Game!`);
            location.reload();
            return;
        }
    }

    // Turn Logic
    let rolledSix = (state.lastRoll === 6);
    state.lastRoll = 0; 
    state.rolling = false;

    if(rolledSix || getBonusTurn) {
        updateDiceColor();
        // If it was an auto-move and we got a 6, the user might need to roll again immediately
    } else {
        switchTurn();
    }
}

function checkCollision(currentPlayer, square) {
    if(square === 1 || square === 100) return false;

    let hasKilled = false;
    const opponent = (currentPlayer === 1) ? 2 : 1;
    
    state[`p${opponent}`].forEach((pos, idx) => {
        if(pos === square) {
            state[`p${opponent}`][idx] = 0;
            placeToken(opponent, idx, 0);
            hasKilled = true; 
        }
    });
    return hasKilled;
}

function switchTurn() { 
    state.turn = state.turn === 1 ? 2 : 1; 
    state.lastRoll = 0; 
    updateDiceColor(); 
}

function clearGlow() { 
    document.querySelectorAll('.goti').forEach(g => g.classList.remove('can-move')); 
}

function updateDiceColor() { 
    const color = state.turn === 1 ? '#ffcccc' : '#cce6ff';
    document.documentElement.style.setProperty('--active-dice-bg', color);
}

function exitToMenu() {
    // Hide game, show options
    document.getElementById('game-container').classList.add('hidden');
    document.getElementById('options-screen').classList.remove('hidden');
    
    // Optional: Reset game state if you want a fresh start next time
    state.p1 = [0,0,0,0];
    state.p2 = [0,0,0,0];
    state.lastRoll = 0;
    state.rolling = false;
}

// Function to go back to the index.html in the parent folder
function goToParentFolder() {
    window.location.href = "../index.html";
}
