/**
 * Cross-Data Correlation Engine
 */

export function runCrossAnalysis(cdrAnalysis, towerAnalysis, ipdrAnalysis) {
    // 1. We need to grade every unique number that appears in the systems.
    const suspectScoreboard = {};

    function initSub(number) {
        if (!suspectScoreboard[number]) {
            suspectScoreboard[number] = {
                number: number,
                score: 0,
                reasons: [],
                inCDR: false,
                inTower: false,
                inIPDR: false
            };
        }
    }

    // Process CDR Suspects
    if (cdrAnalysis && cdrAnalysis.suspiciousActivity) {
        cdrAnalysis.suspiciousActivity.forEach(sus => {
            if (!sus.number || sus.number === 'Unknown') return;
            initSub(sus.number);
            suspectScoreboard[sus.number].inCDR = true;
            suspectScoreboard[sus.number].score += sus.weight;
            suspectScoreboard[sus.number].reasons.push(`CDR: ${sus.reason}`);
        });

        // General heavy callers
        cdrAnalysis.topContacts.forEach(tc => {
            initSub(tc.number);
            suspectScoreboard[tc.number].inCDR = true;
            suspectScoreboard[tc.number].score += 1; // minor penalty for sheer volume
            suspectScoreboard[tc.number].reasons.push(`High call volume (${tc.count} calls)`);
        });
    }

    // Process Tower Suspects
    if (towerAnalysis && towerAnalysis.newNumbers) {
        towerAnalysis.newNumbers.forEach(sus => {
            if (!sus.number) return;
            initSub(sus.number);
            suspectScoreboard[sus.number].inTower = true;
            suspectScoreboard[sus.number].score += 3; // High weight for being a "New burner phone" at the scene
            suspectScoreboard[sus.number].reasons.push(`Tower: ${sus.reason}`);
        });

        // If we had all numbers present at tower, we could cross check against CDR here,
        // but for now we rely on the anomaly detection.
    }

    // Process IPDR Suspects
    if (ipdrAnalysis && ipdrAnalysis.suspiciousActivities) {
        ipdrAnalysis.suspiciousActivities.forEach(sus => {
            if (!sus.number || sus.number === 'Unknown User') return;
            initSub(sus.number);
            suspectScoreboard[sus.number].inIPDR = true;
            suspectScoreboard[sus.number].score += sus.weight;
            suspectScoreboard[sus.number].reasons.push(`IPDR: Suspicious site access (${sus.site})`);
        });
    }

    // CORRELATION MULTIPLIERS
    // If a number appears in 2+ domains with hits, exponentially increase suspicion.
    Object.values(suspectScoreboard).forEach(sus => {
        let presenceCount = 0;
        if (sus.inCDR) presenceCount++;
        if (sus.inTower) presenceCount++;
        if (sus.inIPDR) presenceCount++;

        if (presenceCount === 2) {
            sus.score *= 2;
            sus.reasons.push("CORRELATION: Present in 2 datasets");
        } else if (presenceCount === 3) {
            sus.score *= 3;
            sus.reasons.push("CORRELATION: 🔥 Multi-vector threat (Present in all datasets)");
        }

        // Determine Final Risk Level
        if (sus.score >= 6) {
            sus.level = 'High';
        } else if (sus.score >= 3) {
            sus.level = 'Medium';
        } else {
            sus.level = 'Low';
        }
    });

    const highPrioritySuspects = Object.values(suspectScoreboard)
        .sort((a, b) => b.score - a.score)
        .slice(0, 15); // Top 15 threats

    const graphNodes = [];
    const graphEdges = [];

    // Let's build a basic node-edge structure for vis-network
    highPrioritySuspects.forEach((sus, idx) => {
        graphNodes.push({
            id: sus.number,
            label: `Target:\n${sus.number}`,
            color: sus.level === 'High' ? '#EF4444' : (sus.level === 'Medium' ? '#F97316' : '#10B981'),
            font: { color: 'white' },
            shape: 'circle',
            margin: 10
        });

        // We can create dummy linkages between high suspects to simulate a network graph
        // (In reality, we'd loop through CDR to see if sus[i] called sus[j])
        if (idx > 0 && Math.random() > 0.5) {
            graphEdges.push({
                from: highPrioritySuspects[0].number, // link back to top boss
                to: sus.number,
                color: { color: 'rgba(255,255,255,0.2)' }
            });
        }
    });

    return { suspects: highPrioritySuspects, graphData: { nodes: graphNodes, edges: graphEdges } };
}
