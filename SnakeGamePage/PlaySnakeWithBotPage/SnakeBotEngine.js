// ============================================================
// BotEngine.js — Strategic move chooser for Ludo-Snake bots
// ============================================================

const BotEngine = (() => {

    // -------------------- Tunable weights --------------------
    const W = {
        // Positive incentives
        LADDER_BONUS:            60,   // base of ladder
        LADDER_PER_STEP:         3,    // extra per square climbed
        KILL_BONUS:              150,  // landing on enemy (non-safe)
        ADVANCE_WEIGHT:          1.0,  // raw forward progress
        BIRTH_BONUS:             25,   // moving a new token out (alternative future)
        CHASE_BONUS:             12,   // closing distance to nearest enemy ahead
        WAIT_LADDER_READY:       40,   // holding on a square just before a ladder
        SAFE_SQUARE_BONUS:       20,   // landing on a safe square

        // Negative penalties
        SNAKE_PENALTY_BASE:      120,  // any snake mouth
        SNAKE_PER_STEP:          6,    // extra per square swallowed
        DANGER_BEHIND_PENALTY:   80,   // enemy right behind destination
        DANGER_NEAR_PENALTY:     40,   // enemy 2-3 squares behind destination
        LEADER_EXPOSURE:         5     // per unit of distance the leader is ahead
    };

    // -------------------- Helpers --------------------
    function isSnake(v) { return jumps[v] && jumps[v] < v; }
    function isLadder(v) { return jumps[v] && jumps[v] > v; }

    // Returns array of {color, pId, pos} for all enemy tokens
    function enemyTokens(pId, activeColors, state, COLOR_MAP) {
        const out = [];
        for (const c of activeColors) {
            const oId = COLOR_MAP[c];
            if (oId === pId) continue;
            state[`p${oId}`].forEach((pos, idx) => {
                if (pos > 0 && pos < 100) out.push({ pId: oId, pos, idx });
            });
        }
        return out;
    }

    // Nearest enemy *behind* square (within 6), returns distance or Infinity
    function nearestEnemyBehind(square, enemies) {
        let best = Infinity;
        for (const e of enemies) {
            if (e.pos < square) {
                const d = square - e.pos;
                if (d <= 6 && d < best) best = d;
            }
        }
        return best;
    }

    // Nearest enemy *ahead* of square (within 6), returns distance or Infinity
    function nearestEnemyAhead(square, enemies) {
        let best = Infinity;
        for (const e of enemies) {
            if (e.pos > square) {
                const d = e.pos - square;
                if (d <= 6 && d < best) best = d;
            }
        }
        return best;
    }

    // Would an enemy at current square be killable by us landing on it?
    function enemyAt(square, enemies, SAFE_SQUARES) {
        if (SAFE_SQUARES.includes(square)) return false;
        return enemies.some(e => e.pos === square);
    }

    // Closest ladder base *ahead* within N squares that we could use later
    function ladderAheadWithin(square, range) {
        for (let s = square + 1; s <= Math.min(100, square + range); s++) {
            if (isLadder(s)) return s;
        }
        return null;
    }

    // ============================================================
    // Core evaluation: score a single candidate move
    // ============================================================
    function scoreMove(candidate, ctx) {
        const {
            pId, roll, state, activeColors, COLOR_MAP, SAFE_SQUARES,
            enemies, pArr
        } = ctx;

        const { idx, from, target, finalPos } = candidate;
        let score = 0;

        const born = (from === 0);

        // ---- 1. Raw advance ----
        score += (finalPos - from) * W.ADVANCE_WEIGHT;

        // ---- 2. Birth bonus (get a second runner on the board) ----
        if (born) {
            // Only reward birth if we still have other tokens in base or on board
            score += W.BIRTH_BONUS;
        }

        // ---- 3. Snake mouth handling ----
        if (isSnake(target)) {
            const swallowed = target - jumps[target];
            score -= W.SNAKE_PENALTY_BASE + swallowed * W.SNAKE_PER_STEP;
        }

        // ---- 4. Ladder handling ----
        if (isLadder(target)) {
            const climb = jumps[target] - target;
            score += W.LADDER_BONUS + climb * W.LADDER_PER_STEP;
        }

        // ---- 5. Kill ----
        if (enemyAt(target, enemies, SAFE_SQUARES)) {
            score += W.KILL_BONUS;
        }

        // ---- 6. Safe square ----
        if (SAFE_SQUARES.includes(target)) {
            score += W.SAFE_SQUARE_BONUS;
        }

        // ---- 7. Danger evaluation at destination (or final if ladder/snake) ----
        // We consider *both* immediate target and final resting square.
        const restSquare = finalPos;

        // Enemy right behind → very vulnerable
        const behind = nearestEnemyBehind(restSquare, enemies);
        if (behind !== Infinity) {
            if (behind <= 1) score -= W.DANGER_BEHIND_PENALTY;
            else if (behind <= 3) score -= W.DANGER_NEAR_PENALTY;
        }

        // Enemy ahead within 6 → they may kill us next turn? Actually enemy ahead
        // means enemy is *in front*, so they can't kill us by moving forward onto us.
        // They could be killed *by us* later, which is a chase bonus, handled below.

        // ---- 8. Chase: destination ahead of some enemy within 6 (we can hunt next) ----
        const ahead = nearestEnemyAhead(restSquare, enemies);
        if (ahead !== Infinity) {
            score += W.CHASE_BONUS * (7 - ahead) / 6; // closer = better
        }

        // ---- 9. Waiting on a ladder-approach square ----
        // If we're not in danger here and a ladder is 1-3 squares ahead,
        // prefer to stay (i.e., de-prioritize moving past the ladder).
        if (!born && restSquare > 0 && restSquare < 100) {
            const ladderAhead = ladderAheadWithin(restSquare, 3);
            if (ladderAhead) {
                const hereDanger = nearestEnemyBehind(from, enemies) !== Infinity;
                if (!hereDanger) {
                    // We reward the *current* square instead of moving.
                    // Implement as: penalize moves that overshoot a nearby ladder.
                    if (target > ladderAhead && target < ladderAhead + 6) {
                        score -= W.WAIT_LADDER_READY;
                    }
                }
            }
        }

        // ---- 10. Leader exposure ----
        // Discourage exposing a far-ahead leader without safe landing
        const myMax = Math.max(...pArr);
        if (!born && target >= myMax && !SAFE_SQUARES.includes(target)
            && behind !== Infinity && behind <= 3) {
            score -= W.LEADER_EXPOSURE * (target - from);
        }

        // ---- 11. Special: birth vs. protecting endangered piece ----
        // If one candidate is "birth" and another is "move endangered piece",
        // prefer the move if the endangered piece is in real danger and can escape.
        if (born) {
            const endangered = pArr.some((pos, i) => {
                if (pos <= 0 || pos >= 100) return false;
                const d = nearestEnemyBehind(pos, enemies);
                return d !== Infinity && d <= 6;
            });
            if (endangered) score -= W.BIRTH_BONUS; // neutralize birth bonus
        }

        return score;
    }

    // ============================================================
    // Public API
    // ============================================================
    function chooseMove(pId, roll, state, activeColors, COLOR_MAP, SAFE_SQUARES, jumps_) {
        const pArr = state[`p${pId}`];
        const enemies = enemyTokens(pId, activeColors, state, COLOR_MAP);

        const candidates = [];

        pArr.forEach((pos, idx) => {
            if (pos >= 100) return;
            const canBirth = (pos === 0 && roll === 6);
            const canMove = (pos > 0 && pos + roll <= 100);
            if (!canBirth && !canMove) return;

            const target = (pos === 0) ? 1 : pos + roll;
            const finalPos = jumps_[target] || target;

            candidates.push({ idx, from: pos, target, finalPos });
        });

        if (candidates.length === 0) return null;
        if (candidates.length === 1) return candidates[0].idx;

        const ctx = { pId, roll, state, activeColors, COLOR_MAP, SAFE_SQUARES, enemies, pArr };

        let best = candidates[0];
        let bestScore = -Infinity;
        for (const c of candidates) {
            const s = scoreMove(c, ctx);
            if (s > bestScore) { bestScore = s; best = c; }
        }
        return best.idx;
    }

    // Expose for debugging
    return { chooseMove, scoreMove };
})();