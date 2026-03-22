/**
 * Tower Dump Analysis Logic
 */

/**
 * Perform analysis on Tower Dump records
 * @param {Array<Object>} towerData 
 * @param {Object} filters 
 * @returns {Object} { newNumbers, mapPoints, presenceHeatmap }
 */
export function analyzeTower(towerData, filters) {
    if (!towerData || towerData.length === 0) {
        return { newNumbers: [], mapPoints: [], presenceHeatmap: {} };
    }

    const dateMap = {}; // Tracks numbers per date { '2023-10-01': Set(Number...) }
    const mapPoints = []; // List of {lat, lng, count}

    towerData.forEach(record => {
        const dateStr = record['Date'] || record['date'] || null;
        const number = record['Number'] || record['Target'] || record['Calling Number'] || record['number'];
        const lat = record['Latitude'] || record['Lat'] || record['lat'];
        const lng = record['Longitude'] || record['Lng'] || record['long'] || record['lng'];

        if (dateStr && number) {
            if (!dateMap[dateStr]) {
                dateMap[dateStr] = new Set();
            }
            dateMap[dateStr].add(number);
        }

        if (lat && lng) {
            mapPoints.push({ lat: parseFloat(lat), lng: parseFloat(lng) });
        }
    });

    // Detect 'New' anomalies
    // Logic: Find numbers that appear on the current/filter date, but NEVER in previous dates
    let targetDate = filters.dateEnd || filters.dateStart; // Assume end date is the "incident date" by default
    
    // If no filter is set, pick the most recent date as incident date
    const allDates = Object.keys(dateMap).sort();
    if (!targetDate && allDates.length > 0) {
        targetDate = allDates[allDates.length - 1]; // Latest date
    }

    const newNumbers = [];
    if (targetDate && dateMap[targetDate]) {
        const incidentNumbers = Array.from(dateMap[targetDate]);
        
        // Build set of all numbers from all PREVIOUS dates
        const historicalNumbers = new Set();
        allDates.forEach(d => {
            if (d < targetDate) {
                Array.from(dateMap[d]).forEach(n => historicalNumbers.add(n));
            }
        });

        // Check which incident numbers are brand new
        incidentNumbers.forEach(n => {
            if (!historicalNumbers.has(n)) {
                newNumbers.push({
                    number: n,
                    reason: `First appearance on incident date (${targetDate})`,
                    level: 'High'
                });
            }
        });
    }

    // Convert Set back to Array for generic heatmap output if needed
    const presenceHeatmap = {};
    Object.keys(dateMap).forEach(d => {
        presenceHeatmap[d] = dateMap[d].size;
    });

    return { 
        newNumbers: newNumbers.slice(0, 15), 
        mapPoints: mapPoints.slice(0, 100), // Limit dots so browser doesn't lag 
        presenceHeatmap 
    };
}
