/**
 * CDR Analysis Logic
 */

/**
 * Perform analysis on Call Detail Records
 * @param {Array<Object>} cdrData 
 * @param {Object} filters 
 * @returns {Object} { topContacts, suspiciousActivity, timelineLabels, timelineCounts }
 */
export function analyzeCDR(cdrData, filters) {
    if (!cdrData || cdrData.length === 0) {
        return { topContacts: [], suspiciousActivity: [], timelineLabels: [], timelineCounts: [] };
    }

    const contactFrequency = {};
    const suspiciousTokens = [];
    const timeline = {};

    cdrData.forEach(record => {
        // Extract fields generically or specifically
        // Assuming common headers like 'Calling Number', 'Called Number', 'Time', 'Duration'
        // Let's normalize keys to lowercase for flexibility
        const keys = Object.keys(record);
        let timeStr = record['Time'] || record['time'] || '';
        let duration = record['Duration'] || record['Duration (sec)'] || record['duration'] || 0;
        let caller = record['Calling Number'] || record['Caller'] || record['Number'] || record['caller'] || null;
        let called = record['Called Number'] || record['Receiver'] || record['called'] || null;
        let dateStr = record['Date'] || record['date'] || 'Unknown Date';

        if (!caller && !called) return; // Skip empty rows

        // Contact Frequency
        const target = called || caller; // If we lack direction, just take what we have
        if (target) {
            contactFrequency[target] = (contactFrequency[target] || 0) + 1;
        }

        // Timeline buildup
        if (dateStr) {
            timeline[dateStr] = (timeline[dateStr] || 0) + 1;
        }

        // --- Suspicous Logic --- //
        let isSuspicious = false;
        let reason = [];
        let level = 'Low';

        // 1. Late Night Calls: 10 PM to 5 AM
        if (timeStr) {
            try {
                // e.g., "23:15:00"
                const hour = parseInt(timeStr.split(':')[0]);
                if (hour >= 22 || hour <= 5) {
                    isSuspicious = true;
                    reason.push("Late-night call");
                    level = 'Medium';
                }
            } catch (e) {}
        }

        // 2. Short duration signaling
        if (duration !== null && duration < 5 && duration > 0) {
            isSuspicious = true;
            reason.push("Short duration (Signaling)");
            level = level === 'Low' ? 'Medium' : 'High'; // Stack risks
        }

        if (isSuspicious) {
            suspiciousTokens.push({
                number: target,
                reason: reason.join(' + '),
                frequency: 1, // We will aggregate this below
                level: level,
                rawTime: timeStr,
                weight: level === 'High' ? 2 : 1
            });
        }
    });

    // Aggregate suspicious behavior per number
    const mapSuspicious = {};
    suspiciousTokens.forEach(token => {
        if (!mapSuspicious[token.number]) {
            mapSuspicious[token.number] = { ...token };
        } else {
            mapSuspicious[token.number].frequency += 1;
            mapSuspicious[token.number].weight += token.weight;
            if (token.level === 'High') {
                mapSuspicious[token.number].level = 'High'; // Upgrade if multiple
                mapSuspicious[token.number].reason = token.reason + " [Repeated]";
            }
        }
    });

    // Sort outputs
    const topContacts = Object.entries(contactFrequency)
        .map(([number, count]) => ({ number, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    const suspiciousActivity = Object.values(mapSuspicious)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 10); // Top 10 most suspicious

    // Timeline sorting for chart
    const timelineLabels = Object.keys(timeline).sort();
    const timelineCounts = timelineLabels.map(d => timeline[d]);

    return { topContacts, suspiciousActivity, timelineLabels, timelineCounts };
}
