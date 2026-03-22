/**
 * IPDR Analysis Logic
 */

export function analyzeIPDR(ipdrData, filters) {
    if (!ipdrData || ipdrData.length === 0) {
        return { appUsage: [], suspiciousActivities: [] };
    }

    const usageCount = {};
    const suspiciousActivities = [];

    // Common flagged domains in Law Enforcement contexts
    const riskyKeywords = ['darkweb', 'onion', 'crypto', 'betting', 'gambling', 'proxy', 'vpn', 'telegram', 'signal'];
    const maliciousDomains = ['evil.com', 'hack.me', 'silkroad.onion', 'alphabay.onion'];

    ipdrData.forEach(record => {
        const domain = record['Domain'] || record['Host'] || record['App'] || record['url'];
        const ip = record['Destination IP'] || record['Dest IP'] || record['IP'];
        const number = record['User'] || record['Subscriber'] || record['Number'];
        const dataSizeStr = record['Data Size'] || record['Bytes'] || record['Data'];
        
        let dataSize = 0;
        if (dataSizeStr) {
            dataSize = parseInt(dataSizeStr.toString().replace(/[^0-9]/g, ''));
        }

        const targetSite = domain || ip || 'Unknown';
        
        // Track overall usage
        if (targetSite !== 'Unknown') {
            if (!usageCount[targetSite]) usageCount[targetSite] = 0;
            usageCount[targetSite] += (dataSize > 0 ? dataSize : 1);
        }

        // Detect Suspicious Activity
        let isSuspicious = false;
        let reason = [];
        let level = 'Low';

        const siteLower = targetSite.toLowerCase();

        // 1. Keyword matching
        riskyKeywords.forEach(kw => {
            if (siteLower.includes(kw)) {
                isSuspicious = true;
                reason.push(`Used risky service (${kw})`);
                level = 'Medium';
            }
        });

        // 2. Known bad domains
        if (maliciousDomains.includes(siteLower)) {
            isSuspicious = true;
            reason.push("Accessed known malicious domain");
            level = 'High';
        }

        // 3. Unusually high data transfer
        if (dataSize > 1000000) { // arbitrary threshold for mocked data (e.g., 1MB chunks)
            isSuspicious = true;
            reason.push("Large data transfer anomaly");
            level = level === 'Low' ? 'Medium' : level;
        }

        if (isSuspicious) {
            suspiciousActivities.push({
                number: number || 'Unknown User',
                site: targetSite,
                reason: reason.join(', '),
                level: level,
                weight: level === 'High' ? 2 : 1
            });
        }
    });

    // Formatting App Usage 
    const appUsage = Object.entries(usageCount)
        .map(([site, bytes]) => ({ site, bytes }))
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 10);

    // Filter dupes and boost weight
    const mapSuspicious = {};
    suspiciousActivities.forEach(item => {
        const key = `${item.number}-${item.site}`;
        if (!mapSuspicious[key]) {
            mapSuspicious[key] = { ...item };
        } else {
            mapSuspicious[key].weight += item.weight;
            if (item.level === 'High') {
                mapSuspicious[key].level = 'High';
            }
            mapSuspicious[key].reason += " (Repeated)";
        }
    });

    const finalSuspicious = Object.values(mapSuspicious)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 15);

    return { appUsage, suspiciousActivities: finalSuspicious };
}
