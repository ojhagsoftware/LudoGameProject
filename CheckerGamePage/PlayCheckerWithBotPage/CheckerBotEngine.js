const BotEngine = (function() {
    
    // Helper: Calculate the threat level of a square based on opponent proximity
    function getThreatCount(playerId, pathIdx, state, PATHS, STARS) {
        const targetSquare = PATHS[playerId][pathIdx];
        
        // Star squares are 100% safe
        if (STARS.includes(targetSquare)) return 0;

        let threatScore = 0;
        const opponents = state.activeOrder.filter(id => id !== playerId);

        opponents.forEach(op => {
            let opMaxThreat = 0;

            state.tokens[op].forEach(opPathIdx => {
                if (opPathIdx >= 0 && opPathIdx < 56) {
                    const opSquare = PATHS[op][opPathIdx];
                    if (STARS.includes(opSquare)) return;

                    const targetIndexInOpPath = PATHS[op].indexOf(targetSquare);
                    
                    if (targetIndexInOpPath !== -1) {
                        let distance = targetIndexInOpPath - opPathIdx;
                        if (distance < 0) distance += 57; 

                        // 1-6 steps behind = Equal danger (1/6 chance to hit)
                        // However, distance 1 is safer than 6 because a 6 will jump over you.
                        if (distance > 0 && distance <= 6) {
                            const threatWeight = 5 + distance; 
                            if (threatWeight > opMaxThreat) opMaxThreat = threatWeight; 
                        }
                        // 7 steps behind = Very High threat (they roll a 6, get bonus turn, then a 1)
                        else if (distance === 7) {
                            if (12 > opMaxThreat) opMaxThreat = 12; 
                        }
                        // 8-12 steps behind = Approaching
                        else if (distance > 7 && distance <= 12) {
                            const threatWeight = 14 - distance; 
                            if (threatWeight > opMaxThreat) opMaxThreat = threatWeight; 
                        }
                    }
                }
            });
            threatScore += opMaxThreat;
        });
        return threatScore;
    }

    // Helper: Check if we have our own piece on the destination square
    function getOwnStackCount(playerId, destSquare, state, PATHS, excludeIdx) {
        let count = 0;
        state.tokens[playerId].forEach((idx, i) => {
            if (i !== excludeIdx && idx >= 0 && idx < 56) {
                if (PATHS[playerId][idx] === destSquare) count++;
            }
        });
        return count;
    }

    function getBestMove(playerId, moves, state, PATHS, STARS) {
        let bestMove = moves[0];
        let bestScore = -Infinity;
        const opponents = state.activeOrder.filter(id => id !== playerId);

        moves.forEach(m => {
            let score = 0;
            const destIdx = m.destination;
            const destSquare = PATHS[playerId][destIdx];
            const currentIdx = state.tokens[playerId][m.index];
            
            const isCurrentlyOnStar = (currentIdx >= 0 && STARS.includes(PATHS[playerId][currentIdx]));
            const isDestinationStar = STARS.includes(destSquare);
            
            const currentThreat = currentIdx >= 0 ? getThreatCount(playerId, currentIdx, state, PATHS, STARS) : 0;
            const destThreat = getThreatCount(playerId, destIdx, state, PATHS, STARS);

            // --- SHADOW CALCULATION (Hunting) ---
            let isShadowing = false;
            opponents.forEach(op => {
                state.tokens[op].forEach(opPathIdx => {
                    if (opPathIdx >= 0) {
                        const targetIndexInOpPath = PATHS[op].indexOf(destSquare);
                        if (targetIndexInOpPath !== -1) {
                            let dist = targetIndexInOpPath - opPathIdx;
                            if (dist < 0) dist += 57;
                            // We are landing 1-6 steps BEHIND an opponent
                            if (dist > 0 && dist <= 6) isShadowing = true;
                        }
                    }
                });
            });

            // 1. GOAL FOCUS (Using destIdx for Home Stretch)
            if (destIdx >= 51) {
                score += 2000;
                if (destIdx === 56) score += 1000; 
            }

            // 2. STAR CAMPING RULE
            // Do not leave a star unless killing, entering home, or hunting
            if (isCurrentlyOnStar && !isDestinationStar && destIdx < 51) {
                if (!isShadowing) {
                    score -= 5000; 
                }
            }

            // 3. TRUE DANGER ESCAPE
            if (currentThreat > 0 && destThreat < currentThreat) {
                score += 400 + ((currentThreat - destThreat) * 50);
            }

            // 4. KILLING OPPONENTS
            let isKilling = false;
            opponents.forEach(op => {
                state.tokens[op].forEach(opPathIdx => {
                    if (opPathIdx >= 0) {
                        const opSquare = PATHS[op][opPathIdx];
                        if (opSquare === destSquare && !STARS.includes(destSquare)) {
                            const enemyProgress = opPathIdx; 
                            let killScore = 500 + (enemyProgress * 2);
                            isKilling = true;

                            // Bonus Turn Factor: We get a free roll, so we tolerate some danger
                            if (destThreat > 0) {
                                killScore -= (destThreat * 80); 
                            }
                            
                            score += Math.max(50, killScore);
                        }
                    }
                });
            });

            // 5. OPENING A NEW PIECE (from Base)
            if (currentIdx === -1) {
                const activePieces = state.tokens[playerId].filter(idx => idx >= 0).length;
                
                if (activePieces === 0) {
                    score += 500; 
                } else if (activePieces === 1) {
                    score += 250; 
                } else {
                    score += 50;
                }
            }

            // 6. NO STACKING OUTSIDE OF STARS
            const ownStack = getOwnStackCount(playerId, destSquare, state, PATHS, m.index);
            if (ownStack > 0 && !isDestinationStar && destIdx < 51) {
                score -= 100000; 
            }

            // 7. SHADOWING BONUS
            if (isShadowing && !isDestinationStar && !isKilling) {
                score += 200; 
            }

            // 8. PROGRESS PRIORITY
            score += (destIdx * 5);

            // 9. FUTURE SAFETY CHECK
            if (destThreat > 0) {
                const progressMultiplier = 1 + (destIdx / 10); 
                score -= (destThreat * 80 * progressMultiplier);
            }

            // Jitter to prevent identical choices
            score += Math.random();

            if (score > bestScore) {
                bestScore = score;
                bestMove = m;
            }
        });

        return bestMove;
    }

    return { getBestMove };
})();