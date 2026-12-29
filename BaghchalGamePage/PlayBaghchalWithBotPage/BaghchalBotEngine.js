// BaghchalBotEngine.js
// Improved bot AI for both Tigers and Goats.
// - Exact 16-line topology
// - Capture is OPTIONAL for tigers (no mandatory capture)
// - Iterative deepening with time budget
// - Anti-suicide goat placement
// - Clean, non-overlapping evaluation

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

    const LINES0 = LINES.map(l => l.map(n => n - 1));

    // ---------- Move generation ----------
    function tigerMoves(board) {
        const moves = [];
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) {
                    moves.push({ from: i, to: j.to, over: j.over });
                }
            }
            for (const adj of (ADJ[i] || [])) {
                if (board[adj] === null) moves.push({ from: i, to: adj });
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

    // ---------- Helper analysis ----------
    function countTigerCaptures(board) {
        let c = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) c++;
            }
        }
        return c;
    }

    function threatenedGoatCount(board) {
        const s = new Set();
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) s.add(j.over);
            }
        }
        return s.size;
    }

    function tigerMobilityCount(board) {
        let m = 0, blocked = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            let tm = 0;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) tm++;
            }
            for (const adj of (ADJ[i] || [])) {
                if (board[adj] === null) tm++;
            }
            if (tm === 0) blocked++;
            m += tm;
        }
        return { mobility: m, blocked };
    }

    function bfsDist(from, maxDepth = 7) {
        const dist = new Array(25).fill(99);
        dist[from] = 0;
        const q = [from];
        let head = 0;
        while (head < q.length) {
            const cur = q[head++];
            if (dist[cur] >= maxDepth) continue;
            for (const nx of (ADJ[cur] || [])) {
                if (dist[nx] > dist[cur] + 1) {
                    dist[nx] = dist[cur] + 1;
                    q.push(nx);
                }
            }
        }
        return dist;
    }
    const DIST = [];
    for (let i = 0; i < 25; i++) DIST.push(bfsDist(i, 7));

    function enclosureScore(board) {
        let tigerSpacePenalty = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            const seen = new Set([i]);
            const q = [i];
            let freeCount = 0;
            while (q.length) {
                const cur = q.shift();
                for (const nx of (ADJ[cur] || [])) {
                    if (seen.has(nx)) continue;
                    if (board[nx] === 'G') continue;
                    seen.add(nx);
                    if (board[nx] === null) freeCount++;
                    q.push(nx);
                }
            }
            if (freeCount <= 2) tigerSpacePenalty += (3 - freeCount) * 500;
        }
        return tigerSpacePenalty;
    }

    function laneCoverage(board) {
        let uncoveredTigerLines = 0;
        for (const line of LINES0) {
            let hasT = false, hasG = false;
            for (const n of line) {
                if (board[n] === 'T') hasT = true;
                else if (board[n] === 'G') hasG = true;
            }
            if (hasT && !hasG) uncoveredTigerLines++;
        }
        return uncoveredTigerLines;
    }

    // ---------- Evaluation (positive = good for tigers) ----------
    function evaluate(board) {
        let tigers = 0, goats = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] === 'T') tigers++;
            else if (board[i] === 'G') goats++;
        }

        if (goats <= 15) return 1e6;

        const { mobility, blocked } = tigerMobilityCount(board);
        if (blocked === tigers) return -1e6;

        let score = 0;

        // 1. Kills
        score += (20 - goats) * 10000;

        // 2. Mobility & blocked
        score += mobility * 60;
        score -= blocked * 2500;

        // 3. Immediate capture opportunities (optional for tiger, still valuable)
        const caps = countTigerCaptures(board);
        score += caps * 1800;

        // 4. Tiger proximity to jump setups
        let proximityBonus = 0;
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            let best = 99;
            for (const j of JUMPS[i]) {
                if (board[j.over] === 'G' && board[j.to] === null) { best = 0; break; }
            }
            if (best === 0) { proximityBonus += 150; continue; }
            for (let g = 0; g < 25; g++) {
                if (board[g] !== 'G') continue;
                for (let s = 0; s < 25; s++) {
                    let isSetup = false;
                    for (const j of JUMPS[s]) {
                        if (j.over === g && board[j.to] === null && board[s] === null) { isSetup = true; break; }
                    }
                    if (isSetup) {
                        const d = DIST[i][s];
                        if (d < best) best = d;
                    }
                }
            }
            if (best < 99) proximityBonus += Math.max(0, 5 - best) * 50;
        }
        score += proximityBonus;

        // 5. Enclosure penalty
        score -= enclosureScore(board);

        // 6. Lane coverage
        score += laneCoverage(board) * 250;

        // 7. Corner safety
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            const r = Math.floor(i / 5), c = i % 5;
            const isCorner = (r === 0 || r === 4) && (c === 0 || c === 4);
            if (isCorner) {
                let exits = 0;
                for (const adj of (ADJ[i] || [])) {
                    if (board[adj] === null) exits++;
                }
                if (exits === 0) score -= 1500;
                else if (exits === 1) score -= 300;
            }
        }

        // 8. Goat safety
        const threatened = threatenedGoatCount(board);
        score -= (goats - threatened) * 40;

        // 9. Center preference for tigers
        for (let i = 0; i < 25; i++) {
            if (board[i] !== 'T') continue;
            const r = Math.floor(i / 5), c = i % 5;
            const cd = Math.abs(r - 2) + Math.abs(c - 2);
            score += (4 - cd) * 8;
        }

        return score;
    }

    function boardKey(board) {
        let s = '';
        for (let i = 0; i < 25; i++) {
            const v = board[i];
            s += v === 'T' ? 'T' : v === 'G' ? 'G' : '.';
        }
        return s;
    }

    // ---------- Minimax ----------
    function minimax(board, depth, alpha, beta, isTigerTurn, historySet) {
        const key = boardKey(board);
        if (historySet.has(key) && depth > 0) return 0;

        const evalScore = evaluate(board);
        if (depth === 0 || Math.abs(evalScore) >= 900000) return evalScore;

        historySet.add(key);
        let result;

        if (isTigerTurn) {
            const moves = tigerMoves(board);
            if (moves.length === 0) {
                historySet.delete(key);
                return -1e6;
            }
            // Order captures first for better pruning
            moves.sort((a, b) => (b.over !== undefined ? 1 : 0) - (a.over !== undefined ? 1 : 0));
            let maxEval = -Infinity;
            for (const move of moves) {
                const nb = applyMove(board, move, 'T');
                const evalVal = minimax(nb, depth - 1, alpha, beta, false, historySet);
                maxEval = Math.max(maxEval, evalVal);
                alpha = Math.max(alpha, evalVal);
                if (beta <= alpha) break;
            }
            result = maxEval;
        } else {
            const moves = goatMoves(board);
            if (moves.length === 0) {
                historySet.delete(key);
                return 1e6;
            }
            const threatened = new Set();
            for (let i = 0; i < 25; i++) {
                if (board[i] !== 'T') continue;
                for (const j of JUMPS[i]) {
                    if (board[j.over] === 'G' && board[j.to] === null) threatened.add(j.over);
                }
            }
            moves.sort((a, b) => {
                const aT = threatened.has(a.from) ? 2 : 0;
                const bT = threatened.has(b.from) ? 2 : 0;
                return bT - aT;
            });
            let minEval = Infinity;
            for (const move of moves) {
                const nb = applyMove(board, move, 'G');
                const evalVal = minimax(nb, depth - 1, alpha, beta, true, historySet);
                minEval = Math.min(minEval, evalVal);
                beta = Math.min(beta, evalVal);
                if (beta <= alpha) break;
            }
            result = minEval;
        }

        historySet.delete(key);
        return result;
    }

    // ---------- Iterative deepening ----------
    function iterativeDeepening(board, isTigerTurn, maxDepth, timeBudgetMs) {
        const start = performance.now();
        let bestMove = null;
        const historySet = new Set();

        let rootMoves = isTigerTurn ? tigerMoves(board) : goatMoves(board);
        if (rootMoves.length === 0) return null;

        if (isTigerTurn) {
            rootMoves.sort((a, b) => (b.over !== undefined ? 1 : 0) - (a.over !== undefined ? 1 : 0));
        } else {
            const threatened = new Set();
            for (let i = 0; i < 25; i++) {
                if (board[i] !== 'T') continue;
                for (const j of JUMPS[i]) {
                    if (board[j.over] === 'G' && board[j.to] === null) threatened.add(j.over);
                }
            }
            rootMoves.sort((a, b) => {
                const aT = threatened.has(a.from) ? 2 : 0;
                const bT = threatened.has(b.from) ? 2 : 0;
                return bT - aT;
            });
        }

        for (let depth = 1; depth <= maxDepth; depth++) {
            let alpha = -Infinity, beta = Infinity;
            let bestThisDepth = null;
            let bestValThisDepth = isTigerTurn ? -Infinity : Infinity;
            let aborted = false;

            for (const move of rootMoves) {
                const nb = applyMove(board, move, isTigerTurn ? 'T' : 'G');
                historySet.add(boardKey(board));
                const val = minimax(nb, depth - 1, alpha, beta, !isTigerTurn, historySet);
                historySet.delete(boardKey(board));

                if (isTigerTurn) {
                    if (val > bestValThisDepth) {
                        bestValThisDepth = val;
                        bestThisDepth = move;
                    }
                    alpha = Math.max(alpha, val);
                } else {
                    if (val < bestValThisDepth) {
                        bestValThisDepth = val;
                        bestThisDepth = move;
                    }
                    beta = Math.min(beta, val);
                }

                if (performance.now() - start > timeBudgetMs) {
                    aborted = true;
                    break;
                }
            }

            if (bestThisDepth) {
                bestMove = bestThisDepth;
                rootMoves = [bestThisDepth, ...rootMoves.filter(m => m !== bestThisDepth)];
            }
            if (aborted) break;
            if (Math.abs(bestValThisDepth) >= 900000) break;
        }
        return bestMove;
    }

    // ---------- Public API ----------
    function getBestTigerMove(board, timeBudgetMs = 500) {
        return iterativeDeepening(board, true, 8, timeBudgetMs);
    }

    function getBestGoatMove(board, timeBudgetMs = 500) {
        return iterativeDeepening(board, false, 8, timeBudgetMs);
    }

    function getBestGoatPlacement(board, timeBudgetMs = 700) {
        const emptyNodes = [];
        for (let i = 0; i < 25; i++) if (board[i] === null) emptyNodes.push(i);
        if (emptyNodes.length === 0) return -1;

        const safeCandidates = [];
        const unsafeCandidates = [];

        for (const node of emptyNodes) {
            const nb = board.slice();
            nb[node] = 'G';
            const caps = countTigerCaptures(nb);
            if (caps === 0) safeCandidates.push(node);
            else unsafeCandidates.push({ node, caps });
        }

        let candidates;
        if (safeCandidates.length > 0) {
            candidates = safeCandidates;
        } else {
            unsafeCandidates.sort((a, b) => a.caps - b.caps);
            candidates = unsafeCandidates.map(x => x.node);
        }

        if (candidates.length === 1) return candidates[0];

        const start = performance.now();
        const historySet = new Set();
        let bestNode = candidates[0];
        let bestVal = Infinity;

        for (let depth = 1; depth <= 5; depth++) {
            let bestThisDepth = null;
            let bestValThisDepth = Infinity;
            let aborted = false;

            for (const node of candidates) {
                if (performance.now() - start > timeBudgetMs) { aborted = true; break; }
                const nb = board.slice();
                nb[node] = 'G';
                historySet.add(boardKey(board));
                const val = minimax(nb, depth - 1, -Infinity, Infinity, true, historySet);
                historySet.delete(boardKey(board));

                if (val < bestValThisDepth) {
                    bestValThisDepth = val;
                    bestThisDepth = node;
                }
            }
            if (bestThisDepth !== null) {
                bestNode = bestThisDepth;
                bestVal = bestValThisDepth;
            }
            if (aborted) break;
            if (Math.abs(bestVal) >= 900000) break;
        }
        return bestNode;
    }

    return {
        getBestTigerMove,
        getBestGoatMove,
        getBestGoatPlacement,
        ADJ, JUMPS, LINES,
        evaluate,
        tigerMoves, goatMoves,
        countTigerCaptures
    };
})();