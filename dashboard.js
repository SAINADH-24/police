import { analyzeCDR } from '../modules/cdr-analysis.js';
import { analyzeTower } from '../modules/tower-analysis.js';
import { analyzeIPDR } from '../modules/ipdr-analysis.js';
import { runCrossAnalysis } from '../modules/cross-analysis.js';

// Chart Instances
let overviewChart, cdrTimelineChart, ipdrUsageChart;
let towerMap;
let networkGraph;

export function updateDashboardUI(data, filters) {
    // 1. Run Analysis
    const cdrResults = analyzeCDR(data.cdr, filters);
    const towerResults = analyzeTower(data.tower, filters);
    const ipdrResults = analyzeIPDR(data.ipdr, filters);
    const crossResults = runCrossAnalysis(cdrResults, towerResults, ipdrResults);

    // 2. Update Global Stats
    const highRiskCount = crossResults.suspects.filter(s => s.level === 'High').length;
    document.getElementById('stat-high-risk').innerText = highRiskCount;
    document.getElementById('stat-flagged').innerText = crossResults.suspects.length;

    // 3. Update CDR Panel
    const cdrContactsList = document.getElementById('cdr-top-contacts');
    cdrContactsList.innerHTML = cdrResults.topContacts.length ? '' : '<li class="empty-state">No data uploaded.</li>';
    cdrResults.topContacts.forEach(contact => {
        cdrContactsList.innerHTML += `<li><span>${contact.number}</span> <span class="badge gray">${contact.count} calls</span></li>`;
    });

    const cdrSuspectTable = document.querySelector('#cdr-suspicious-table tbody');
    cdrSuspectTable.innerHTML = cdrResults.suspiciousActivity.length ? '' : '<tr><td colspan="4" class="empty-state">No suspicious activity detected.</td></tr>';
    cdrResults.suspiciousActivity.forEach(s => {
        cdrSuspectTable.innerHTML += `
            <tr>
                <td class="text-warning">${s.number}</td>
                <td>${s.reason}</td>
                <td>${s.frequency}x</td>
                <td><span class="badge ${s.level === 'High' ? 'red' : 'orange'}">${s.level}</span></td>
            </tr>
        `;
    });

    // 4. Update Tower Panel
    const towerNewList = document.getElementById('tower-new-numbers');
    towerNewList.innerHTML = towerResults.newNumbers.length ? '' : '<li class="empty-state">No anomalies detected.</li>';
    towerResults.newNumbers.forEach(n => {
        towerNewList.innerHTML += `<li><span class="text-danger">${n.number}</span> <span class="badge red">NEW Target</span></li>`;
    });

    // 5. Update IPDR Panel
    const ipdrSuspectList = document.getElementById('ipdr-suspicious-list');
    ipdrSuspectList.innerHTML = ipdrResults.suspiciousActivities.length ? '' : '<li class="empty-state">No anomalies detected.</li>';
    ipdrResults.suspiciousActivities.forEach(s => {
        ipdrSuspectList.innerHTML += `
            <li>
                <div>
                    <strong>${s.number}</strong> <br/>
                    <small class="text-muted">${s.site}</small>
                </div>
                <div>
                    <span style="font-size:11px; display:block;">${s.reason}</span>
                    <span class="badge ${s.level === 'High' ? 'red' : 'orange'}">${s.level}</span>
                </div>
            </li>
        `;
    });

    // 6. Update Cross-Analysis Panel
    const crossTable = document.querySelector('#cross-suspects-table tbody');
    crossTable.innerHTML = crossResults.suspects.length ? '' : '<tr><td colspan="4" class="empty-state">No correlation possible yet.</td></tr>';
    crossResults.suspects.forEach(s => {
        crossTable.innerHTML += `
            <tr>
                <td style="font-weight:700; font-size:16px;">${s.number}</td>
                <td><ul style="padding-left:15px; font-size:12px;">${s.reasons.map(r => `<li>${r}</li>`).join('')}</ul></td>
                <td><span class="badge ${s.level === 'High' ? 'red' : (s.level === 'Medium' ? 'orange' : 'green')}">${s.level}</span></td>
                <td><button class="action-btn" style="padding:4px 8px; font-size:11px;">Investigate</button></td>
            </tr>
        `;
    });

    // 7. Render Charts & Maps
    renderCharts(cdrResults, ipdrResults);
    renderMap(towerResults.mapPoints);
    renderNetwork(crossResults.graphData);
}

