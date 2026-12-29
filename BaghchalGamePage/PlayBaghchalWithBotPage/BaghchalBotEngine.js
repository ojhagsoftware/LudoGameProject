// BaghchalBotEngine.js
// Smart bot AI using minimax with alpha-beta.
// Board topology follows the exact 16 lines provided by the user.

const BotEngine = (() => {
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

    function tigerMoves(board) {
        const moves = [];
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const adj of (ADJ[i] || [])) {
                if (board[adj] === null) moves.push({ from: i, to: adj });
            }
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) {
                    moves.push({ from: i, to: j.to, over: j.over });
                }
            }
        }
        return moves;
    }

    function goatMoves(board) {
        const moves = [];
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'G') continue;
            for (const adj of (ADJ[i] || [])) {
                if (board[adj] === null) moves.push({ from: i, to: adj });
            }
        }
        return moves;
    }

    function applyMove(board, move, player) {
        const nb = board.slice();
        if (move.over !== undefined) nb[move.over] = null;
        nb[move.to] = player;
        nb[move.from] = null;
        return nb;
    }

    function tigerEnclosureScore(board) {
        let blockedTigers = 0, totalMobility = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            let moves = 0;
            for (const adj of (ADJ[i] || [])) if (board[adj] === null) moves++;
            for (const j of JUMPS[i]) if (board[j.over] === 'G' && board[j.to] === null) moves += 2;
            if (moves === 0) blockedTigers++;
            totalMobility += moves;
        }
        return { blockedTigers, totalMobility };
    }

    function immediateThreats(board) {
        let threats = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) threats++;
            }
        }
        return threats;
    }

    function safeGoats(board) {
        let total = 0;
        for (let i = 0; i < 25; i++) if (board[i] === 'G') total++;
        const threatenedSet = new Set();
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) threatenedSet.add(j.over);
            }
        }
        return total - threatenedSet.size;
    }

    function goatStructuralScore(board) {
        let score = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== null) continue;
            let goatNeighbors = 0, tigerNeighbors = 0;
            for (const adj of (ADJ[i] || [])) {
                if (board[adj] === 'G') goatNeighbors++;
                else if (board[adj] === 'T') tigerNeighbors++;
            }
            score += goatNeighbors * 2 - tigerNeighbors * 3;
        }
        return score;
    }

    function evaluate(board) {
        let tigers = 0, goats = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] === 'T') tigers++;
            else if (board[i] === 'G') goats++;
        }
        if (goats <= 15) return 100000;
        const { blockedTigers, totalMobility } = tigerEnclosureScore(board);
        if (blockedTigers === tigers) return -100000;

        let score = 0;
        score += (20 - goats) * 400;
        score += totalMobility * 30;
        score -= blockedTigers * 800;
        score += immediateThreats(board) * 300;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            let moves = 0;
            for (const adj of (ADJ[i] || [])) if (board[adj] === null) moves++;
            for (const j of JUMPS[i]) if (board[j.over] === 'G' && board[j.to] === null) moves += 2;
            if (moves === 0) score -= 2000;
            else if (moves === 1) score -= 200;
            score += moves * 15;
        }
        score -= goatStructuralScore(board) * 15;
        score -= safeGoats(board) * 30;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            const r = Math.floor(i / 5), c = i % 5;
            const centerDist = Math.abs(r - 2) + Math.abs(c - 2);
            score += (4 - centerDist) * 10;
        }
        return score;
    }

    function isGoatThreatened(board, node) {
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const j of JUMPS[i]) {
                if (j.over === node && board[j.to] === null) return true;
            }
        }
        return false;
    }

    function minimax(board, depth, alpha, beta, isTigerTurn) {
        const evalScore = evaluate(board);
        if (depth === 0 || Math.abs(evalScore) >= 99000) return evalScore;

        if (isTigerTurn) {
            const moves = tigerMoves(board);
            if (moves.length === 0) return -100000;
            moves.sort((a, b) => ((a.over !== undefined) === (b.over !== undefined)) ? 0 : (a.over !== undefined ? -1 : 1));
            let maxEval = -Infinity;
            for (const move of moves) {
                const nb = applyMove(board, move, 'T');
                const evalVal = minimax(nb, depth - 1, alpha, beta, false);
                maxEval = Math.max(maxEval, evalVal);
                alpha = Math.max(alpha, evalVal);
                if (beta <= alpha) break;
            }
            return maxEval;
        } else {
            const moves = goatMoves(board);
            if (moves.length === 0) return 100000;
            moves.sort((a, b) => {
                const aT = isGoatThreatened(board, a.from) ? -1 : 0;
                const bT = isGoatThreatened(board, b.from) ? -1 : 0;
                return aT - bT;
            });
            let minEval = Infinity;
            for (const move of moves) {
                const nb = applyMove(board, move, 'G');
                const evalVal = minimax(nb, depth - 1, alpha, beta, true);
                minEval = Math.min(minEval, evalVal);
                beta = Math.min(beta, evalVal);
                if (beta <= alpha) break;
            }
            return minEval;
        }
    }

    function getBestTigerMove(board, depth = 4) {
        let moves = tigerMoves(board);
        if (moves.length === 0) return null;
        const captures = moves.filter(m => m.over !== undefined).sort(() => Math.random() - 0.5);
        const nonCaptures = moves.filter(m => m.over === undefined).sort(() => Math.random() - 0.5);
        const all = [...captures, ...nonCaptures];
        let bestMove = null, bestVal = -Infinity, alpha = -Infinity, beta = Infinity;
        for (const move of all) {
            const nb = applyMove(board, move, 'T');
            const val = minimax(nb, depth - 1, alpha, beta, false);
            if (val > bestVal) { bestVal = val; bestMove = move; }
            alpha = Math.max(alpha, val);
        }
        return bestMove;
    }

    function getBestGoatMove(board, depth = 4) {
        let moves = goatMoves(board);
        if (moves.length === 0) return null;
        const shuffled = moves.sort((a, b) => {
            const aT = isGoatThreatened(board, a.from) ? -1 : 0;
            const bT = isGoatThreatened(board, b.from) ? -1 : 0;
            if (aT !== bT) return aT - bT;
            return Math.random() - 0.5;
        });
        let bestMove = null, bestVal = Infinity, alpha = -Infinity, beta = Infinity;
        for (const move of shuffled) {
            const nb = applyMove(board, move, 'G');
            const val = minimax(nb, depth - 1, alpha, beta, true);
            if (val < bestVal) { bestVal = val; bestMove = move; }
            beta = Math.min(beta, val);
        }
        return bestMove;
    }

    function getBestGoatPlacement(board, depth = 2) {
        const emptyNodes = [];
        for (let i = 0; i < 25; i++) if (board[i] === null) emptyNodes.push(i);
        if (emptyNodes.length === 0) return -1;
        let bestNode = emptyNodes[0], bestVal = Infinity;
        const candidates = emptyNodes.slice(0, 12);
        for (const node of candidates) {
            const nb = board.slice();
            nb[node] = 'G';
            const val = minimax(nb, depth, -Infinity, Infinity, true);
            if (val < bestVal) { bestVal = val; bestNode = node; }
        }
        return bestNode;
    }

    return {
        getBestTigerMove, getBestGoatMove, getBestGoatPlacement,
        ADJ, JUMPS, evaluate, tigerMoves, goatMoves, LINES
    };
})();