function renderCharts(cdrResults, ipdrResults) {
    // Basic shared options for dark theme
    const chartOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
            x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9CA3AF' } },
            y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9CA3AF' } }
        }
    };

    // CDR Timeline
    if (cdrTimelineChart) cdrTimelineChart.destroy();
    const ctxCdr = document.getElementById('cdr-timeline-chart').getContext('2d');
    cdrTimelineChart = new Chart(ctxCdr, {
        type: 'line',
        data: {
            labels: cdrResults.timelineLabels.length ? cdrResults.timelineLabels : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
            datasets: [{
                label: 'Calls',
                data: cdrResults.timelineCounts.length ? cdrResults.timelineCounts : [12, 19, 3, 5, 2],
                borderColor: '#3B82F6',
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: chartOptions
    });

    // IPDR Bar Chart
    if (ipdrUsageChart) ipdrUsageChart.destroy();
    const ctxIpdr = document.getElementById('ipdr-usage-chart').getContext('2d');
    ipdrUsageChart = new Chart(ctxIpdr, {
        type: 'bar',
        data: {
            labels: ipdrResults.appUsage.length ? ipdrResults.appUsage.map(a => a.site) : ['App1', 'App2', 'App3'],
            datasets: [{
                label: 'Usage (Bytes/Hits)',
                data: ipdrResults.appUsage.length ? ipdrResults.appUsage.map(a => a.bytes) : [300, 200, 100],
                backgroundColor: '#F59E0B',
                borderRadius: 4
            }]
        },
        options: chartOptions
    });
    
    // Overview Mini Chart (Combined proxy)
    if (overviewChart) overviewChart.destroy();
    const ctxOver = document.getElementById('overview-chart').getContext('2d');
    overviewChart = new Chart(ctxOver, {
        type: 'line',
        data: {
            labels: cdrResults.timelineLabels.length ? cdrResults.timelineLabels : ['Mon', 'Tue', 'Wed', 'Thu'],
            datasets: [{
                data: cdrResults.timelineCounts.length ? cdrResults.timelineCounts : [5, 10, 8, 15],
                borderColor: '#10B981',
                tension: 0.4
            }]
        },
        options: chartOptions
    });
}

function renderMap(points) {
    if (!towerMap) {
        towerMap = L.map('tower-map').setView([20.5937, 78.9629], 5); // Default to India roughly
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; OpenStreetMap &copy; CARTO'
        }).addTo(towerMap);
    }

    // Clear existing markers
    towerMap.eachLayer((layer) => {
        if (layer instanceof L.CircleMarker) towerMap.removeLayer(layer);
    });

    if (points && points.length > 0) {
        const bounds = [];
        points.forEach(pt => {
            L.circleMarker([pt.lat, pt.lng], {
                color: '#EF4444',
                fillColor: '#EF4444',
                fillOpacity: 0.7,
                radius: 6
            }).addTo(towerMap);
            bounds.push([pt.lat, pt.lng]);
        });
        if (bounds.length > 0) towerMap.fitBounds(bounds, { padding: [20, 20] });
    }
}

function renderNetwork(graphData) {
    const container = document.getElementById('cross-network-graph');
    
    if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
        if(networkGraph) networkGraph.destroy();
        container.innerHTML = '<div class="empty-state" style="padding-top:150px;">Upload data to visualize suspect network</div>';
        return;
    }
    
    container.innerHTML = ''; // clear message

    const data = {
        nodes: new vis.DataSet(graphData.nodes),
        edges: new vis.DataSet(graphData.edges)
    };
    const options = {
        nodes: { font: { color: '#ffffff' } },
        edges: { width: 2 },
        physics: {
            stabilization: false,
            barnesHut: { gravitationalConstant: -2000, springConstant: 0.04 }
        }
    };
    networkGraph = new vis.Network(container, data, options);
}
